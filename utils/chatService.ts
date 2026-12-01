import { browser } from "wxt/browser";

import type { ChatSnapshotResponse, ImportedChat } from "../types/chat";

export async function importCurrentChat(): Promise<ImportedChat> {
  // 1. 현재 활성화된 브라우저 탭 확인
  const [tab] = await browser.tabs.query({
    active: true,
    currentWindow: true,
  });

  if (tab?.id === undefined || !tab.url) {
    throw new Error("현재 브라우저 탭을 확인할 수 없습니다.");
  }

  // 2. 제타 채팅방인지 확인
  const url = new URL(tab.url);

  const chatId = url.pathname.match(/\/rooms\/([^/]+)\/?$/)?.[1];

  if (url.origin !== "https://zeta-ai.io" || !chatId) {
    throw new Error("제타 채팅방에서 실행해 주세요.");
  }

  // 3. 현재 탭의 iframe 목록 가져오기
  const frames = await browser.webNavigation.getAllFrames({
    tabId: tab.id,
  });

  // 4. 실제 제타 채팅 iframe 찾기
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

  // 5. Content Script에 대화 요청
  const response: ChatSnapshotResponse = await browser.tabs.sendMessage(
    tab.id,
    { type: "GET_CHAT_SNAPSHOT" },
    { frameId: chatFrame.frameId },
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

  // 6. 요청 중 다른 채팅방으로 이동했는지 확인
  const currentTab = await browser.tabs.get(tab.id);

  if (currentTab.url !== tab.url || !currentTab.active) {
    throw new Error("채팅방이 변경되었습니다. 다시 시도해 주세요.");
  }

  // 7. 채팅방 ID와 대화 데이터 반환
  return {
    ...response.data,
    chatId,
  };
}
