import { useEffect, useMemo, useRef, useState } from "react";

import type { ImportedChat, ChatMessage } from "../../../types/chat";

import type { AnalysisStats, ChatAnalysisHistory } from "../../../types/analysisHistory";

import {
  MAX_ANALYSIS_CHARACTERS,
  type AnalysisContext,
  type AnalysisMode,
  type AnalyzedNote,
  type StoryAnalysisResult,
} from "../../../types/analysis";

import type { Note } from "../types/note";

import { getChatAnalysisHistory, getPendingMessages } from "../../../utils/analysisHistory";

import { requestStoryAnalysis } from "../../../utils/aiService";

import { createStoryPrompt } from "../../../utils/storyAnalysis";

import { createAnalysisChunk, type AnalysisChunk } from "../../../utils/chunkMessages";

// 분석 결과 저장 함수 타입
export type CommitAnalysis = (
  drafts: AnalyzedNote[],
  chat: ImportedChat,
  summary: string,
  skippedCount: number,
) => Promise<string>;

// 훅 입력값
interface UseStoryAnalysisOptions {
  chat: ImportedChat;
  existingNotes: Note[];
  disabled?: boolean;
  onCommit: CommitAnalysis;
}

// 외부 전송 동의 이전에 확정한 분석 데이터
interface PreparedAnalysis {
  chat: ImportedChat;
  context: AnalysisContext;
  mode: AnalysisMode;
  remainingMessages: number;
  characterCount: number;
}

// 수정 가능한 기록 속성
type EditableNote = Pick<AnalyzedNote, "category" | "title" | "content">;

// 분석 구간 계산 결과
interface ChunkPlan {
  chunk: AnalysisChunk | null;
  error: string;
}

export function useStoryAnalysis({
  chat,
  existingNotes,
  disabled = false,
  onCommit,
}: UseStoryAnalysisOptions) {
  // 분석 이력
  const [history, setHistory] = useState<ChatAnalysisHistory | null>(null);

  const [stats, setStats] = useState<AnalysisStats | null>(null);

  const [pendingMessages, setPendingMessages] = useState<ChatMessage[]>([]);

  const [checkedChat, setCheckedChat] = useState<ImportedChat | null>(null);

  // 로딩 상태
  const [isChecking, setIsChecking] = useState(true);

  const [checkFailed, setCheckFailed] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [isSaving, setIsSaving] = useState(false);

  // 중복 분석 및 저장 방지
  const operationLockRef = useRef(false);

  // 분석 요청 및 결과
  const [prepared, setPrepared] = useState<PreparedAnalysis | null>(null);

  const [analyzedChat, setAnalyzedChat] = useState<ImportedChat | null>(null);

  const [analyzedContext, setAnalyzedContext] = useState<AnalysisContext | null>(null);

  const [result, setResult] = useState<StoryAnalysisResult | null>(null);

  // 기록 후보 및 선택 상태
  const [drafts, setDrafts] = useState<AnalyzedNote[]>([]);

  const [selected, setSelected] = useState<boolean[]>([]);

  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  // 사용자 안내 메시지
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // 분석 이력 갱신 트리거
  const [revision, setRevision] = useState(0);

  const isBusy = isAnalyzing || isSaving;

  const isStateReady = !isChecking && !checkFailed && checkedChat === chat;

  const selectedCount = selected.filter(Boolean).length;

  const hasInvalidDraft = drafts.some(
    (note, index) => selected[index] && (!note.title.trim() || !note.content.trim()),
  );

  const createCount = drafts.filter(note => note.action === "create").length;

  const updateCount = drafts.filter(note => note.action === "update").length;

  // 분석 진행률
  const progress = stats && stats.total > 0 ? Math.round((stats.analyzed / stats.total) * 100) : 0;

  // 분석 이력 및 신규·변경 메시지 확인
  useEffect(() => {
    let cancelled = false;

    const loadAnalysisState = async () => {
      setIsChecking(true);
      setCheckFailed(false);

      try {
        const savedHistory = await getChatAnalysisHistory(chat.chatId);

        const pending = await getPendingMessages(chat, savedHistory);

        if (cancelled) return;

        setHistory(savedHistory);
        setStats(pending.stats);
        setPendingMessages(pending.messages);

        setCheckedChat(chat);
      } catch {
        if (!cancelled) {
          setCheckFailed(true);

          setHistory(null);
          setStats(null);
          setPendingMessages([]);
          setCheckedChat(null);

          setError("분석 이력을 불러오지 못했습니다.");
        }
      } finally {
        if (!cancelled) {
          setIsChecking(false);
        }
      }
    };

    void loadAnalysisState();

    return () => {
      cancelled = true;
    };
  }, [chat, revision]);

  // 현재 채팅방에 소속된 기록만 참고
  const referenceNotes = useMemo(() => {
    return existingNotes
      .filter(note => note.chatId === chat.chatId)
      .map(note => ({
        id: note.id,
        category: note.category,
        title: note.title,
        content: note.content,
        updatedAt: note.updatedAt,
      }));
  }, [existingNotes, chat.chatId]);

  // 증분 분석에 사용할 참고 데이터
  const incrementalContext = useMemo<AnalysisContext>(
    () => ({
      previousSummary: history?.summary ?? "",
      existingNotes: referenceNotes,
    }),
    [history, referenceNotes],
  );

  // 전체 재분석에 사용할 참고 데이터
  const fullContext = useMemo<AnalysisContext>(
    () => ({
      previousSummary: "",
      existingNotes: referenceNotes,
    }),
    [referenceNotes],
  );

  // 다음 분석 구간 계산
  const chunkPlan = useMemo<ChunkPlan>(() => {
    if (!isStateReady || pendingMessages.length === 0) {
      return {
        chunk: null,
        error: "",
      };
    }

    try {
      const pendingChat: ImportedChat = {
        ...chat,
        messages: pendingMessages,
      };

      return {
        chunk: createAnalysisChunk(pendingChat, incrementalContext),

        error: "",
      };
    } catch (cause) {
      return {
        chunk: null,

        error: cause instanceof Error ? cause.message : "분석 구간을 구성하지 못했습니다.",
      };
    }
  }, [chat, pendingMessages, incrementalContext, isStateReady]);

  const nextChunk = chunkPlan.chunk;

  // 전체 재분석 시 입력 길이 계산
  const fullAnalysisLength = useMemo(() => {
    return createStoryPrompt(chat, fullContext).length;
  }, [chat, fullContext]);

  const isFullAnalysisTooLong = fullAnalysisLength > MAX_ANALYSIS_CHARACTERS;

  // 공통 분석 실행 조건
  const canPrepareAnalysis = !disabled && !isBusy && isStateReady && !prepared && !result;

  // 증분 분석 실행 가능 여부
  const canAnalyzeIncremental = canPrepareAnalysis && nextChunk !== null;

  // 전체 재분석 실행 가능 여부
  const canAnalyzeFull = canPrepareAnalysis && chat.messages.length > 0 && !isFullAnalysisTooLong;

  // 분석 결과 저장 가능 여부
  const canSave =
    !disabled &&
    !isBusy &&
    result !== null &&
    analyzedChat !== null &&
    !hasInvalidDraft &&
    editingIndex === null;

  // 분석 이력 다시 조회
  const refreshHistory = () => {
    if (operationLockRef.current) return;

    setError("");

    // 조회 완료 전까지 기존 분석 계획 사용 방지
    setCheckedChat(null);
    setIsChecking(true);

    setRevision(previous => previous + 1);
  };

  // 분석 대상 확정 및 외부 전송 동의 준비
  const prepareAnalysis = (mode: AnalysisMode) => {
    if (!canPrepareAnalysis || operationLockRef.current) {
      return;
    }

    setError("");
    setSuccess("");

    // 증분 및 분할 분석
    if (mode === "incremental") {
      if (!nextChunk) {
        setError(chunkPlan.error || "분석할 새로운 대화가 없습니다.");

        return;
      }

      setPrepared({
        chat: {
          ...nextChunk.chat,

          messages: nextChunk.chat.messages.map(message => ({ ...message })),
        },

        context: incrementalContext,
        mode,

        remainingMessages: nextChunk.remainingMessages,

        characterCount: nextChunk.characterCount,
      });

      return;
    }

    // 전체 재분석
    if (chat.messages.length === 0) {
      setError("분석할 대화가 없습니다.");

      return;
    }

    if (isFullAnalysisTooLong) {
      setError("전체 대화가 한 번에 재분석할 수 있는 길이를 초과했습니다.");

      return;
    }

    setPrepared({
      chat: {
        ...chat,

        messages: chat.messages.map(message => ({ ...message })),
      },

      context: fullContext,
      mode,
      remainingMessages: 0,

      characterCount: fullAnalysisLength,
    });
  };

  // 외부 전송 동의 취소
  const cancelPreparation = () => {
    if (operationLockRef.current) return;

    setPrepared(null);
  };

  // 분석 결과 초기화
  const clearResult = () => {
    setResult(null);
    setDrafts([]);
    setSelected([]);

    setAnalyzedChat(null);
    setAnalyzedContext(null);

    setEditingIndex(null);
  };

  // 사용자 동의 이후 실제 AI 분석 요청
  const handleAnalyze = async () => {
    if (!prepared || disabled || isBusy || operationLockRef.current) {
      return;
    }

    // 렌더링 이전의 연속 요청도 방지
    operationLockRef.current = true;

    const request = prepared;

    setPrepared(null);
    setIsAnalyzing(true);

    setError("");
    setSuccess("");

    clearResult();

    try {
      const response = await requestStoryAnalysis(request.chat, request.context);

      if (!response.success) {
        setError(response.error);
        return;
      }

      setResult(response.data);

      setDrafts(response.data.notes);

      setSelected(response.data.notes.map(() => true));

      // 분석 당시의 원본 대화 및 참고 정보 보관
      setAnalyzedChat(request.chat);
      setAnalyzedContext(request.context);
    } catch {
      setError("스토리 분석 중 오류가 발생했습니다.");
    } finally {
      operationLockRef.current = false;
      setIsAnalyzing(false);
    }
  };

  // 개별 기록 선택 변경
  const toggleNote = (index: number) => {
    if (operationLockRef.current) return;

    setSelected(previous => previous.map((value, i) => (i === index ? !value : value)));
  };

  // 전체 기록 선택 및 해제
  const toggleAllNotes = () => {
    if (operationLockRef.current) return;

    setSelected(previous => {
      const shouldSelect = !previous.every(Boolean);

      return previous.map(() => shouldSelect);
    });
  };

  // 기록 편집 시작
  const startEdit = (index: number) => {
    if (operationLockRef.current || editingIndex !== null || !drafts[index]) {
      return;
    }

    setEditingIndex(index);
  };

  // 기록 편집 취소
  const cancelEdit = () => {
    if (operationLockRef.current) return;

    setEditingIndex(null);
  };

  // 편집한 기록 후보 반영
  const updateDraft = (index: number, changes: EditableNote) => {
    if (operationLockRef.current || editingIndex !== index) {
      return;
    }

    const title = changes.title.trim();
    const content = changes.content.trim();

    if (!title || !content) return;

    setDrafts(previous =>
      previous.map((note, i) =>
        i === index
          ? {
              ...note,
              ...changes,
              title,
              content,
            }
          : note,
      ),
    );

    setEditingIndex(null);
  };

  // 분석 결과 및 이력 저장
  const handleSave = async () => {
    if (!canSave || !result || !analyzedChat || operationLockRef.current) {
      return;
    }

    // 일부 기록을 제외할 경우 명시적으로 확인
    if (selectedCount < drafts.length) {
      const confirmed = window.confirm(
        "선택하지 않은 기록은 저장하지 않습니다. 검토를 완료하면 이번 분석 구간의 대화는 분석 완료로 처리될 수 있습니다. 계속할까요?",
      );

      if (!confirmed) return;
    }

    operationLockRef.current = true;

    setIsSaving(true);
    setError("");
    setSuccess("");

    try {
      const selectedDrafts = drafts.filter((_, index) => selected[index]);

      // 실제 분석한 대화 구간만 저장
      const message = await onCommit(
        selectedDrafts,
        analyzedChat,
        result.summary,
        result.skippedCount,
      );

      setSuccess(message);

      clearResult();

      // 저장된 분석 이력을 다시 확인
      setCheckedChat(null);
      setIsChecking(true);

      setRevision(previous => previous + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "기록을 저장하지 못했습니다.");
    } finally {
      operationLockRef.current = false;
      setIsSaving(false);
    }
  };

  // 분석 결과 검토 취소
  const handleCancel = () => {
    if (isBusy || operationLockRef.current) {
      return;
    }

    const confirmed = window.confirm("현재 분석 결과를 저장하지 않고 닫을까요?");

    if (!confirmed) return;

    clearResult();
    setError("");
  };

  return {
    // 분석 이력 및 진행 상태
    history,
    stats,
    progress,
    pendingCount: pendingMessages.length,

    isChecking,
    checkFailed,
    isAnalyzing,
    isSaving,
    isBusy,

    // 분석 실행 가능 여부
    canAnalyzeIncremental,
    canAnalyzeFull,
    canSave,

    // 분할 분석 정보
    nextChunk,
    chunkError: chunkPlan.error,
    isFullAnalysisTooLong,

    // 분석 요청 및 결과
    prepared,
    analyzedChat,
    analyzedContext,
    result,

    // 기록 후보 및 선택 상태
    drafts,
    selected,
    selectedCount,
    editingIndex,
    createCount,
    updateCount,

    // 사용자 안내
    error,
    success,

    // 분석 관련 함수
    refreshHistory,
    prepareAnalysis,
    cancelPreparation,
    handleAnalyze,
    handleSave,
    handleCancel,

    // 기록 후보 관리 함수
    toggleNote,
    toggleAllNotes,
    startEdit,
    cancelEdit,
    updateDraft,
  };
}
