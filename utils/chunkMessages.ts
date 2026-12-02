import type { ImportedChat } from "../types/chat";

import { MAX_ANALYSIS_CHARACTERS, type AnalysisContext } from "../types/analysis";

import { createStoryPrompt } from "./storyAnalysis";

// 한 구간의 권장 입력 길이
export const TARGET_CHUNK_CHARACTERS = 24000;

// 분할 분석 대상 정보
export interface AnalysisChunk {
  chat: ImportedChat;

  totalMessages: number;
  includedMessages: number;
  remainingMessages: number;

  characterCount: number;
  isChunked: boolean;
}

// 실제 API 입력 데이터의 길이 계산
export function getAnalysisLength(chat: ImportedChat, context: AnalysisContext): number {
  return createStoryPrompt(chat, context).length;
}

// 다음 분석 구간 생성
export function createAnalysisChunk(chat: ImportedChat, context: AnalysisContext): AnalysisChunk {
  const totalMessages = chat.messages.length;

  if (totalMessages === 0) {
    throw new Error("분석할 새로운 대화가 없습니다.");
  }

  // 기존 기록 및 이전 줄거리만 포함한 길이
  const contextLength = getAnalysisLength(
    {
      ...chat,
      messages: [],
    },
    context,
  );

  if (contextLength >= MAX_ANALYSIS_CHARACTERS) {
    throw new Error(
      "기존 기록과 누적 줄거리만으로 분석 한도를 초과했습니다. 기록을 정리한 후 다시 시도해 주세요.",
    );
  }

  // 특정 개수만큼 대화를 포함했을 때의 길이
  const getLength = (count: number) => {
    return getAnalysisLength(
      {
        ...chat,

        messages: chat.messages.slice(0, count),
      },
      context,
    );
  };

  // 최소 한 개의 메시지가 포함되어야 함
  const firstMessageLength = getLength(1);

  if (firstMessageLength > MAX_ANALYSIS_CHARACTERS) {
    throw new Error("첫 번째 미분석 메시지와 기존 기록을 합친 길이가 분석 한도를 초과했습니다.");
  }

  // 기존 기록이 많거나 단일 메시지가 길다면
  // 최대 허용 길이 안에서 최소 1개는 포함
  const targetLength = Math.min(
    MAX_ANALYSIS_CHARACTERS,

    Math.max(TARGET_CHUNK_CHARACTERS, firstMessageLength),
  );

  // 이진 탐색으로 한 구간에 포함할
  // 최대 메시지 개수 찾기
  let low = 1;
  let high = totalMessages;

  let bestCount = 1;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);

    const length = getLength(middle);

    if (length <= targetLength) {
      bestCount = middle;

      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  // 이번 분석에 포함할 메시지
  const chunkChat: ImportedChat = {
    ...chat,

    messages: chat.messages.slice(0, bestCount),
  };

  const remainingMessages = totalMessages - bestCount;

  return {
    chat: chunkChat,

    totalMessages,

    includedMessages: bestCount,

    remainingMessages,

    characterCount: getAnalysisLength(chunkChat, context),

    isChunked: remainingMessages > 0,
  };
}
