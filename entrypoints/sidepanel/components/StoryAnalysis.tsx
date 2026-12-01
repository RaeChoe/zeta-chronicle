import { useState } from "react";

import {
  Sparkles,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  Save,
  X,
  ShieldCheck,
} from "lucide-react";

import type { ImportedChat } from "../../../types/chat";

import {
  ANALYSIS_CATEGORIES,
  MAX_ANALYSIS_CHARACTERS,
  type AnalyzedNote,
  type StoryAnalysisResult,
} from "../../../types/analysis";

import type { Note } from "../types/note";

import { requestStoryAnalysis } from "../../../utils/aiService";

import { createStoryPrompt } from "../../../utils/storyAnalysis";

import styles from "./StoryAnalysis.module.css";

interface StoryAnalysisProps {
  chat: ImportedChat;
  disabled?: boolean;
  onSaveNotes: (notes: Note[]) => void;
}

function StoryAnalysis({ chat, disabled = false, onSaveNotes }: StoryAnalysisProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [showConsent, setShowConsent] = useState(false);

  const [result, setResult] = useState<StoryAnalysisResult | null>(null);

  const [drafts, setDrafts] = useState<AnalyzedNote[]>([]);

  const [selected, setSelected] = useState<boolean[]>([]);

  // 분석 요청 당시의 대화 데이터
  const [analyzedChat, setAnalyzedChat] = useState<ImportedChat | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const selectedCount = selected.filter(Boolean).length;

  const isTooLong = createStoryPrompt(chat).length > MAX_ANALYSIS_CHARACTERS;

  const hasInvalidDraft = drafts.some(
    (note, index) => selected[index] && (!note.title.trim() || !note.content.trim()),
  );

  // AI 분석 시작
  const handleAnalyze = async () => {
    if (disabled || isAnalyzing || isTooLong || !showConsent) {
      return;
    }

    const snapshot = chat;

    setShowConsent(false);
    setIsAnalyzing(true);

    setError("");
    setSuccess("");
    setResult(null);
    setDrafts([]);
    setSelected([]);
    setAnalyzedChat(null);

    try {
      const response = await requestStoryAnalysis(snapshot);

      if (!response.success) {
        setError(response.error);
        return;
      }

      setResult(response.data);
      setDrafts(response.data.notes);
      setAnalyzedChat(snapshot);

      setSelected(response.data.notes.map(() => true));
    } catch {
      setError("스토리 분석 중 오류가 발생했습니다.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // 저장할 기록 선택 및 해제
  const toggleNote = (index: number) => {
    setSelected(previous => previous.map((value, i) => (i === index ? !value : value)));
  };

  // AI 기록 내용 수정
  const updateDraft = (index: number, changes: Partial<AnalyzedNote>) => {
    setDrafts(previous =>
      previous.map((note, i) => (i === index ? { ...note, ...changes } : note)),
    );
  };

  // 분석 결과 선택 저장
  const handleSave = () => {
    if (disabled || !analyzedChat || selectedCount === 0 || hasInvalidDraft) {
      return;
    }

    const now = Date.now();

    const notes: Note[] = drafts
      .filter((_, index) => selected[index])

      .map(draft => {
        const sourceIds = new Set(draft.sourceMessageIds);

        // 근거가 된 원본 대화 추출
        const sourceText = analyzedChat.messages
          .filter(message => sourceIds.has(message.id))
          .map(message => `${message.speaker}: ${message.content}`)
          .join("\n\n");

        return {
          id: crypto.randomUUID(),

          chatId: analyzedChat.chatId,

          category: draft.category,
          title: draft.title.trim(),
          content: draft.content.trim(),

          source: "ai",
          sourceMessageIds: draft.sourceMessageIds,

          sourceText,

          createdAt: now,
          updatedAt: now,
        };
      });

    onSaveNotes(notes);

    setSuccess(`기록 ${notes.length}개를 목록에 추가했습니다.`);

    setResult(null);
    setDrafts([]);
    setSelected([]);
    setAnalyzedChat(null);
  };

  // 분석 결과 닫기
  const handleCancel = () => {
    setResult(null);
    setDrafts([]);
    setSelected([]);
    setAnalyzedChat(null);
  };

  return (
    <section className={styles.container}>
      <button
        type="button"
        className={styles.analyzeButton}
        onClick={() => {
          setError("");
          setSuccess("");
          setShowConsent(true);
        }}
        disabled={
          disabled ||
          isAnalyzing ||
          isTooLong ||
          showConsent ||
          result !== null ||
          chat.messages.length === 0
        }
      >
        {isAnalyzing ? (
          <LoaderCircle size={18} className={styles.spinner} />
        ) : (
          <Sparkles size={18} />
        )}

        {isAnalyzing ? "이야기를 분석하는 중..." : "AI 스토리 분석"}
      </button>

      <p className={styles.description}>
        수집한 대화를 분석하여 사건, 인물, 세계관 기록을 자동으로 생성합니다.
      </p>

      {isTooLong && (
        <p className={styles.error} role="alert">
          수집한 대화가 한 번에 분석할 수 있는 길이를 초과했습니다.
        </p>
      )}

      {/* 외부 AI 전송 안내 */}
      {showConsent && (
        <div className={styles.consent}>
          <h3>
            <ShieldCheck size={18} />
            AI 분석 안내
          </h3>

          <p>수집한 대화 {chat.messages.length}개를 Google Gemini로 전송합니다.</p>

          <p>
            API 사용량 및 비용이 발생할 수 있으며, 이용 정책에 따라 전송된 콘텐츠가 제품 개선에
            사용될 수 있습니다.
          </p>

          <p>민감한 개인정보가 포함된 대화는 전송하지 않는 것을 권장합니다.</p>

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
            disabled={disabled || isTooLong}
          >
            동의하고 분석하기
          </button>

          <button
            type="button"
            className={styles.cancelButton}
            onClick={() => setShowConsent(false)}
          >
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
              aria-label="분석 결과 닫기"
            >
              <X size={18} />
            </button>
          </div>

          <p className={styles.description}>
            AI가 생성한 내용은 실제 이야기와 다를 수 있습니다. 저장하기 전에 확인하고 수정해 주세요.
          </p>

          <div className={styles.summary}>
            <h4>전체 줄거리 요약</h4>
            <p>{result.summary}</p>
          </div>

          {drafts.length > 0 ? (
            <>
              <div className={styles.selection}>
                <span>{drafts.length}개 기록 생성</span>

                <button
                  type="button"
                  onClick={() => {
                    const shouldSelect = selectedCount !== drafts.length;

                    setSelected(drafts.map(() => shouldSelect));
                  }}
                >
                  {selectedCount === drafts.length ? "전체 해제" : "전체 선택"}
                </button>
              </div>

              {drafts.map((note, index) => (
                <article key={index} className={styles.note} data-selected={selected[index]}>
                  <div className={styles.noteTop}>
                    <select
                      aria-label={`기록 ${index + 1} 카테고리`}
                      value={note.category}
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
                      checked={selected[index]}
                      onChange={() => toggleNote(index)}
                      aria-label={`기록 ${index + 1} 저장 선택`}
                    />
                  </div>

                  <input
                    className={styles.titleInput}
                    aria-label={`기록 ${index + 1} 제목`}
                    value={note.title}
                    onChange={event =>
                      updateDraft(index, {
                        title: event.target.value,
                      })
                    }
                  />

                  <textarea
                    className={styles.contentInput}
                    aria-label={`기록 ${index + 1} 내용`}
                    value={note.content}
                    rows={4}
                    onChange={event =>
                      updateDraft(index, {
                        content: event.target.value,
                      })
                    }
                  />

                  {/* 근거 대화 미리보기 */}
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
              ))}

              <button
                type="button"
                className={styles.analyzeButton}
                onClick={handleSave}
                disabled={disabled || selectedCount === 0 || hasInvalidDraft}
              >
                <Save size={17} />
                선택한 기록 {selectedCount}개 저장
              </button>
            </>
          ) : (
            <p className={styles.description}>
              이번 대화에서는 별도로 저장할 중요한 기록을 찾지 못했습니다.
            </p>
          )}

          <button type="button" className={styles.cancelButton} onClick={handleCancel}>
            결과 닫기
          </button>
        </div>
      )}
    </section>
  );
}

export default StoryAnalysis;
