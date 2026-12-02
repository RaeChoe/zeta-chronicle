import { useEffect, useMemo, useState } from "react";

import {
  Sparkles,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  Save,
  X,
  ShieldCheck,
  RefreshCw,
  Layers,
} from "lucide-react";

import AnalysisNoteCard from "./AnalysisNoteCard";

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

import styles from "./StoryAnalysis.module.css";

interface StoryAnalysisProps {
  chat: ImportedChat;
  existingNotes: Note[];
  disabled?: boolean;

  onCommit: (
    drafts: AnalyzedNote[],
    chat: ImportedChat,
    summary: string,
    skippedCount: number,
  ) => Promise<string>;
}

interface PreparedAnalysis {
  chat: ImportedChat;
  context: AnalysisContext;
  mode: AnalysisMode;
  remainingMessages: number;
  characterCount: number;
}

function StoryAnalysis({ chat, existingNotes, disabled = false, onCommit }: StoryAnalysisProps) {
  const [history, setHistory] = useState<ChatAnalysisHistory | null>(null);

  const [stats, setStats] = useState<AnalysisStats | null>(null);

  const [pendingMessages, setPendingMessages] = useState<ChatMessage[]>([]);

  const [checkedChat, setCheckedChat] = useState<ImportedChat | null>(null);

  const [isChecking, setIsChecking] = useState(true);

  const [checkFailed, setCheckFailed] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [isSaving, setIsSaving] = useState(false);

  const [prepared, setPrepared] = useState<PreparedAnalysis | null>(null);

  const [analyzedChat, setAnalyzedChat] = useState<ImportedChat | null>(null);

  const [analyzedContext, setAnalyzedContext] = useState<AnalysisContext | null>(null);

  const [result, setResult] = useState<StoryAnalysisResult | null>(null);

  const [drafts, setDrafts] = useState<AnalyzedNote[]>([]);

  const [selected, setSelected] = useState<boolean[]>([]);

  // 현재 편집 중인 기록
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [revision, setRevision] = useState(0);

  const isBusy = isAnalyzing || isSaving;

  const isStateReady = !isChecking && !checkFailed && checkedChat === chat;

  const selectedCount = selected.filter(Boolean).length;

  const hasInvalidDraft = drafts.some(
    (note, index) => selected[index] && (!note.title.trim() || !note.content.trim()),
  );

  const createCount = drafts.filter(note => note.action === "create").length;

  const updateCount = drafts.filter(note => note.action === "update").length;

  // 분석 이력 및 신규 메시지 확인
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

  // 현재 채팅방의 기존 기록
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

  // 증분 분석용 참고 데이터
  const incrementalContext = useMemo<AnalysisContext>(
    () => ({
      previousSummary: history?.summary ?? "",
      existingNotes: referenceNotes,
    }),
    [history, referenceNotes],
  );

  // 다음 분석 구간 계산
  const chunkPlan = useMemo<{
    chunk: AnalysisChunk | null;
    error: string;
  }>(() => {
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

      const chunk = createAnalysisChunk(pendingChat, incrementalContext);

      return {
        chunk,
        error: "",
      };
    } catch (error) {
      return {
        chunk: null,

        error: error instanceof Error ? error.message : "분석 구간을 구성하지 못했습니다.",
      };
    }
  }, [chat, pendingMessages, incrementalContext, isStateReady]);

  // 전체 재분석용 참고 데이터
  const fullContext = useMemo<AnalysisContext>(
    () => ({
      previousSummary: "",
      existingNotes: referenceNotes,
    }),
    [referenceNotes],
  );

  const fullAnalysisLength = useMemo(() => {
    return createStoryPrompt(chat, fullContext).length;
  }, [chat, fullContext]);

  const isFullAnalysisTooLong = fullAnalysisLength > MAX_ANALYSIS_CHARACTERS;

  // 분석 데이터 확정 및 외부 전송 안내
  const prepareAnalysis = (mode: AnalysisMode) => {
    if (disabled || isBusy || !isStateReady || prepared || result) {
      return;
    }

    setError("");
    setSuccess("");

    // 증분 및 분할 분석
    if (mode === "incremental") {
      const chunk = chunkPlan.chunk;

      if (!chunk) {
        setError(chunkPlan.error || "분석할 새로운 대화가 없습니다.");

        return;
      }

      setPrepared({
        chat: {
          ...chunk.chat,

          messages: chunk.chat.messages.map(message => ({ ...message })),
        },

        context: incrementalContext,
        mode,

        remainingMessages: chunk.remainingMessages,

        characterCount: chunk.characterCount,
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

  // 분석 결과 상태 초기화
  const clearResult = () => {
    setResult(null);
    setDrafts([]);
    setSelected([]);
    setAnalyzedChat(null);
    setAnalyzedContext(null);
    setEditingIndex(null);
  };

  // 사용자 동의 이후 AI 요청
  const handleAnalyze = async () => {
    if (!prepared || disabled || isBusy) {
      return;
    }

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

      setAnalyzedChat(request.chat);
      setAnalyzedContext(request.context);
    } catch {
      setError("스토리 분석 중 오류가 발생했습니다.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // 기록 선택 여부 변경
  const toggleNote = (index: number) => {
    setSelected(previous => previous.map((value, i) => (i === index ? !value : value)));
  };

  // 기록 후보 수정
  const updateDraft = (
    index: number,
    changes: Pick<AnalyzedNote, "category" | "title" | "content">,
  ) => {
    setDrafts(previous =>
      previous.map((note, i) => (i === index ? { ...note, ...changes } : note)),
    );

    setEditingIndex(null);
  };

  // 분석 결과 및 이력 저장
  const handleSave = async () => {
    if (
      disabled ||
      isBusy ||
      !result ||
      !analyzedChat ||
      hasInvalidDraft ||
      editingIndex !== null
    ) {
      return;
    }

    if (selectedCount < drafts.length) {
      const confirmed = window.confirm(
        "선택하지 않은 기록은 저장하지 않습니다. 검토를 완료하면 이번 분석 구간의 대화는 분석 완료로 처리될 수 있습니다. 계속할까요?",
      );

      if (!confirmed) return;
    }

    setIsSaving(true);
    setError("");
    setSuccess("");

    try {
      const selectedDrafts = drafts.filter((_, index) => selected[index]);

      // 실제 분석한 구간만 저장
      const message = await onCommit(
        selectedDrafts,
        analyzedChat,
        result.summary,
        result.skippedCount,
      );

      setSuccess(message);

      clearResult();

      setCheckedChat(null);
      setIsChecking(true);

      setRevision(previous => previous + 1);
    } catch (error) {
      setError(error instanceof Error ? error.message : "기록을 저장하지 못했습니다.");
    } finally {
      setIsSaving(false);
    }
  };

  // 분석 결과 취소
  const handleCancel = () => {
    if (isBusy) return;

    const confirmed = window.confirm("현재 분석 결과를 저장하지 않고 닫을까요?");

    if (!confirmed) return;

    clearResult();
    setError("");
  };

  const progress = stats && stats.total > 0 ? Math.round((stats.analyzed / stats.total) * 100) : 0;

  const nextChunk = chunkPlan.chunk;

  return (
    <section className={styles.container}>
      <h3 className={styles.analysisHeading}>
        <Sparkles size={18} />
        AI 스토리 분석
      </h3>

      {/* 분석 현황 */}
      {isChecking ? (
        <p className={styles.description}>분석 이력을 확인하는 중...</p>
      ) : (
        stats && (
          <>
            <div className={styles.statsGrid}>
              <div className={styles.stat}>
                <strong>{stats.total}</strong>
                <span>전체 대화</span>
              </div>

              <div className={styles.stat}>
                <strong className={styles.completed}>{stats.analyzed}</strong>

                <span>분석 완료</span>
              </div>

              <div className={styles.stat}>
                <strong className={styles.pending}>{stats.newMessages}</strong>

                <span>신규 대화</span>
              </div>

              <div className={styles.stat}>
                <strong className={styles.changed}>{stats.changedMessages}</strong>

                <span>변경된 대화</span>
              </div>
            </div>

            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-label="대화 분석 진행률"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className={styles.progressFill} style={{ width: `${progress}%` }} />
            </div>

            <p className={styles.description}>수집 대화 분석률 {progress}%</p>
          </>
        )
      )}

      {/* 분석 이력 조회 실패 */}
      {checkFailed && (
        <button
          type="button"
          className={styles.cancelButton}
          onClick={() => {
            setError("");
            setRevision(previous => previous + 1);
          }}
          disabled={isBusy}
        >
          <RefreshCw size={16} />
          분석 이력 다시 확인
        </button>
      )}

      {/* 기존 누적 줄거리 */}
      {history?.summary && (
        <details className={styles.previousSummary}>
          <summary>이전까지의 줄거리</summary>

          <p>{history.summary}</p>
        </details>
      )}

      {/* 다음 분석 구간 안내 */}
      {nextChunk?.isChunked && !result && (
        <div className={styles.chunkInfo}>
          <h4 className={styles.chunkHeading}>
            <Layers size={17} />
            장기 대화 분할 분석
          </h4>

          <p className={styles.description}>
            긴 대화를 여러 구간으로 나누어 순차적으로 분석합니다.
          </p>

          <div className={styles.chunkRow}>
            <span>미분석 대화</span>

            <strong>{nextChunk.totalMessages}개</strong>
          </div>

          <div className={styles.chunkRow}>
            <span>이번 분석 대상</span>

            <strong className={styles.chunkHighlight}>{nextChunk.includedMessages}개</strong>
          </div>

          <div className={styles.chunkRow}>
            <span>이후 남은 대화</span>

            <strong>{nextChunk.remainingMessages}개</strong>
          </div>

          <div className={styles.chunkRow}>
            <span>예상 입력 길이</span>

            <strong>{nextChunk.characterCount.toLocaleString()}자</strong>
          </div>

          <p className={styles.description}>
            이번 구간을 검토하고 저장한 뒤 다음 구간을 이어서 분석할 수 있습니다.
          </p>
        </div>
      )}

      {/* 분할 구간 구성 실패 */}
      {chunkPlan.error && !result && (
        <div className={styles.warning} role="alert">
          <AlertCircle size={16} />
          <span>{chunkPlan.error}</span>
        </div>
      )}

      {/* 분석 결과 검토 중에는 분석 버튼 숨김 */}
      {!result && (
        <>
          <button
            type="button"
            className={styles.analyzeButton}
            onClick={() => prepareAnalysis("incremental")}
            disabled={disabled || isBusy || !isStateReady || Boolean(prepared) || !nextChunk}
          >
            {isAnalyzing ? (
              <LoaderCircle size={18} className={styles.spinner} />
            ) : (
              <Sparkles size={18} />
            )}

            {isAnalyzing
              ? "이야기를 분석하는 중..."
              : nextChunk
                ? nextChunk.isChunked
                  ? `다음 대화 ${nextChunk.includedMessages}개 분석`
                  : `신규·변경 대화 ${nextChunk.includedMessages}개 분석`
                : pendingMessages.length > 0
                  ? "분석할 대화 확인 필요"
                  : "새롭게 분석할 대화 없음"}
          </button>

          <button
            type="button"
            className={styles.cancelButton}
            onClick={() => prepareAnalysis("full")}
            disabled={
              disabled ||
              isBusy ||
              !isStateReady ||
              Boolean(prepared) ||
              chat.messages.length === 0 ||
              isFullAnalysisTooLong
            }
          >
            <RefreshCw size={16} />
            전체 대화 다시 분석
          </button>

          {isFullAnalysisTooLong && (
            <p className={styles.description}>
              전체 대화가 단일 요청 한도를 초과했습니다. 신규·변경 대화의 분할 분석은 계속 이용할 수
              있습니다.
            </p>
          )}

          <p className={styles.description}>
            기존 기록을 참고해 새로운 기록을 생성하거나 기존 기록의 갱신을 제안합니다.
          </p>
        </>
      )}

      {/* 외부 전송 동의 */}
      {prepared && (
        <div className={styles.consent}>
          <h3>
            <ShieldCheck size={18} />
            AI 분석 안내
          </h3>

          <p>
            분석 방식:{" "}
            {prepared.mode === "full"
              ? "전체 재분석"
              : prepared.remainingMessages > 0
                ? "장기 대화 분할 분석"
                : "증분 분석"}
          </p>

          <p>
            대화 {prepared.chat.messages.length}개, 기존 기록{" "}
            {prepared.context.existingNotes.length}개
            {prepared.context.previousSummary ? " 및 이전 줄거리 요약" : ""}을 Google Gemini로
            전송합니다.
          </p>

          <p>분석 데이터 길이: {prepared.characterCount.toLocaleString()}자</p>

          {prepared.remainingMessages > 0 && (
            <p>이번 분석 이후 남은 대화: {prepared.remainingMessages}개</p>
          )}

          <p>
            API 사용량 및 비용이 발생할 수 있으며 이용 정책에 따라 전송한 콘텐츠가 제품 개선에
            사용될 수 있습니다.
          </p>

          <p>민감한 개인정보가 포함된 내용은 전송하지 않는 것을 권장합니다.</p>

          <a
            href="https://ai.google.dev/gemini-api/terms"
            target="_blank"
            rel="noopener noreferrer"
          >
            Gemini API 이용약관
          </a>

          <button
            type="button"
            className={styles.analyzeButton}
            onClick={handleAnalyze}
            disabled={disabled || isBusy}
          >
            동의하고 분석하기
          </button>

          <button type="button" className={styles.cancelButton} onClick={() => setPrepared(null)}>
            취소
          </button>
        </div>
      )}

      {/* 일반 오류 */}
      {error && !result && (
        <div className={styles.error} role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* 저장 성공 */}
      {success && (
        <div className={styles.success} role="status">
          <CheckCircle2 size={16} />
          <span>{success}</span>
        </div>
      )}

      {/* AI 분석 결과 */}
      {result && (
        <div className={styles.results}>
          <div className={styles.headingRow}>
            <h3>
              <Sparkles size={18} />
              AI 분석 결과
            </h3>

            <button
              type="button"
              className={styles.closeButton}
              onClick={handleCancel}
              disabled={isBusy}
              aria-label="분석 결과 닫기"
            >
              <X size={18} />
            </button>
          </div>

          <p className={styles.description}>
            이번 분석 대상: {analyzedChat?.messages.length ?? 0}개
          </p>

          <p className={styles.description}>
            AI의 분석이 실제 이야기와 다를 수 있습니다. 반영하기 전에 내용을 확인해 주세요.
          </p>

          {result.skippedCount > 0 && (
            <div className={styles.warning} role="alert">
              <AlertCircle size={16} />

              <span>
                근거 검증에 실패한 기록 {result.skippedCount}개가 제외되었습니다. 이번에는 유효한
                기록만 저장하고 분석 이력은 완료 처리하지 않습니다.
              </span>
            </div>
          )}

          {/* 누적 줄거리: 기본 접힘 */}
          <details className={styles.previousSummary}>
            <summary>누적 줄거리 요약</summary>

            <p>{result.summary}</p>
          </details>

          {/* 신규 및 갱신 개수 */}
          <div className={styles.selection}>
            <span>
              신규 {createCount}개 · 갱신 {updateCount}개
            </span>

            {drafts.length > 0 && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  const shouldSelect = selectedCount !== drafts.length;

                  setSelected(drafts.map(() => shouldSelect));
                }}
              >
                {selectedCount === drafts.length ? "전체 해제" : "전체 선택"}
              </button>
            )}
          </div>

          {/* 분리된 분석 결과 카드 */}
          {drafts.map((note, index) => {
            const target = analyzedContext?.existingNotes.find(
              item => item.id === note.targetNoteId,
            );

            return (
              <AnalysisNoteCard
                key={index}
                note={note}
                target={target}
                messages={analyzedChat?.messages ?? []}
                selected={Boolean(selected[index])}
                editing={editingIndex === index}
                canEdit={editingIndex === null}
                disabled={isBusy}
                onToggle={() => toggleNote(index)}
                onStartEdit={() => setEditingIndex(index)}
                onCancelEdit={() => setEditingIndex(null)}
                onApplyEdit={changes => updateDraft(index, changes)}
              />
            );
          })}

          {drafts.length === 0 && (
            <p className={styles.description}>
              새로 생성하거나 갱신할 기록이 없습니다. 분석 이력과 줄거리만 저장할 수 있습니다.
            </p>
          )}

          {/* 하단 고정 저장 영역 */}
          <footer className={styles.reviewFooter}>
            {error && (
              <div className={styles.error} role="alert">
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <p className={styles.reviewCount} aria-live="polite">
              전체 {drafts.length}개 중 <strong>{selectedCount}개</strong> 선택
            </p>

            {editingIndex !== null && (
              <p className={styles.description}>기록 편집을 완료하거나 취소한 뒤 저장해 주세요.</p>
            )}

            <button
              type="button"
              className={styles.analyzeButton}
              onClick={handleSave}
              disabled={disabled || isBusy || hasInvalidDraft || editingIndex !== null}
            >
              {isSaving ? (
                <LoaderCircle size={17} className={styles.spinner} />
              ) : (
                <Save size={17} />
              )}

              {isSaving
                ? "저장하는 중..."
                : selectedCount > 0
                  ? `선택한 기록 ${selectedCount}개 반영`
                  : "검토 완료 및 분석 이력 저장"}
            </button>

            <button
              type="button"
              className={styles.cancelButton}
              onClick={handleCancel}
              disabled={isBusy}
            >
              결과 닫기
            </button>
          </footer>
        </div>
      )}
    </section>
  );
}

export default StoryAnalysis;
