import { useId, useState } from "react";

import { RefreshCw, Plus, Pencil, Check, X } from "lucide-react";

import {
  ANALYSIS_CATEGORIES,
  type AnalyzedNote,
  type AnalysisReferenceNote,
} from "../../../types/analysis";

import type { ChatMessage } from "../../../types/chat";

import styles from "./AnalysisNoteCard.module.css";

type EditableNote = Pick<AnalyzedNote, "category" | "title" | "content">;

interface AnalysisNoteCardProps {
  note: AnalyzedNote;
  target: AnalysisReferenceNote | undefined;
  messages: ChatMessage[];

  selected: boolean;
  editing: boolean;
  canEdit: boolean;
  disabled: boolean;

  onToggle: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onApplyEdit: (changes: EditableNote) => void;
}

function AnalysisNoteCard({
  note,
  target,
  messages,
  selected,
  editing,
  canEdit,
  disabled,
  onToggle,
  onStartEdit,
  onCancelEdit,
  onApplyEdit,
}: AnalysisNoteCardProps) {
  const fieldId = useId();

  // 편집 중인 임시 데이터
  const [form, setForm] = useState<EditableNote>({
    category: note.category,
    title: note.title,
    content: note.content,
  });

  const isValid = Boolean(form.title.trim()) && Boolean(form.content.trim());

  const sourceMessages = messages.filter(message => note.sourceMessageIds.includes(message.id));

  // 기존 기록을 복사한 후 편집 시작
  const handleStartEdit = () => {
    if (disabled || !canEdit) return;

    setForm({
      category: note.category,
      title: note.title,
      content: note.content,
    });

    onStartEdit();
  };

  // 편집한 내용을 부모 컴포넌트에 전달
  const handleApplyEdit = () => {
    if (!isValid || disabled) return;

    onApplyEdit({
      category: form.category,
      title: form.title.trim(),
      content: form.content.trim(),
    });
  };

  return (
    <article className={styles.card} data-selected={selected}>
      {/* 신규·갱신 구분 및 선택 */}
      <div className={styles.header}>
        <span className={styles.actionLabel} data-action={note.action}>
          {note.action === "update" ? <RefreshCw size={13} /> : <Plus size={13} />}

          {note.action === "update" ? "기존 기록 갱신" : "신규 기록"}
        </span>

        <input
          type="checkbox"
          className={styles.checkbox}
          checked={selected}
          onChange={onToggle}
          disabled={disabled}
          aria-label={`${note.title} 기록 선택`}
        />
      </div>

      {editing ? (
        /* 편집 모드 */
        <div className={styles.editor}>
          <label htmlFor={`${fieldId}-category`}>카테고리</label>

          <select
            id={`${fieldId}-category`}
            value={form.category}
            disabled={disabled}
            onChange={event =>
              setForm(previous => ({
                ...previous,

                category: event.target.value as AnalyzedNote["category"],
              }))
            }
          >
            {ANALYSIS_CATEGORIES.map(category => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>

          <label htmlFor={`${fieldId}-title`}>제목</label>

          <input
            id={`${fieldId}-title`}
            value={form.title}
            disabled={disabled}
            onChange={event =>
              setForm(previous => ({
                ...previous,
                title: event.target.value,
              }))
            }
          />

          <label htmlFor={`${fieldId}-content`}>기록 내용</label>

          <textarea
            id={`${fieldId}-content`}
            rows={6}
            value={form.content}
            disabled={disabled}
            onChange={event =>
              setForm(previous => ({
                ...previous,
                content: event.target.value,
              }))
            }
          />

          <div className={styles.editActions}>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={onCancelEdit}
              disabled={disabled}
            >
              <X size={15} />
              취소
            </button>

            <button
              type="button"
              className={styles.applyButton}
              onClick={handleApplyEdit}
              disabled={disabled || !isValid}
            >
              <Check size={15} />
              수정 완료
            </button>
          </div>
        </div>
      ) : (
        /* 읽기 전용 모드 */
        <>
          <div className={styles.body}>
            <span className={styles.category} data-category={note.category}>
              {note.category}
            </span>

            <h4 className={styles.title}>{note.title}</h4>

            <p className={styles.content}>{note.content}</p>
          </div>

          <div className={styles.tools}>
            <button
              type="button"
              className={styles.editButton}
              onClick={handleStartEdit}
              disabled={disabled || !canEdit}
            >
              <Pencil size={14} />
              수정
            </button>
          </div>
        </>
      )}

      {/* 변경 전 기록 비교 */}
      {note.action === "update" && target && (
        <details className={styles.previous}>
          <summary>변경 전 기록 확인</summary>

          <strong>{target.title}</strong>

          <p>{target.content}</p>
        </details>
      )}

      {/* 원본 근거 대화 */}
      <details className={styles.sources}>
        <summary>근거 메시지 {note.sourceMessageIds.length}개</summary>

        {sourceMessages.map(message => (
          <div key={message.id} className={styles.source}>
            <strong>{message.speaker}</strong>

            <p>{message.content}</p>
          </div>
        ))}
      </details>
    </article>
  );
}

export default AnalysisNoteCard;
