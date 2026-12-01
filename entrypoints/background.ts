import { browser } from "wxt/browser";

import { getStorage, STORAGE_KEYS } from "../utils/storage";

import {
  DEFAULT_AI_SETTINGS,
  TEST_AI_CONNECTION,
  type AISettings,
  type AIConnectionResult,
} from "../types/ai";

import { ANALYZE_STORY, type AnalyzeStoryResponse } from "../types/analysis";

import type { ImportedChat } from "../types/chat";

import { testGeminiConnection } from "../utils/geminiService";

import { analyzeStory } from "../utils/storyAnalysis";

// 저장된 API 키 조회
async function getSavedApiKey(): Promise<string> {
  const settings = await getStorage<AISettings>(STORAGE_KEYS.AI_SETTINGS, DEFAULT_AI_SETTINGS);

  if (typeof settings.apiKey !== "string" || !settings.apiKey.trim()) {
    throw new Error("먼저 설정에서 Gemini API 키를 등록해 주세요.");
  }

  return settings.apiKey;
}

// 기존 연결 테스트
async function handleTestAIConnection(): Promise<AIConnectionResult> {
  try {
    const apiKey = await getSavedApiKey();

    return await testGeminiConnection(apiKey);
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "AI 설정을 확인하지 못했습니다.",
    };
  }
}

// 분석 요청 데이터 검증
function isValidChat(value: unknown): value is ImportedChat {
  if (!value || typeof value !== "object") {
    return false;
  }

  const chat = value as Partial<ImportedChat>;

  return (
    typeof chat.chatId === "string" &&
    chat.chatId.length > 0 &&
    typeof chat.title === "string" &&
    typeof chat.capturedAt === "number" &&
    Array.isArray(chat.messages) &&
    chat.messages.length > 0 &&
    chat.messages.every(
      message =>
        message !== null &&
        typeof message === "object" &&
        typeof message.id === "string" &&
        typeof message.speaker === "string" &&
        typeof message.content === "string" &&
        typeof message.index === "number" &&
        ["user", "character", "narration"].includes(message.role),
    )
  );
}

// 스토리 분석
async function handleAnalyzeStory(chat: unknown): Promise<AnalyzeStoryResponse> {
  try {
    if (!isValidChat(chat)) {
      return {
        success: false,
        error: "분석할 대화 데이터가 올바르지 않습니다.",
      };
    }

    const apiKey = await getSavedApiKey();

    const result = await analyzeStory(apiKey, chat);

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    return {
      success: false,

      error: error instanceof Error ? error.message : "스토리 분석에 실패했습니다.",
    };
  }
}

export default defineBackground(() => {
  browser.sidePanel
    .setPanelBehavior({
      openPanelOnActionClick: true,
    })
    .catch(console.error);

  browser.storage.local
    .setAccessLevel({
      accessLevel: "TRUSTED_CONTEXTS",
    })
    .catch(console.error);

  browser.runtime.onMessage.addListener((message, sender) => {
    if (message?.type !== TEST_AI_CONNECTION && message?.type !== ANALYZE_STORY) {
      return;
    }

    // 사이드 패널에서 전달된 요청만 허용
    const sidePanelUrl = browser.runtime.getURL("/sidepanel.html");

    if (sender.id !== browser.runtime.id || sender.url !== sidePanelUrl) {
      return Promise.resolve({
        success: false,
        error: "허용되지 않은 AI 요청입니다.",
      });
    }

    if (message.type === TEST_AI_CONNECTION) {
      return handleTestAIConnection();
    }

    if (message.type === ANALYZE_STORY) {
      return handleAnalyzeStory(message.chat);
    }
  });
});
