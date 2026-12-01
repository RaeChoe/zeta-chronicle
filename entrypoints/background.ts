import { browser } from "wxt/browser";

import { getStorage, STORAGE_KEYS } from "../utils/storage";

import {
  DEFAULT_AI_SETTINGS,
  TEST_AI_CONNECTION,
  type AISettings,
  type AIConnectionResult,
} from "../types/ai";

import { testGeminiConnection } from "../utils/geminiService";

// 저장된 API 키를 이용한 연결 테스트
async function handleTestAIConnection(): Promise<AIConnectionResult> {
  try {
    const settings = await getStorage<AISettings>(STORAGE_KEYS.AI_SETTINGS, DEFAULT_AI_SETTINGS);

    if (typeof settings.apiKey !== "string" || !settings.apiKey.trim()) {
      return {
        success: false,
        error: "먼저 Gemini API 키를 등록해 주세요.",
      };
    }

    return await testGeminiConnection(settings.apiKey);
  } catch {
    return {
      success: false,
      error: "저장된 AI 설정을 확인하지 못했습니다.",
    };
  }
}

export default defineBackground(() => {
  // 확장 프로그램 아이콘 클릭 시
  // 사이드 패널 열기
  browser.sidePanel
    .setPanelBehavior({
      openPanelOnActionClick: true,
    })
    .catch(console.error);

  // Content Script 저장소 접근 제한
  browser.storage.local
    .setAccessLevel({
      accessLevel: "TRUSTED_CONTEXTS",
    })
    .catch(console.error);

  // AI 관련 메시지 처리
  browser.runtime.onMessage.addListener((message, sender) => {
    if (message?.type !== TEST_AI_CONNECTION) {
      return;
    }

    // 사이드 패널에서 전달된 요청만 허용
    const sidePanelUrl = browser.runtime.getURL("/sidepanel.html");

    if (sender.id !== browser.runtime.id || sender.url !== sidePanelUrl) {
      const result: AIConnectionResult = {
        success: false,
        error: "허용되지 않은 AI 요청입니다.",
      };

      return Promise.resolve(result);
    }

    return handleTestAIConnection();
  });
});
