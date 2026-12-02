import { browser } from "wxt/browser";

import { getStorage, STORAGE_KEYS } from "../utils/storage";

import {
  DEFAULT_AI_SETTINGS,
  TEST_AI_CONNECTION,
  resolveGeminiModel,
  type AISettings,
  type AIConnectionResult,
  type GeminiModel,
} from "../types/ai";

import {
  ANALYZE_STORY,
  ANALYSIS_CATEGORIES,
  type AnalysisContext,
  type AnalyzeStoryResponse,
} from "../types/analysis";

import type { ImportedChat } from "../types/chat";

import type { Note } from "./sidepanel/types/note";

import { testGeminiConnection } from "../utils/geminiService";

import { analyzeStory } from "../utils/storyAnalysis";

// 실제 AI 요청에 사용할 설정
interface ResolvedAISettings {
  apiKey: string;
  model: GeminiModel;
}

// 저장된 API 키 및 모델 조회
async function getSavedAISettings(): Promise<ResolvedAISettings> {
  const settings = await getStorage<AISettings>(STORAGE_KEYS.AI_SETTINGS, DEFAULT_AI_SETTINGS);

  if (typeof settings.apiKey !== "string" || !settings.apiKey.trim()) {
    throw new Error("먼저 설정에서 Gemini API 키를 등록해 주세요.");
  }

  return {
    apiKey: settings.apiKey.trim(),

    model: resolveGeminiModel(settings.model),
  };
}

// API 연결 테스트
async function handleTestAIConnection(): Promise<AIConnectionResult> {
  try {
    const settings = await getSavedAISettings();

    return await testGeminiConnection(settings.apiKey, settings.model);
  } catch (error) {
    return {
      success: false,

      error: error instanceof Error ? error.message : "AI 설정을 확인하지 못했습니다.",
    };
  }
}

// 분석 요청 대화 검증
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
    ) &&
    new Set(chat.messages.map(message => message.id)).size === chat.messages.length
  );
}

// 분석 참고 데이터 검증
function isValidContext(value: unknown): value is AnalysisContext {
  if (!value || typeof value !== "object") {
    return false;
  }

  const context = value as Partial<AnalysisContext>;

  return (
    typeof context.previousSummary === "string" &&
    Array.isArray(context.existingNotes) &&
    context.existingNotes.every(
      note =>
        note !== null &&
        typeof note === "object" &&
        typeof note.id === "string" &&
        typeof note.title === "string" &&
        typeof note.content === "string" &&
        typeof note.updatedAt === "number" &&
        ANALYSIS_CATEGORIES.some(category => category === note.category),
    ) &&
    new Set(context.existingNotes.map(note => note.id)).size === context.existingNotes.length
  );
}

// 기존 기록의 채팅방 및 변경 여부 검증
async function validateReferenceNotes(chatId: string, context: AnalysisContext): Promise<boolean> {
  const savedNotes = await getStorage<Note[]>(STORAGE_KEYS.NOTES, []);

  return context.existingNotes.every(reference =>
    savedNotes.some(
      note =>
        note.id === reference.id &&
        note.chatId === chatId &&
        note.updatedAt === reference.updatedAt &&
        note.category === reference.category &&
        note.title === reference.title &&
        note.content === reference.content,
    ),
  );
}

// AI 스토리 분석
async function handleAnalyzeStory(chat: unknown, context: unknown): Promise<AnalyzeStoryResponse> {
  try {
    if (!isValidChat(chat) || !isValidContext(context)) {
      return {
        success: false,
        error: "분석할 데이터가 올바르지 않습니다.",
      };
    }

    const validReferences = await validateReferenceNotes(chat.chatId, context);

    if (!validReferences) {
      return {
        success: false,
        error: "기존 기록이 변경되었거나 분석 대상과 일치하지 않습니다. 다시 시도해 주세요.",
      };
    }

    const settings = await getSavedAISettings();

    // 사용자가 설정한 모델로 분석
    const result = await analyzeStory(settings.apiKey, chat, context, settings.model);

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
    if (message?.type !== TEST_AI_CONNECTION && message?.type !== ANALYZE_STORY) {
      return;
    }

    const sidePanelUrl = browser.runtime.getURL("/sidepanel.html");

    // 사이드 패널에서 전달된 요청만 허용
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
      return handleAnalyzeStory(message.chat, message.context);
    }
  });
});
