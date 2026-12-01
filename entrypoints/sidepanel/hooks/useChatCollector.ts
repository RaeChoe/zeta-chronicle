import { useState } from "react";

import { importCurrentChat } from "../../../utils/chatService";
import { mergeMessages } from "../../../utils/mergeMessages";

import type { CollectedChats } from "../../../types/chat";

export function useChatCollector() {
  const [chats, setChats] = useState<CollectedChats>({});
  const [activeChatId, setActiveChatId] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const chat = activeChatId ? (chats[activeChatId] ?? null) : null;

  const collect = async () => {
    setIsLoading(true);
    setError("");

    try {
      const incoming = await importCurrentChat();

      setChats(previous => {
        const existing = previous[incoming.chatId];

        const messages = mergeMessages(existing?.messages ?? [], incoming.messages);

        return {
          ...previous,
          [incoming.chatId]: {
            ...incoming,
            messages,
          },
        };
      });

      setActiveChatId(incoming.chatId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "대화를 수집하는 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const reset = () => {
    if (!activeChatId) return;

    setChats(previous => {
      const next = { ...previous };

      delete next[activeChatId];

      return next;
    });

    setError("");
  };

  return {
    chat,
    isLoading,
    error,
    collect,
    reset,
  };
}
