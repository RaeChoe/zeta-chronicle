import type { ChatMessage, MessageRole, ChatSnapshot } from "../types/chat";

export function extractMessages(): ChatMessage[] {
  const rows = document.querySelectorAll<HTMLElement>(
    '[role="log"] [data-key^="message-MESSAGE-"]',
  );

  const messages: ChatMessage[] = [];

  rows.forEach(element => {
    const body = element.querySelector<HTMLElement>(".chat");

    const id = element.dataset.key;
    const index = Number(element.dataset.index);
    const content = body?.innerText.trim();

    if (!id || !content || !Number.isInteger(index)) {
      return;
    }

    const isUser = Boolean(element.querySelector(".bg-bubble-user"));

    const isCharacter = Boolean(element.querySelector(".bg-gray-sub1"));

    const role: MessageRole = isUser ? "user" : isCharacter ? "character" : "narration";

    const speaker =
      element.querySelector("span.caption1")?.textContent?.trim() ||
      (role === "narration" ? "나레이션" : "알 수 없음");

    messages.push({
      id,
      index,
      role,
      speaker,
      content,
    });
  });

  return messages.sort((a, b) => a.index - b.index);
}

export function extractChatTitle(): string {
  const header = document.querySelector<HTMLElement>('[data-testid="chat-header-profile"]');

  return header?.innerText.trim() || "제목 없는 이야기";
}

export function extractChatSnapshot(): ChatSnapshot {
  return {
    title: extractChatTitle(),
    messages: extractMessages(),
    capturedAt: Date.now(),
  };
}
