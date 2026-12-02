import { useEffect, useState } from "react";

import {
  Sparkles,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  Save,
  X,
  ShieldCheck,
  RefreshCw,
  Plus,
} from "lucide-react";

import type { ImportedChat, ChatMessage } from "../../../types/chat";

import type { AnalysisStats, ChatAnalysisHistory } from "../../../types/analysisHistory";

import {
  ANALYSIS_CATEGORIES,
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
}

function StoryAnalysis({ chat, existingNotes, disabled = false, onCommit }: StoryAnalysisProps) {
  const [history, setHistory] = useState<ChatAnalysisHistory | null>(null);

  const [stats, setStats] = useState<AnalysisStats | null>(null);

  const [pendingMessages, setPendingMessages] = useState<ChatMessage[]>([]);

  const [isChecking, setIsChecking] = useState(true);

  const [checkFailed, setCheckFailed] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [isSaving, setIsSaving] = useState(false);

  const [prepared, setPrepared] = useState<PreparedAnalysis | null>(null);

  const [analyzedChat, setAnalyzedChat] = useState<ImportedChat | null>(null);

  const [result, setResult] = useState<StoryAnalysisResult | null>(null);

  const [drafts, setDrafts] = useState<AnalyzedNote[]>([]);

  const [selected, setSelected] = useState<boolean[]>([]);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [revision, setRevision] = useState(0);

  const isBusy = isAnalyzing || isSaving;

  const selectedCount = selected.filter(Boolean).length;

  const hasInvalidDraft = drafts.some(
    (note, index) => selected[index] && (!note.title.trim() || !note.content.trim()),
  );

  const createCount = drafts.filter(note => note.action === "create").length;

  const updateCount = drafts.filter(note => note.action === "update").length;

  // 분석 완료 현황 및 신규 메시지 확인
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
      } catch {
        if (!cancelled) {
          setCheckFailed(true);
          setStats(null);
          setPendingMessages([]);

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

  // 분석할 데이터 확정 및 외부 전송 안내
  const prepareAnalysis = (mode: AnalysisMode) => {
    if (disabled || isBusy || isChecking || checkFailed || prepared || result) {
      return;
    }

    setError("");
    setSuccess("");

    const messages = mode === "full" ? chat.messages : pendingMessages;

    if (messages.length === 0) {
      setError("분석할 새로운 대화가 없습니다.");
      return;
    }

    // 요청 시점의 대화 데이터 고정
    const snapshot: ImportedChat = {
      ...chat,
      messages: [...messages],
    };

    // 분석 대상 채팅방의 기존 기록만 전달
    const context: AnalysisContext = {
      previousSummary: mode === "full" ? "" : (history?.summary ?? ""),

      existingNotes: existingNotes
        .filter(note => note.chatId === chat.chatId)
        .map(note => ({
          id: note.id,
          category: note.category,
          title: note.title,
          content: note.content,
          updatedAt: note.updatedAt,
        })),
    };

    const prompt = createStoryPrompt(snapshot, context);

    if (prompt.length > MAX_ANALYSIS_CHARACTERS) {
      setError("대화와 기존 기록이 한 번에 분석할 수 있는 길이를 초과했습니다.");
      return;
    }

    setPrepared({
      chat: snapshot,
      context,
      mode,
    });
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
    setResult(null);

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
    } catch {
      setError("스토리 분석 중 오류가 발생했습니다.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // 선택 여부 변경
  const toggleNote = (index: number) => {
    setSelected(previous => previous.map((value, i) => (i === index ? !value : value)));
  };

  // 기록 후보 수정
  const updateDraft = (index: number, changes: Partial<AnalyzedNote>) => {
    setDrafts(previous =>
      previous.map((note, i) => (i === index ? { ...note, ...changes } : note)),
    );
  };

  // 분석 결과 및 이력 확정
  const handleSave = async () => {
    if (disabled || isBusy || !result || !analyzedChat || hasInvalidDraft) {
      return;
    }

    if (selectedCount < drafts.length) {
      const confirmed = window.confirm(
        "선택하지 않은 기록은 저장하지 않습니다. 검토를 완료하면 이번 대화는 분석 완료로 처리될 수 있습니다. 계속할까요?",
      );

      if (!confirmed) return;
    }

    setIsSaving(true);
    setError("");
    setSuccess("");

    try {
      const selectedDrafts = drafts.filter((_, index) => selected[index]);

      const message = await onCommit(
        selectedDrafts,
        analyzedChat,
        result.summary,
        result.skippedCount,
      );

      setSuccess(message);

      setResult(null);
      setDrafts([]);
      setSelected([]);
      setAnalyzedChat(null);

      // 분석 이력 다시 조회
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

    setResult(null);
    setDrafts([]);
    setSelected([]);
    setAnalyzedChat(null);
    setError("");
  };

  const progress = stats && stats.total > 0 ? Math.round((stats.analyzed / stats.total) * 100) : 0;

  return (
    <section className={styles.container}>
      <h3 className={styles.analysisHeading}>
        <Sparkles size={18} />
        AI 스토리 분석
      </h3>

      {/* 분석 상태 */}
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

      {/* 이전 누적 줄거리 */}
      {history?.summary && (
        <details className={styles.previousSummary}>
          <summary>이전까지의 줄거리</summary>

          <p>{history.summary}</p>
        </details>
      )}

      {/* 증분 분석 */}
      <button
        type="button"
        className={styles.analyzeButton}
        onClick={() => prepareAnalysis("incremental")}
        disabled={
          disabled ||
          isBusy ||
          isChecking ||
          checkFailed ||
          Boolean(prepared) ||
          Boolean(result) ||
          pendingMessages.length === 0
        }
      >
        {isAnalyzing ? (
          <LoaderCircle size={18} className={styles.spinner} />
        ) : (
          <Sparkles size={18} />
        )}

        {isAnalyzing
          ? "이야기를 분석하는 중..."
          : pendingMessages.length > 0
            ? `신규·변경 대화 ${pendingMessages.length}개 분석`
            : "새롭게 분석할 대화 없음"}
      </button>

      {/* 전체 재분석 */}
      <button
        type="button"
        className={styles.cancelButton}
        onClick={() => prepareAnalysis("full")}
        disabled={
          disabled ||
          isBusy ||
          isChecking ||
          checkFailed ||
          Boolean(prepared) ||
          Boolean(result) ||
          chat.messages.length === 0
        }
      >
        <RefreshCw size={16} />
        전체 대화 다시 분석
      </button>

      <p className={styles.description}>
        기존 기록을 참고해 새로운 기록을 생성하거나 기존 기록의 갱신을 제안합니다.
      </p>

      {/* 외부 전송 동의 */}
      {prepared && (
        <div className={styles.consent}>
          <h3>
            <ShieldCheck size={18} />
            AI 분석 안내
          </h3>

          <p>분석 방식: {prepared.mode === "full" ? "전체 재분석" : "증분 분석"}</p>

          <p>
            대화 {prepared.chat.messages.length}개, 기존 기록{" "}
            {prepared.context.existingNotes.length}개
            {prepared.context.previousSummary ? " 및 이전 줄거리 요약" : ""}을 Google Gemini로
            전송합니다.
          </p>

          <p>
            API 사용량 및 비용이 발생할 수 있으며, 이용 정책에 따라 전송한 콘텐츠가 제품 개선에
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

      {error && (
        <div className={styles.error} role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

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
            AI의 분석이 실제 이야기와 다를 수 있습니다. 반영하기 전에 내용을 확인해 주세요.
          </p>

          {result.skippedCount > 0 && (
            <div className={styles.warning}>
              <AlertCircle size={16} />

              <span>
                근거 검증에 실패한 기록 {result.skippedCount}개가 제외되었습니다. 이번에는 유효한
                기록만 저장하고, 분석 이력은 완료 처리하지 않습니다.
              </span>
            </div>
          )}

          <details className={styles.previousSummary} open>
            <summary>누적 줄거리 요약</summary>
            <p>{result.summary}</p>
          </details>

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

          {drafts.map((note, index) => {
            const target = existingNotes.find(item => item.id === note.targetNoteId);

            return (
              <article key={index} className={styles.note} data-selected={Boolean(selected[index])}>
                <div className={styles.actionLabel} data-action={note.action}>
                  {note.action === "update" ? <RefreshCw size={14} /> : <Plus size={14} />}

                  {note.action === "update" ? "기존 기록 갱신" : "신규 기록"}
                </div>

                <div className={styles.noteTop}>
                  <select
                    aria-label={`기록 ${index + 1} 카테고리`}
                    value={note.category}
                    disabled={isBusy}
                    onChange={event =>
                      updateDraft(index, {
                        category: event.target.value as AnalyzedNote["category"],
                      })
                    }
                  >
                    {ANALYSIS_CATEGORIES.map(category => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>

                  <input
                    type="checkbox"
                    checked={Boolean(selected[index])}
                    disabled={isBusy}
                    onChange={() => toggleNote(index)}
                    aria-label={`기록 ${index + 1} 선택`}
                  />
                </div>

                {/* 기존 기록 비교 */}
                {note.action === "update" && target && (
                  <details className={styles.beforeNote}>
                    <summary>변경 전 기록 확인</summary>

                    <strong>{target.title}</strong>
                    <p>{target.content}</p>
                  </details>
                )}

                <label className={styles.description}>
                  {note.action === "update" ? "갱신할 제목" : "기록 제목"}
                </label>

                <input
                  className={styles.titleInput}
                  value={note.title}
                  disabled={isBusy}
                  aria-label={`기록 ${index + 1} 제목`}
                  onChange={event =>
                    updateDraft(index, {
                      title: event.target.value,
                    })
                  }
                />

                <label className={styles.description}>
                  {note.action === "update" ? "갱신 후 전체 내용" : "기록 내용"}
                </label>

                <textarea
                  className={styles.contentInput}
                  value={note.content}
                  rows={4}
                  disabled={isBusy}
                  aria-label={`기록 ${index + 1} 내용`}
                  onChange={event =>
                    updateDraft(index, {
                      content: event.target.value,
                    })
                  }
                />

                {/* 신규 분석 근거 */}
                <details className={styles.sources}>
                  <summary>근거 메시지 {note.sourceMessageIds.length}개</summary>

                  {analyzedChat?.messages
                    .filter(message => note.sourceMessageIds.includes(message.id))
                    .map(message => (
                      <div key={message.id} className={styles.source}>
                        <strong>{message.speaker}</strong>

                        <p>{message.content}</p>
                      </div>
                    ))}
                </details>
              </article>
            );
          })}

          {drafts.length === 0 && (
            <p className={styles.description}>
              새로 생성하거나 갱신할 기록이 없습니다. 분석 이력과 줄거리만 저장할 수 있습니다.
            </p>
          )}

          <button
            type="button"
            className={styles.analyzeButton}
            onClick={handleSave}
            disabled={disabled || isBusy || hasInvalidDraft}
          >
            {isSaving ? <LoaderCircle size={17} className={styles.spinner} /> : <Save size={17} />}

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
        </div>
      )}
    </section>
  );
}

export default StoryAnalysis;
