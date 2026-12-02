import {
  DEFAULT_GEMINI_MODEL,
  isGeminiModel,
  type GeminiModel,
  type AIConnectionResult,
} from "../types/ai";

const BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

// 요청당 최대 대기 시간
const REQUEST_TIMEOUT = 25000;

// 재시도를 포함한 전체 기본 제한 시간
const DEFAULT_TOTAL_TIMEOUT = 25000;

// 최대 자동 재시도 횟수
const MAX_RETRIES = 2;

// 최초 재시도 대기 시간
const RETRY_BASE_DELAY = 2000;

// 일시적인 서버 오류만 재시도
const RETRYABLE_STATUS_CODES = new Set([502, 503, 504]);

interface GeminiPart {
  text?: string;
  thought?: boolean;
}

interface GeminiResponse {
  candidates?: {
    content?: {
      parts?: GeminiPart[];
    };
    finishReason?: string;
  }[];

  promptFeedback?: {
    blockReason?: string;
  };
}

// 생성 요청 옵션
interface GenerateOptions {
  model?: GeminiModel;
  systemInstruction?: string;
  responseJsonSchema?: Record<string, unknown>;
  maxOutputTokens?: number;

  // 재시도를 포함한 전체 제한 시간
  timeout?: number;

  // 요청당 제한 시간
  requestTimeout?: number;

  // 자동 재시도 횟수
  maxRetries?: number;
}

export class GeminiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "GeminiError";
  }
}

// HTTP 상태 코드별 오류 메시지
function getErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return "API 요청 형식이 올바르지 않습니다. API 키와 분석 설정을 확인해 주세요. (400)";

    case 401:
      return "API 키 인증에 실패했습니다. (401)";

    case 403:
      return "API 접근 권한이 없습니다. API 키 및 프로젝트 설정을 확인해 주세요. (403)";

    case 404:
      return "선택한 AI 모델을 사용할 수 없습니다. 설정에서 다른 모델을 선택해 주세요. (404)";

    case 429:
      return "API 사용량 또는 요청 한도를 초과했습니다. 모델의 할당량 및 결제 설정을 확인해 주세요. (429)";

    case 500:
      return "Gemini 서버 내부 오류가 발생했습니다. 다시 시도하거나 다른 모델을 선택해 주세요. (500)";

    case 502:
      return "Gemini 서버와의 통신에 일시적인 문제가 발생했습니다. 다시 시도해 주세요. (502)";

    case 503:
      return "현재 선택한 Gemini 모델의 서버가 일시적으로 요청을 처리할 수 없습니다. 잠시 후 다시 시도하거나 설정에서 다른 모델을 선택해 주세요. (503)";

    case 504:
      return "Gemini 서버의 요청 처리 시간이 초과되었습니다. 다른 모델을 선택하거나 분석 범위를 줄여 주세요. (504)";

    default:
      return `AI 요청에 실패했습니다. (${status})`;
  }
}

// 지정한 시간만큼 대기
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, ms);
  });
}

// 지수 백오프 + Jitter
function getRetryDelay(attempt: number): number {
  const exponentialDelay = RETRY_BASE_DELAY * 2 ** attempt;

  const jitter = Math.floor(Math.random() * 500);

  return exponentialDelay + jitter;
}

// Retry-After 헤더 처리
function getRetryAfter(value: string | null): number {
  if (!value) return 0;

  const seconds = Number(value);

  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }

  const date = Date.parse(value);

  if (Number.isNaN(date)) {
    return 0;
  }

  return Math.max(0, date - Date.now());
}

// Gemini 응답에서 최종 텍스트 추출
function extractResponseText(data: GeminiResponse): string {
  if (data.promptFeedback?.blockReason) {
    throw new GeminiError("Gemini에서 요청한 콘텐츠를 처리하지 못했습니다.");
  }

  const candidate = data.candidates?.[0];

  if (candidate?.finishReason === "MAX_TOKENS") {
    throw new GeminiError("AI 응답 길이가 제한을 초과했습니다. 분석할 대화 범위를 줄여 주세요.");
  }

  if (candidate?.finishReason && candidate.finishReason !== "STOP") {
    throw new GeminiError("AI 응답이 정상적으로 완료되지 않았습니다.");
  }

  const parts = candidate?.content?.parts ?? [];

  // 추론 과정이 아닌 최종 응답만 사용
  const text = parts
    .filter(part => !part.thought)
    .map(part => part.text ?? "")
    .join("")
    .trim();

  if (!text) {
    throw new GeminiError("AI가 반환한 응답 내용이 없습니다.");
  }

  return text;
}

// Gemini 텍스트 생성
export async function generateGeminiText(
  apiKey: string,
  prompt: string,
  options: GenerateOptions = {},
): Promise<string> {
  if (!apiKey.trim()) {
    throw new GeminiError("등록된 API 키가 없습니다.");
  }

  const model = options.model ?? DEFAULT_GEMINI_MODEL;

  if (!isGeminiModel(model)) {
    throw new GeminiError("지원하지 않는 AI 모델입니다.");
  }

  const url = `${BASE_URL}/models/${model}:generateContent`;

  const totalTimeout = options.timeout ?? DEFAULT_TOTAL_TIMEOUT;

  const requestTimeout = Math.min(options.requestTimeout ?? REQUEST_TIMEOUT, REQUEST_TIMEOUT);

  const maxRetries = Math.max(0, Math.min(options.maxRetries ?? 0, MAX_RETRIES));

  // 재시도를 포함한 전체 요청 마감 시각
  const deadline = performance.now() + totalTimeout;

  // 모든 재시도에서 동일한 요청 데이터 사용
  const body = JSON.stringify({
    ...(options.systemInstruction && {
      systemInstruction: {
        parts: [
          {
            text: options.systemInstruction,
          },
        ],
      },
    }),

    contents: [
      {
        role: "user",
        parts: [{ text: prompt }],
      },
    ],

    generationConfig: {
      maxOutputTokens: options.maxOutputTokens ?? 256,

      ...(options.responseJsonSchema && {
        responseMimeType: "application/json",

        responseJsonSchema: options.responseJsonSchema,
      }),
    },
  });

  // 최초 요청 + 제한적인 재시도
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const remainingTime = deadline - performance.now();

    if (remainingTime <= 0) {
      throw new GeminiError(
        "AI 요청의 전체 제한 시간이 초과되었습니다. 다시 시도하거나 다른 모델을 선택해 주세요.",
      );
    }

    const controller = new AbortController();

    // 전체 제한 시간보다 오래 기다리지 않음
    const timeout = setTimeout(
      () => {
        controller.abort();
      },
      Math.min(requestTimeout, remainingTime),
    );

    let retryDelay: number | null = null;
    let retryError: GeminiError | null = null;

    try {
      const response = await fetch(url, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },

        body,

        signal: controller.signal,
      });

      // HTTP 오류 처리
      if (!response.ok) {
        const status = response.status;

        const error = new GeminiError(getErrorMessage(status), status);

        const canRetry = RETRYABLE_STATUS_CODES.has(status) && attempt < maxRetries;

        if (!canRetry) {
          throw error;
        }

        retryDelay = Math.max(
          getRetryDelay(attempt),
          getRetryAfter(response.headers.get("Retry-After")),
        );

        retryError = error;

        // 사용하지 않는 오류 응답 본문 정리
        if (response.body) {
          await response.body.cancel().catch(() => {});
        }
      } else {
        let data: GeminiResponse;

        try {
          data = await response.json();
        } catch (error) {
          if (controller.signal.aborted) {
            throw error;
          }

          throw new GeminiError("Gemini 응답의 형식을 읽지 못했습니다.");
        }

        return extractResponseText(data);
      }
    } catch (error) {
      if (error instanceof GeminiError) {
        throw error;
      }

      if (controller.signal.aborted) {
        throw new GeminiError(
          "AI 응답 시간이 초과되었습니다. 빠른 분석 모델을 선택하거나 분석 범위를 줄여 주세요.",
        );
      }

      throw new GeminiError("Gemini API에 연결하지 못했습니다. 네트워크 상태를 확인해 주세요.");
    } finally {
      // 이전 요청의 타이머 제거
      clearTimeout(timeout);
    }

    // 서버 오류 재시도
    if (retryDelay !== null && retryError) {
      const remaining = deadline - performance.now();

      // 대기 후 다음 요청에 사용할 시간이
      // 충분하지 않으면 재시도하지 않음
      if (retryDelay + 1000 >= remaining) {
        throw retryError;
      }

      // API 키 및 대화 내용은 출력하지 않음
      console.warn(
        `[Chronicle] Gemini ${model}: HTTP ${retryError.status}, retry ${
          attempt + 1
        }/${maxRetries} after ${retryDelay}ms`,
      );

      await sleep(retryDelay);
    }
  }

  throw new GeminiError("Gemini 요청을 완료하지 못했습니다.");
}

// AI 연결 테스트
export async function testGeminiConnection(
  apiKey: string,
  model: GeminiModel = DEFAULT_GEMINI_MODEL,
): Promise<AIConnectionResult> {
  const startedAt = performance.now();

  try {
    await generateGeminiText(apiKey, "Reply with only the word OK.", {
      model,

      maxOutputTokens: 1024,

      timeout: 25000,
      requestTimeout: 25000,

      // 연결 테스트에서는 자동 재시도하지 않음
      maxRetries: 0,
    });

    return {
      success: true,

      model,

      responseTime: Math.round(performance.now() - startedAt),
    };
  } catch (error) {
    if (error instanceof GeminiError) {
      return {
        success: false,
        error: error.message,
        status: error.status,
      };
    }

    return {
      success: false,
      error: "AI 연결 테스트에 실패했습니다.",
    };
  }
}
