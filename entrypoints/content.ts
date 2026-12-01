import { extractChatSnapshot } from "../utils/extractMessages";

export default defineContentScript({
  matches: ["https://frame.pingpong.ai/v1/index.html*"],

  allFrames: true,

  runAt: "document_idle",

  main() {
    console.log("[Chronicle] Content Script 연결 성공");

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

      const snapshot = extractChatSnapshot();

      return Promise.resolve({
        success: true,
        data: snapshot,
      });
    });
  },
});
