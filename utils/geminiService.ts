import { GEMINI_MODEL, type AIConnectionResult } from "../types/ai";

const BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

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
  systemInstruction?: string;
  responseJsonSchema?: Record<string, unknown>;
  maxOutputTokens?: number;
  timeout?: number;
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

function getErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return "API 키 또는 요청 형식이 올바르지 않습니다.";

    case 401:
      return "API 키 인증에 실패했습니다.";

    case 403:
      return "API 접근 권한이 없습니다. API 키 및 프로젝트 설정을 확인해 주세요.";

    case 404:
      return "사용할 수 없는 AI 모델입니다.";

    case 429:
      return "API 사용량 또는 요청 한도를 초과했습니다.";

    case 500:
    case 502:
    case 503:
    case 504:
      return "Gemini 서버에 일시적인 문제가 발생했습니다.";

    default:
      return `AI 요청에 실패했습니다. (${status})`;
  }
}

export async function generateGeminiText(
  apiKey: string,
  prompt: string,
  options: GenerateOptions = {},
): Promise<string> {
  if (!apiKey.trim()) {
    throw new GeminiError("등록된 API 키가 없습니다.");
  }

  const url = `${BASE_URL}/models/${GEMINI_MODEL}:generateContent`;

  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, options.timeout ?? 25000);

  try {
    const response = await fetch(url, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },

      body: JSON.stringify({
        // AI가 따라야 할 시스템 지침
        ...(options.systemInstruction && {
          systemInstruction: {
            parts: [{ text: options.systemInstruction }],
          },
        }),

        // 실제 분석 대상 데이터
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],

        generationConfig: {
          maxOutputTokens: options.maxOutputTokens ?? 256,

          // JSON 구조가 지정된 경우 적용
          ...(options.responseJsonSchema && {
            responseMimeType: "application/json",
            responseJsonSchema: options.responseJsonSchema,
          }),
        },
      }),

      signal: controller.signal,
    });

    if (!response.ok) {
      throw new GeminiError(getErrorMessage(response.status), response.status);
    }

    const data: GeminiResponse = await response.json();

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

    const text = parts
      .filter(part => !part.thought)
      .map(part => part.text ?? "")
      .join("")
      .trim();

    if (!text) {
      throw new GeminiError("AI가 반환한 응답 내용이 없습니다.");
    }

    return text;
  } catch (error) {
    if (error instanceof GeminiError) {
      throw error;
    }

    if (controller.signal.aborted) {
      throw new GeminiError("AI 응답 시간이 초과되었습니다. 다시 시도해 주세요.");
    }

    throw new GeminiError("Gemini API에 연결하지 못했습니다. 네트워크 상태를 확인해 주세요.");
  } finally {
    clearTimeout(timeout);
  }
}

export async function testGeminiConnection(apiKey: string): Promise<AIConnectionResult> {
  const startedAt = performance.now();

  try {
    await generateGeminiText(apiKey, "Reply with only the word OK.", { maxOutputTokens: 256 });

    return {
      success: true,
      model: GEMINI_MODEL,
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
