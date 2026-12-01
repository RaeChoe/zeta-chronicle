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

// Gemini API 오류
export class GeminiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);

    this.name = "GeminiError";
  }
}

// HTTP 상태 코드에 따른 오류 메시지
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
      return "API 사용량 또는 요청 한도를 초과했습니다. 할당량과 결제 설정을 확인해 주세요.";

    case 500:
    case 502:
    case 503:
    case 504:
      return "Gemini 서버에 일시적인 문제가 발생했습니다.";

    default:
      return `AI 요청에 실패했습니다. (${status})`;
  }
}

// Gemini 텍스트 생성 요청
export async function generateGeminiText(apiKey: string, prompt: string): Promise<string> {
  if (!apiKey.trim()) {
    throw new GeminiError("등록된 API 키가 없습니다.");
  }

  const url = `${BASE_URL}/models/${GEMINI_MODEL}:generateContent`;

  const controller = new AbortController();

  // 요청 제한 시간: 25초
  const timeout = setTimeout(() => {
    controller.abort();
  }, 25000);

  try {
    const response = await fetch(url, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },

      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: prompt,
              },
            ],
          },
        ],
      }),

      signal: controller.signal,
    });

    // HTTP 요청 실패
    if (!response.ok) {
      throw new GeminiError(getErrorMessage(response.status), response.status);
    }

    const data: GeminiResponse = await response.json();

    // 입력 콘텐츠 차단 여부
    if (data.promptFeedback?.blockReason) {
      throw new GeminiError("Gemini에서 요청한 콘텐츠를 처리하지 못했습니다.");
    }

    const parts = data.candidates?.[0]?.content?.parts ?? [];

    // 실제 응답 텍스트만 추출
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

// AI 연결 테스트
export async function testGeminiConnection(apiKey: string): Promise<AIConnectionResult> {
  const startedAt = performance.now();

  try {
    await generateGeminiText(apiKey, "Reply with only the word OK.");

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
