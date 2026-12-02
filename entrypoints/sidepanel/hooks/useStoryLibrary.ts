import { useEffect, useMemo, useState } from "react";
import { browser } from "wxt/browser";

import { useLocalStorage } from "./useLocalStorage";

import { getStorage, STORAGE_KEYS } from "../../../utils/storage";

import {
  ALL_STORIES,
  UNASSIGNED_STORY,
  SELECTED_STORY_KEY,
  STORY_LIBRARY_KEY,
  type StoryLibrary,
  type StoryOption,
} from "../../../types/story";

import type { CollectedChats } from "../../../types/chat";

import type { Note } from "../types/note";

export function useStoryLibrary(notes: Note[]) {
  // 수집된 채팅방 목록
  const [chats, setChats] = useState<CollectedChats>({});

  const [isChatsLoaded, setIsChatsLoaded] = useState(false);

  const [chatLoadError, setChatLoadError] = useState("");

  // 채팅방 기본 정보 저장
  const {
    value: library,
    setValue: setLibrary,
    isLoaded: isLibraryLoaded,
    loadFailed: libraryLoadFailed,
    storageError: libraryError,
  } = useLocalStorage<StoryLibrary>(STORY_LIBRARY_KEY, {});

  // 마지막으로 선택한 도감 저장
  const {
    value: selectedStory,
    setValue: setSelectedStory,
    isLoaded: isSelectionLoaded,
    loadFailed: selectionLoadFailed,
    storageError: selectionError,
  } = useLocalStorage<string>(SELECTED_STORY_KEY, ALL_STORIES);

  // 저장된 수집 데이터 불러오기
  useEffect(() => {
    let cancelled = false;
    let hasStorageChange = false;

    const handleStorageChange: Parameters<typeof browser.storage.onChanged.addListener>[0] = (
      changes,
      areaName,
    ) => {
      const chatChange = changes[STORAGE_KEYS.CHATS];

      if (areaName !== "local" || !chatChange) {
        return;
      }

      hasStorageChange = true;

      const nextChats = chatChange.newValue as CollectedChats | undefined;

      if (!cancelled) {
        setChats(nextChats ?? {});
        setChatLoadError("");
      }
    };

    browser.storage.onChanged.addListener(handleStorageChange);

    const loadChats = async () => {
      try {
        const storedChats = await getStorage<CollectedChats>(STORAGE_KEYS.CHATS, {});

        if (!cancelled && !hasStorageChange) {
          setChats(storedChats);
        }
      } catch {
        if (!cancelled && !hasStorageChange) {
          setChatLoadError("저장된 이야기 목록을 불러오지 못했습니다.");
        }
      } finally {
        if (!cancelled) {
          setIsChatsLoaded(true);
        }
      }
    };

    void loadChats();

    return () => {
      cancelled = true;

      browser.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  // 수집한 채팅방 정보를 도감 목록에 등록
  useEffect(() => {
    if (!isLibraryLoaded || libraryLoadFailed || !isChatsLoaded) {
      return;
    }

    const needsUpdate = Object.values(chats).some(chat => {
      const saved = library[chat.chatId];

      return !saved || saved.title !== chat.title || saved.updatedAt < chat.capturedAt;
    });

    if (!needsUpdate) return;

    setLibrary(previous => {
      const next = { ...previous };

      Object.values(chats).forEach(chat => {
        const saved = next[chat.chatId];

        next[chat.chatId] = {
          chatId: chat.chatId,
          title: chat.title,

          updatedAt: Math.max(saved?.updatedAt ?? 0, chat.capturedAt),
        };
      });

      return next;
    });
  }, [chats, library, isChatsLoaded, isLibraryLoaded, libraryLoadFailed, setLibrary]);

  // 선택 가능한 도감 목록 생성
  const stories = useMemo<StoryOption[]>(() => {
    const storyMap = new Map<string, StoryOption>();

    // 저장된 도감 정보
    Object.values(library).forEach(story => {
      storyMap.set(story.chatId, {
        id: story.chatId,
        title: story.title,
        noteCount: 0,
      });
    });

    // 현재 수집 데이터
    Object.values(chats).forEach(chat => {
      storyMap.set(chat.chatId, {
        id: chat.chatId,
        title: chat.title,
        noteCount: 0,
      });
    });

    let unassignedCount = 0;

    // 도감별 기록 개수 계산
    notes.forEach(note => {
      if (!note.chatId) {
        unassignedCount++;
        return;
      }

      const story = storyMap.get(note.chatId);

      if (story) {
        story.noteCount++;
      } else {
        storyMap.set(note.chatId, {
          id: note.chatId,

          title: `이야기 ${note.chatId.slice(0, 8)}`,

          noteCount: 1,
        });
      }
    });

    const savedStories = Array.from(storyMap.values()).sort((a, b) =>
      a.title.localeCompare(b.title, "ko"),
    );

    return [
      {
        id: ALL_STORIES,
        title: "모든 이야기",
        noteCount: notes.length,
      },

      ...savedStories,

      {
        id: UNASSIGNED_STORY,
        title: "미분류 기록",
        noteCount: unassignedCount,
      },
    ];
  }, [library, chats, notes]);

  const isLoaded = isChatsLoaded && isLibraryLoaded && isSelectionLoaded;

  const loadFailed = libraryLoadFailed || selectionLoadFailed;

  // 저장된 선택값이 유효하지 않을 경우 복원
  useEffect(() => {
    if (!isLoaded || loadFailed || chatLoadError) {
      return;
    }

    const exists = stories.some(story => story.id === selectedStory);

    if (!exists) {
      setSelectedStory(ALL_STORIES);
    }
  }, [stories, selectedStory, isLoaded, loadFailed, chatLoadError, setSelectedStory]);

  const selectedStoryInfo = stories.find(story => story.id === selectedStory);

  return {
    // 타임라인에서 사용할 수집 대화
    chats,

    stories,
    selectedStory,
    selectedStoryInfo,
    setSelectedStory,
    isLoaded,
    loadFailed,

    storageError: libraryError || selectionError || chatLoadError,
  };
}
