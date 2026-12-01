import { extractChatSnapshot } from "../utils/extractMessages";

import { CHAT_COLLECTOR_PORT } from "../types/chat";

import type { ChatCollectorMessage } from "../types/chat";

export default defineContentScript({
  matches: ["https://frame.pingpong.ai/v1/index.html*"],

  allFrames: true,

  runAt: "document_idle",

  main() {
    console.log("[Chronicle] Content Script 연결 성공");

    // 기존 수동 수집 기능
    browser.runtime.onMessage.addListener(message => {
      if (message?.type !== "GET_CHAT_SNAPSHOT") {
        return;
      }

      const chatLog = document.querySelector('[role="log"]');

      if (!chatLog) {
        return Promise.resolve({
          success: false,
          error: "채팅 화면을 찾을 수 없습니다.",
        });
      }

      return Promise.resolve({
        success: true,
        data: extractChatSnapshot(),
      });
    });

    // 자동 수집 연결
    browser.runtime.onConnect.addListener(port => {
      if (port.name !== CHAT_COLLECTOR_PORT) {
        return;
      }

      const chatLog = document.querySelector('[role="log"]');

      if (!chatLog) {
        const message: ChatCollectorMessage = {
          type: "COLLECTOR_ERROR",
          error: "채팅 화면을 찾을 수 없습니다.",
        };

        port.postMessage(message);
        return;
      }

      let isConnected = true;
      let previousSignature = "";

      const sendSnapshot = () => {
        if (!isConnected) return;

        const snapshot = extractChatSnapshot();

        if (snapshot.messages.length === 0) {
          return;
        }

        // 대화 내용이 실제로 변경됐는지 확인
        const signature = JSON.stringify(snapshot.messages);

        if (signature === previousSignature) {
          return;
        }

        previousSignature = signature;

        const message: ChatCollectorMessage = {
          type: "CHAT_SNAPSHOT",
          data: snapshot,
        };

        port.postMessage(message);
      };

      // 채팅 영역의 DOM 변화 감지
      const observer = new MutationObserver(() => {
        sendSnapshot();
      });

      observer.observe(chatLog, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["data-key", "data-index"],
      });

      const cleanup = () => {
        isConnected = false;
        observer.disconnect();
      };

      // 사이드 패널 연결 종료 시 감지 중단
      port.onDisconnect.addListener(cleanup);

      // 최초 연결 시 현재 대화 전송
      sendSnapshot();

      console.log("[Chronicle] 자동 수집 시작");
    });
  },
});
