export type AIProvider = "gemini";

export interface AISettings {
  provider: AIProvider;
  apiKey: string;
}

export const DEFAULT_AI_SETTINGS: AISettings = {
  provider: "gemini",
  apiKey: "",
};

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

export const TEST_AI_CONNECTION = "TEST_AI_CONNECTION";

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
