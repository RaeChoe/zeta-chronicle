import { useEffect, useRef, useState } from "react";

import { importCurrentChat, connectChatCollector } from "../../../utils/chatService";

import { mergeMessages } from "../../../utils/mergeMessages";
import { STORAGE_KEYS } from "../../../utils/storage";

import { useLocalStorage } from "./useLocalStorage";

import type { CollectedChats, ImportedChat } from "../../../types/chat";

export function useChatCollector() {
  // Chrome Storage 기반 채팅방 데이터 관리
  const {
    value: chats,
    setValue: setChats,
    isLoaded,
    loadFailed,
    storageError,
  } = useLocalStorage<CollectedChats>(STORAGE_KEYS.CHATS, {});

  const [activeChatId, setActiveChatId] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);

  const [isCollecting, setIsCollecting] = useState(false);

  const [error, setError] = useState("");

  const disconnectRef = useRef<(() => void) | null>(null);

  const mountedRef = useRef(true);

  const chat = activeChatId ? (chats[activeChatId] ?? null) : null;

  // 마지막으로 수집한 채팅방 복원
  useEffect(() => {
    if (!isLoaded) return;

    setActiveChatId(previous => {
      if (previous && chats[previous]) {
        return previous;
      }

      const latestChat = Object.values(chats).sort((a, b) => b.capturedAt - a.capturedAt)[0];

      return latestChat?.chatId ?? null;
    });
  }, [isLoaded, chats]);

  // 수집 데이터 병합 및 저장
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
    if (!isLoaded || loadFailed || isCollecting || isLoading) {
      return;
    }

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
    if (!isLoaded || loadFailed || isLoading || isCollecting || disconnectRef.current) {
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
    if (!isLoaded || loadFailed || !activeChatId || isCollecting || isLoading) {
      return;
    }

    setChats(previous => {
      const next = { ...previous };

      delete next[activeChatId];

      return next;
    });

    setActiveChatId(null);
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
    isLoaded,
    loadFailed,
    storageError,
    isLoading,
    isCollecting,
    error,
    collect,
    reset,
    startAutoCollect,
    stopAutoCollect,
  };
}
