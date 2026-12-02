import type { ChatMessage, ImportedChat } from "../types/chat";

import type { AnalysisHistory, AnalysisStats, ChatAnalysisHistory } from "../types/analysisHistory";

import { getStorage, setStorage, STORAGE_KEYS } from "./storage";

// 메시지 해시 생성
export async function createMessageHash(message: ChatMessage): Promise<string> {
  const content = JSON.stringify([message.role, message.speaker, message.content]);

  const encoded = new TextEncoder().encode(content);

  const buffer = await crypto.subtle.digest("SHA-256", encoded);

  return Array.from(new Uint8Array(buffer))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

// 전체 분석 이력 조회
export async function getAnalysisHistory(): Promise<AnalysisHistory> {
  return getStorage<AnalysisHistory>(STORAGE_KEYS.ANALYSIS_HISTORY, {});
}

// 특정 채팅방의 분석 이력 조회
export async function getChatAnalysisHistory(chatId: string): Promise<ChatAnalysisHistory | null> {
  const history = await getAnalysisHistory();

  return history[chatId] ?? null;
}

// 신규 및 변경 메시지 조회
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

  const hashes = await Promise.all(
    chat.messages.map(async message => ({
      message,
      hash: await createMessageHash(message),
    })),
  );

  for (const { message, hash } of hashes) {
    const previousHash = savedMessages[message.id];

    if (previousHash === undefined) {
      newMessages++;
      pendingMessages.push(message);
      continue;
    }

    if (previousHash !== hash) {
      changedMessages++;
      pendingMessages.push(message);
      continue;
    }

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

// 새로운 분석 이력 데이터 생성
// 여기에서는 실제 저장하지 않음
export async function buildAnalysisHistory(
  chat: ImportedChat,
  summary: string,
): Promise<AnalysisHistory> {
  const hashes = await Promise.all(
    chat.messages.map(async message => ({
      id: message.id,
      hash: await createMessageHash(message),
    })),
  );

  const history = await getAnalysisHistory();

  const previous = history[chat.chatId];

  const messages = {
    ...previous?.messages,
  };

  for (const { id, hash } of hashes) {
    messages[id] = hash;
  }

  return {
    ...history,

    [chat.chatId]: {
      chatId: chat.chatId,
      messages,
      summary,
      analyzedAt: Date.now(),
    },
  };
}

// 분석 이력 단독 저장
export async function saveAnalysisHistory(chat: ImportedChat, summary: string): Promise<void> {
  const nextHistory = await buildAnalysisHistory(chat, summary);

  await setStorage(STORAGE_KEYS.ANALYSIS_HISTORY, nextHistory);
}

// 특정 채팅방 분석 이력 초기화
export async function resetAnalysisHistory(chatId: string): Promise<void> {
  const history = await getAnalysisHistory();

  const nextHistory = {
    ...history,
  };

  delete nextHistory[chatId];

  await setStorage(STORAGE_KEYS.ANALYSIS_HISTORY, nextHistory);
}
