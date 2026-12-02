import { useState } from "react";
import type { FormEvent } from "react";

import { ArrowLeft, Save } from "lucide-react";

import { NOTE_CATEGORIES } from "../types/note";

import type { Note, NoteCategory, NoteFormData } from "../types/note";

import styles from "./NoteForm.module.css";

interface NoteFormProps {
  onSave: (data: NoteFormData) => void;
  onCancel: () => void;
  initialNote?: Note;
  disabled?: boolean;
}

function NoteForm({ onSave, onCancel, initialNote, disabled = false }: NoteFormProps) {
  // 초기 기록이 있으면 기존 값을 사용
  const [category, setCategory] = useState<NoteCategory>(initialNote?.category ?? "사건");

  const [title, setTitle] = useState(initialNote?.title ?? "");

  const [content, setContent] = useState(initialNote?.content ?? "");

  // 긴 AI 생성 기록도 수정할 수 있도록 처리
  const titleLimit = Math.max(80, initialNote?.title.length ?? 0);

  const contentLimit = Math.max(5000, initialNote?.content.length ?? 0);

  // 변경 사항 확인
  const isDirty = initialNote
    ? category !== initialNote.category ||
      title !== initialNote.title ||
      content !== initialNote.content
    : Boolean(title || content || category !== "사건");

  // 유효성 검사
  const isValid =
    title.trim().length > 0 &&
    content.trim().length > 0 &&
    title.length <= titleLimit &&
    content.length <= contentLimit &&
    !disabled;

  // 작성 또는 수정 취소
  const handleCancel = () => {
    if (isDirty) {
      const confirmed = window.confirm("저장하지 않은 변경 사항을 취소할까요?");

      if (!confirmed) return;
    }

    onCancel();
  };

  // 기록 저장
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!isValid) return;

    onSave({
      category,
      title: title.trim(),
      content: content.trim(),
    });
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <header className={styles.header}>
        <button
          type="button"
          className={styles.backButton}
          onClick={handleCancel}
          aria-label="이전 화면으로 돌아가기"
        >
          <ArrowLeft size={22} />
        </button>

        <h1>{initialNote ? "기록 수정" : "새 기록 작성"}</h1>
      </header>

      {/* 카테고리 */}
      <div className={styles.field}>
        <span id="category-label">카테고리</span>

        <div className={styles.categories} role="group" aria-labelledby="category-label">
          {NOTE_CATEGORIES.map(item => (
            <button
              key={item}
              type="button"
              className={`${styles.category} ${category === item ? styles.active : ""}`}
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
              disabled={disabled}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {/* 제목 */}
      <div className={styles.field}>
        <label htmlFor="note-title">제목 *</label>

        <input
          id="note-title"
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="기록의 제목을 입력하세요"
          maxLength={titleLimit}
          disabled={disabled}
          required
        />

        <span className={styles.charCount}>
          {title.length}/{titleLimit}
        </span>
      </div>

      {/* 기록 내용 */}
      <div className={styles.field}>
        <label htmlFor="note-content">기록 내용 *</label>

        <textarea
          id="note-content"
          value={content}
          onChange={e => setContent(e.target.value)}
          placeholder="기억하고 싶은 이야기를 기록해 보세요."
          maxLength={contentLimit}
          rows={8}
          disabled={disabled}
          required
        />

        <span className={styles.charCount}>
          {content.length}/{contentLimit}
        </span>
      </div>

      {/* 하단 버튼 */}
      <footer className={styles.actions}>
        <button type="button" className={styles.cancelButton} onClick={handleCancel}>
          취소
        </button>

        <button type="submit" className={styles.saveButton} disabled={!isValid}>
          <Save size={18} />

          {initialNote ? "변경 사항 저장" : "기록 저장"}
        </button>
      </footer>
    </form>
  );
}

export default NoteForm;
