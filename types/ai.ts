export type AIProvider = "gemini";

export interface AISettings {
  provider: AIProvider;
  apiKey: string;
}

export const DEFAULT_AI_SETTINGS: AISettings = {
  provider: "gemini",
  apiKey: "",
};
