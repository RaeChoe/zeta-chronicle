import { browser } from "wxt/browser";

import { TEST_AI_CONNECTION, type AIConnectionResult } from "../types/ai";

import {
  ANALYZE_STORY,
  type AnalysisContext,
  type AnalyzeStoryRequest,
  type AnalyzeStoryResponse,
} from "../types/analysis";

import type { ImportedChat } from "../types/chat";

// 기존 API 연결 테스트
export async function testAIConnection(): Promise<AIConnectionResult> {
  try {
    const response: AIConnectionResult = await browser.runtime.sendMessage({
      type: TEST_AI_CONNECTION,
    });

    if (!response || typeof response.success !== "boolean") {
      return {
        success: false,
        error: "AI 서비스에서 응답을 받지 못했습니다.",
      };
    }

    return response;
  } catch {
    return {
      success: false,
      error: "AI 서비스에 연결하지 못했습니다. 확장 프로그램을 다시 실행해 주세요.",
    };
  }
}

// AI 스토리 분석 요청
export async function requestStoryAnalysis(
  chat: ImportedChat,
  context: AnalysisContext,
): Promise<AnalyzeStoryResponse> {
  try {
    const request: AnalyzeStoryRequest = {
      type: ANALYZE_STORY,
      chat,
      context,
    };

    const response: AnalyzeStoryResponse = await browser.runtime.sendMessage(request);

    if (!response || typeof response.success !== "boolean") {
      return {
        success: false,
        error: "AI 분석 결과를 받지 못했습니다.",
      };
    }

    return response;
  } catch {
    return {
      success: false,
      error: "AI 분석 서비스에 연결하지 못했습니다.",
    };
  }
}
