import { useEffect, useRef, useState } from "react";

import { importCurrentChat, connectChatCollector } from "../../../utils/chatService";

import { mergeMessages } from "../../../utils/mergeMessages";

import type { CollectedChats, ImportedChat } from "../../../types/chat";

export function useChatCollector() {
  const [chats, setChats] = useState<CollectedChats>({});

  const [activeChatId, setActiveChatId] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isCollecting, setIsCollecting] = useState(false);
  const [error, setError] = useState("");

  const disconnectRef = useRef<(() => void) | null>(null);

  const mountedRef = useRef(true);

  const chat = activeChatId ? (chats[activeChatId] ?? null) : null;

  // 수집 데이터 병합
  const saveSnapshot = (incoming: ImportedChat) => {
    if (!mountedRef.current) return;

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
  };

  // 수동 수집
  const collect = async () => {
    if (isCollecting || isLoading) return;

    setIsLoading(true);
    setError("");

    try {
      const incoming = await importCurrentChat();

      saveSnapshot(incoming);
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : "대화를 수집하는 중 오류가 발생했습니다.");
      }
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  };

  // 자동 수집 시작
  const startAutoCollect = async () => {
    if (isLoading || isCollecting || disconnectRef.current) {
      return;
    }

    setIsLoading(true);
    setError("");

    let disconnected = false;

    try {
      const disconnect = await connectChatCollector({
        onSnapshot: saveSnapshot,

        onError: message => {
          if (mountedRef.current) {
            setError(message);
          }
        },

        onDisconnect: () => {
          disconnected = true;
          disconnectRef.current = null;

          if (mountedRef.current) {
            setIsCollecting(false);
          }
        },
      });

      if (!mountedRef.current || disconnected) {
        disconnect();
        return;
      }

      disconnectRef.current = disconnect;

      setIsCollecting(true);
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : "자동 수집 연결에 실패했습니다.");

        setIsCollecting(false);
      }
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  };

  // 자동 수집 종료
  const stopAutoCollect = () => {
    disconnectRef.current?.();

    disconnectRef.current = null;

    setIsCollecting(false);
  };

  // 현재 채팅방 수집 데이터 초기화
  const reset = () => {
    if (!activeChatId || isCollecting || isLoading) {
      return;
    }

    setChats(previous => {
      const next = { ...previous };

      delete next[activeChatId];

      return next;
    });

    setError("");
  };

  // 컴포넌트 제거 시 연결 정리
  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      disconnectRef.current?.();

      disconnectRef.current = null;
    };
  }, []);

  return {
    chat,
    isLoading,
    isCollecting,
    error,
    collect,
    reset,
    startAutoCollect,
    stopAutoCollect,
  };
}
