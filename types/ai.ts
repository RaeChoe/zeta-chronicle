export type AIProvider = "gemini";

// 지원하는 Gemini 모델 목록
export const GEMINI_MODELS = [
  {
    id: "gemini-3.5-flash-lite",
    name: "Gemini 3.5 Flash-Lite",
    label: "빠른 분석",
    description:
      "응답 속도와 비용 효율성을 우선하는 모델입니다. 일반적인 스토리 분석에 권장합니다.",
  },
  {
    id: "gemini-3.8-flash",
    name: "Gemini 3.8 Flash",
    label: "정밀 분석",
    description:
      "복잡한 이야기와 등장인물 관계 분석에 활용할 수 있습니다. 서버 상태에 따라 응답 시간이 길어질 수 있습니다.",
  },
] as const;

// 지원 모델 ID 타입
export type GeminiModel = (typeof GEMINI_MODELS)[number]["id"];

// 신규 사용자의 기본 모델
export const DEFAULT_GEMINI_MODEL: GeminiModel = "gemini-3.5-flash-lite";

// 기존 코드 호환용
export const GEMINI_MODEL = DEFAULT_GEMINI_MODEL;

export interface AISettings {
  provider: AIProvider;
  apiKey: string;

  // 기존 저장 데이터와의 호환성 유지
  model?: GeminiModel;
}

export const DEFAULT_AI_SETTINGS: AISettings = {
  provider: "gemini",
  apiKey: "",
  model: DEFAULT_GEMINI_MODEL,
};

// 유효한 모델인지 검사
export function isGeminiModel(value: unknown): value is GeminiModel {
  return GEMINI_MODELS.some(model => model.id === value);
}

// 기존 저장 설정에서 사용할 모델 확인
export function resolveGeminiModel(value: unknown): GeminiModel {
  return isGeminiModel(value) ? value : DEFAULT_GEMINI_MODEL;
}

// AI 연결 테스트 메시지
export const TEST_AI_CONNECTION = "TEST_AI_CONNECTION";

// AI 연결 테스트 결과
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
