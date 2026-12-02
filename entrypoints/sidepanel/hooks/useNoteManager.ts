import { useRef, useState } from "react";
import { browser } from "wxt/browser";

import { useLocalStorage } from "./useLocalStorage";

import { getStorage, STORAGE_KEYS } from "../../../utils/storage";

import { buildAnalysisHistory } from "../../../utils/analysisHistory";

import { mergeAnalyzedNotes } from "../../../utils/mergeAnalyzedNotes";

import type { AnalyzedNote } from "../../../types/analysis";

import type { ImportedChat } from "../../../types/chat";

import type { Note, NoteFormData } from "../types/note";

export function useNoteManager() {
  const {
    value: notes,
    replaceStoredValue,
    isLoaded,
    loadFailed,
    storageError,
  } = useLocalStorage<Note[]>(STORAGE_KEYS.NOTES, []);

  const [isCommitting, setIsCommitting] = useState(false);

  const [error, setError] = useState("");

  const commitLockRef = useRef(false);

  // 수동 및 AI 기록 변경을 하나의 저장 경로로 통합
  const commit = async <T>(
    prepare: (saved: Note[]) => Promise<{
      notes: Note[];
      extra?: Record<string, unknown>;
      result: T;
    }>,
  ): Promise<T> => {
    if (!isLoaded || loadFailed || commitLockRef.current) {
      throw new Error("현재 기록을 저장할 수 없습니다.");
    }

    commitLockRef.current = true;

    setIsCommitting(true);
    setError("");

    try {
      const saved = await getStorage<Note[]>(STORAGE_KEYS.NOTES, []);

      // 메모리와 저장소의 데이터 비교
      if (JSON.stringify(saved) !== JSON.stringify(notes)) {
        throw new Error("다른 화면에서 기록이 변경되었습니다. 사이드 패널을 다시 열어 주세요.");
      }

      // 저장할 데이터 구성
      const next = await prepare(saved);

      // 실제 Chrome Storage 저장
      await browser.storage.local.set({
        ...next.extra,

        [STORAGE_KEYS.NOTES]: next.notes,
      });

      // 실제 저장 성공 이후 UI만 변경
      // 추가 쓰기 없음
      replaceStoredValue(next.notes);

      return next.result;
    } catch (cause) {
      const failure = cause instanceof Error ? cause : new Error("기록을 저장하지 못했습니다.");

      setError(failure.message);

      throw failure;
    } finally {
      commitLockRef.current = false;

      setIsCommitting(false);
    }
  };

  // 수동 기록 생성
  const addNote = async (data: NoteFormData, chatId: string) => {
    const now = Date.now();

    const note: Note = {
      ...data,

      id: crypto.randomUUID(),
      chatId,

      source: "manual",
      sourceText: "",

      createdAt: now,
      updatedAt: now,
    };

    return commit(async saved => ({
      notes: [note, ...saved],
      result: note,
    }));
  };

  // 기존 기록 수정
  const updateNote = async (id: string, data: NoteFormData) => {
    return commit(async saved => {
      if (!saved.some(note => note.id === id)) {
        throw new Error("수정할 기록을 찾을 수 없습니다.");
      }

      const now = Date.now();

      return {
        notes: saved.map(note =>
          note.id === id
            ? {
                ...note,
                ...data,

                updatedAt: Math.max(now, note.updatedAt + 1),
              }
            : note,
        ),

        result: undefined,
      };
    });
  };

  // 기존 기록 삭제
  const deleteNote = async (id: string) => {
    return commit(async saved => ({
      notes: saved.filter(note => note.id !== id),

      result: undefined,
    }));
  };

  // AI 분석 결과 및 분석 이력 저장
  const commitAnalysis = async (
    drafts: AnalyzedNote[],
    chat: ImportedChat,
    summary: string,
    skippedCount: number,
  ) => {
    return commit(async saved => {
      const merged = mergeAnalyzedNotes(saved, drafts, chat);

      // 검증에 실패한 결과가 없을 때만
      // 분석 이력을 완료 처리
      const extra =
        skippedCount === 0
          ? {
              [STORAGE_KEYS.ANALYSIS_HISTORY]: await buildAnalysisHistory(chat, summary),
            }
          : {};

      const counts = [
        `신규 ${merged.createdCount}개`,
        `갱신 ${merged.updatedCount}개`,
        `중복 제외 ${merged.duplicateCount}개`,
      ].join(" · ");

      return {
        notes: merged.notes,
        extra,

        result:
          skippedCount > 0
            ? `${counts}. 일부 결과의 검증 실패로 분석 이력은 유지됩니다.`
            : `${counts}. 분석 이력 저장 완료.`,
      };
    });
  };

  return {
    notes,

    isLoaded,
    loadFailed,

    storageError: storageError || error,

    isCommitting,
    commitLockRef,

    addNote,
    updateNote,
    deleteNote,
    commitAnalysis,
  };
}
