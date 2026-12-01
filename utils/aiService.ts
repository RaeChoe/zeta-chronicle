import { browser } from "wxt/browser";

import { TEST_AI_CONNECTION, type AIConnectionResult } from "../types/ai";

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
