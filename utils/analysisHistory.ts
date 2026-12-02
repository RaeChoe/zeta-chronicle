import type { ChatMessage, ImportedChat } from "../types/chat";

import type { AnalysisHistory, AnalysisStats, ChatAnalysisHistory } from "../types/analysisHistory";

import { getStorage, setStorage, STORAGE_KEYS } from "./storage";

// 메시지 내용의 고유 해시 생성
export async function createMessageHash(message: ChatMessage): Promise<string> {
  const content = JSON.stringify([message.role, message.speaker, message.content]);

  const encoded = new TextEncoder().encode(content);

  const buffer = await crypto.subtle.digest("SHA-256", encoded);

  return Array.from(new Uint8Array(buffer))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

// 전체 분석 이력 불러오기
export async function getAnalysisHistory(): Promise<AnalysisHistory> {
  return getStorage<AnalysisHistory>(STORAGE_KEYS.ANALYSIS_HISTORY, {});
}

// 특정 채팅방의 분석 이력 불러오기
export async function getChatAnalysisHistory(chatId: string): Promise<ChatAnalysisHistory | null> {
  const history = await getAnalysisHistory();

  return history[chatId] ?? null;
}

// 신규 및 변경 메시지 확인
export async function getPendingMessages(
  chat: ImportedChat,
  history: ChatAnalysisHistory | null,
): Promise<{
  messages: ChatMessage[];
  stats: AnalysisStats;
}> {
  const savedMessages = history?.chatId === chat.chatId ? history.messages : {};

  const pendingMessages: ChatMessage[] = [];

  let analyzed = 0;
  let newMessages = 0;
  let changedMessages = 0;

  // 각 메시지의 해시 생성
  const hashes = await Promise.all(
    chat.messages.map(async message => ({
      message,
      hash: await createMessageHash(message),
    })),
  );

  // 이전 분석 이력과 비교
  for (const { message, hash } of hashes) {
    const previousHash = savedMessages[message.id];

    // 분석한 적 없는 메시지
    if (previousHash === undefined) {
      newMessages++;

      pendingMessages.push(message);

      continue;
    }

    // 기존 메시지의 내용이 변경된 경우
    if (previousHash !== hash) {
      changedMessages++;

      pendingMessages.push(message);

      continue;
    }

    // 이미 분석했고 변경되지 않은 메시지
    analyzed++;
  }

  return {
    messages: pendingMessages,

    stats: {
      total: chat.messages.length,
      analyzed,
      newMessages,
      changedMessages,
      pending: pendingMessages.length,
    },
  };
}

// 분석 확정 이력 저장
// 사용자 검토 및 기록 저장이 완료된 뒤 호출
export async function saveAnalysisHistory(chat: ImportedChat, summary: string): Promise<void> {
  const hashes = await Promise.all(
    chat.messages.map(async message => ({
      id: message.id,
      hash: await createMessageHash(message),
    })),
  );

  const history = await getAnalysisHistory();

  const previous = history[chat.chatId];

  // 기존 메시지의 분석 이력 유지
  const messages = {
    ...previous?.messages,
  };

  // 이번 분석에서 처리한 메시지 이력 추가
  for (const { id, hash } of hashes) {
    messages[id] = hash;
  }

  const nextHistory: AnalysisHistory = {
    ...history,

    [chat.chatId]: {
      chatId: chat.chatId,
      messages,
      summary,
      analyzedAt: Date.now(),
    },
  };

  await setStorage(STORAGE_KEYS.ANALYSIS_HISTORY, nextHistory);
}

// 특정 채팅방의 분석 이력 초기화
export async function resetAnalysisHistory(chatId: string): Promise<void> {
  const history = await getAnalysisHistory();

  const nextHistory = {
    ...history,
  };

  delete nextHistory[chatId];

  await setStorage(STORAGE_KEYS.ANALYSIS_HISTORY, nextHistory);
}
