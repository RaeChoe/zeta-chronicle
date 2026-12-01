export type AIProvider = "gemini";

export interface AISettings {
  provider: AIProvider;
  apiKey: string;
}

export const DEFAULT_AI_SETTINGS: AISettings = {
  provider: "gemini",
  apiKey: "",
};

// 사용할 Gemini 모델
export const GEMINI_MODEL = "gemini-3.5-flash-lite";

// AI 연결 테스트 메시지
export const TEST_AI_CONNECTION = "TEST_AI_CONNECTION";

// AI 연결 테스트 응답
export type AIConnectionResult =
  | {
      success: true;
      model: string;
      responseTime: number;
    }
  | {
      success: false;
      error: string;
      status?: number;
    };
