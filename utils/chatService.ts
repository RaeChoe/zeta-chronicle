import { browser } from "wxt/browser";

import { CHAT_COLLECTOR_PORT } from "../types/chat";

import type { ChatSnapshotResponse, ChatCollectorMessage, ImportedChat } from "../types/chat";

// 현재 제타 채팅방과 iframe 정보 확인
async function getCurrentChatContext() {
  const [tab] = await browser.tabs.query({
    active: true,
    currentWindow: true,
  });

  if (tab?.id === undefined || !tab.url) {
    throw new Error("현재 브라우저 탭을 확인할 수 없습니다.");
  }

  const url = new URL(tab.url);

  const chatId = url.pathname.match(/\/rooms\/([^/]+)\/?$/)?.[1];

  if (url.origin !== "https://zeta-ai.io" || !chatId) {
    throw new Error("제타 채팅방에서 실행해 주세요.");
  }

  const frames = await browser.webNavigation.getAllFrames({
    tabId: tab.id,
  });

  const chatFrame = frames?.find(frame => {
    try {
      const frameUrl = new URL(frame.url);

      return (
        frame.frameId !== 0 &&
        frameUrl.origin === "https://frame.pingpong.ai" &&
        frameUrl.pathname === "/v1/index.html"
      );
    } catch {
      return false;
    }
  });

  if (!chatFrame) {
    throw new Error("제타 채팅 화면을 찾을 수 없습니다.");
  }

  return {
    tabId: tab.id,
    tabUrl: tab.url,
    chatId,
    frameId: chatFrame.frameId,
  };
}

// 기존 수동 수집
export async function importCurrentChat(): Promise<ImportedChat> {
  const context = await getCurrentChatContext();

  const response: ChatSnapshotResponse = await browser.tabs.sendMessage(
    context.tabId,
    { type: "GET_CHAT_SNAPSHOT" },
    { frameId: context.frameId },
  );

  if (!response) {
    throw new Error("채팅 화면에서 응답이 없습니다.");
  }

  if (!response.success) {
    throw new Error(response.error);
  }

  if (response.data.messages.length === 0) {
    throw new Error("불러올 수 있는 대화가 없습니다.");
  }

  const currentTab = await browser.tabs.get(context.tabId);

  if (currentTab.url !== context.tabUrl || !currentTab.active) {
    throw new Error("채팅방이 변경되었습니다. 다시 시도해 주세요.");
  }

  return {
    ...response.data,
    chatId: context.chatId,
  };
}

interface CollectorCallbacks {
  onSnapshot: (chat: ImportedChat) => void;
  onError: (error: string) => void;
  onDisconnect: () => void;
}

// 자동 수집 연결
export async function connectChatCollector(callbacks: CollectorCallbacks): Promise<() => void> {
  const context = await getCurrentChatContext();

  const currentTab = await browser.tabs.get(context.tabId);

  if (currentTab.url !== context.tabUrl || !currentTab.active) {
    throw new Error("채팅방이 변경되었습니다.");
  }

  const port = browser.tabs.connect(context.tabId, {
    name: CHAT_COLLECTOR_PORT,
    frameId: context.frameId,
  });

  let isClosed = false;

  const close = (disconnectPort = true) => {
    if (isClosed) return;

    isClosed = true;

    browser.tabs.onUpdated.removeListener(handleTabUpdate);
    browser.tabs.onActivated.removeListener(handleTabActivate);
    browser.tabs.onRemoved.removeListener(handleTabRemove);

    if (disconnectPort) {
      port.disconnect();
    }

    callbacks.onDisconnect();
  };

  // 기존 탭에서 다른 페이지나 채팅방으로 이동
  const handleTabUpdate: Parameters<typeof browser.tabs.onUpdated.addListener>[0] = (
    tabId,
    changeInfo,
  ) => {
    if (
      tabId === context.tabId &&
      (changeInfo.status === "loading" ||
        (changeInfo.url !== undefined && changeInfo.url !== context.tabUrl))
    ) {
      close();
    }
  };

  // 다른 탭으로 이동
  const handleTabActivate: Parameters<
    typeof browser.tabs.onActivated.addListener
  >[0] = activeInfo => {
    if (activeInfo.tabId !== context.tabId) {
      close();
    }
  };

  // 수집 대상 탭 닫기
  const handleTabRemove: Parameters<typeof browser.tabs.onRemoved.addListener>[0] = tabId => {
    if (tabId === context.tabId) {
      close();
    }
  };

  port.onMessage.addListener((message: ChatCollectorMessage) => {
    if (isClosed) return;

    if (message.type === "CHAT_SNAPSHOT") {
      callbacks.onSnapshot({
        ...message.data,
        chatId: context.chatId,
      });
    }

    if (message.type === "COLLECTOR_ERROR") {
      callbacks.onError(message.error);
      close();
    }
  });

  port.onDisconnect.addListener(() => {
    close(false);
  });

  browser.tabs.onUpdated.addListener(handleTabUpdate);
  browser.tabs.onActivated.addListener(handleTabActivate);
  browser.tabs.onRemoved.addListener(handleTabRemove);

  return () => close();
}
