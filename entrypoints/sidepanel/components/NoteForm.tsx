import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, Save } from "lucide-react";

import { NOTE_CATEGORIES } from "../types/note";
import type { NoteCategory, NoteFormData } from "../types/note";

import styles from "./NoteForm.module.css";

interface NoteFormProps {
  onSave: (data: NoteFormData) => void;
  onCancel: () => void;
}

function NoteForm({ onSave, onCancel }: NoteFormProps) {
  const [category, setCategory] = useState<NoteCategory>("사건");

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const isValid = title.trim().length > 0 && content.trim().length > 0;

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
          onClick={onCancel}
          aria-label="목록으로 돌아가기"
        >
          <ArrowLeft size={22} />
        </button>

        <h1>새 기록 작성</h1>
      </header>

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
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.field}>
        <label htmlFor="note-title">제목 *</label>

        <input
          id="note-title"
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="기록의 제목을 입력하세요"
          maxLength={80}
          required
        />

        <span className={styles.charCount}>{title.length}/80</span>
      </div>

      <div className={styles.field}>
        <label htmlFor="note-content">기록 내용 *</label>

        <textarea
          id="note-content"
          value={content}
          onChange={e => setContent(e.target.value)}
          placeholder="기억하고 싶은 이야기를 기록해 보세요."
          maxLength={5000}
          rows={8}
          required
        />

        <span className={styles.charCount}>{content.length}/5000</span>
      </div>

      <footer className={styles.actions}>
        <button type="button" className={styles.cancelButton} onClick={onCancel}>
          취소
        </button>

        <button type="submit" className={styles.saveButton} disabled={!isValid}>
          <Save size={18} />
          기록 저장
        </button>
      </footer>
    </form>
  );
}

export default NoteForm;
