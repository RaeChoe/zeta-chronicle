import { ArrowLeft, Pencil, Trash2, Sparkles, BookOpen } from "lucide-react";

import type { Note } from "../types/note";

import cardStyles from "./NoteCard.module.css";
import styles from "./NoteDetail.module.css";

interface NoteDetailProps {
  note: Note;
  storyTitle: string;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  disabled?: boolean;
}

function NoteDetail({
  note,
  storyTitle,
  onBack,
  onEdit,
  onDelete,
  disabled = false,
}: NoteDetailProps) {
  // 기록 삭제 확인
  const handleDelete = () => {
    if (disabled) return;

    const confirmed = window.confirm(
      `“${note.title}” 기록을 삭제할까요? 삭제한 기록은 복구할 수 없습니다.`,
    );

    if (confirmed) {
      onDelete();
    }
  };

  return (
    <section className={styles.container}>
      {/* 상세 화면 헤더 */}
      <header className={styles.header}>
        <button
          type="button"
          className={styles.backButton}
          onClick={onBack}
          aria-label="목록으로 돌아가기"
        >
          <ArrowLeft size={22} />
        </button>

        <h1>기록 상세</h1>
      </header>

      {/* 카테고리 및 생성 방식 */}
      <div className={styles.meta}>
        <span className={cardStyles.category} data-category={note.category}>
          {note.category}
        </span>

        <span>
          {note.source === "ai" ? <Sparkles size={14} /> : <Pencil size={14} />}

          {note.source === "ai" ? "AI 생성" : "직접 작성"}
        </span>
      </div>

      {/* 소속 스토리 도감 */}
      <p className={styles.story}>
        <BookOpen size={15} />

        {storyTitle}
      </p>

      {/* 기록 제목 */}
      <h2 className={styles.title}>{note.title}</h2>

      {/* 작성 및 수정 날짜 */}
      <div className={styles.dates}>
        <span>작성: {new Date(note.createdAt).toLocaleString("ko-KR")}</span>

        {note.updatedAt !== note.createdAt && (
          <span>수정: {new Date(note.updatedAt).toLocaleString("ko-KR")}</span>
        )}
      </div>

      {/* 기록 본문 */}
      <p className={styles.content}>{note.content}</p>

      {/* AI 분석 원본 근거 */}
      {note.sourceText && (
        <details className={styles.sources}>
          <summary>
            원본 근거 대화
            {note.sourceMessageIds?.length ? ` ${note.sourceMessageIds.length}개` : ""}
          </summary>

          <p className={styles.hint}>
            생성 당시의 근거입니다. 이후 수정한 내용과 다를 수 있습니다.
          </p>

          <p className={styles.sourceText}>{note.sourceText}</p>
        </details>
      )}

      {/* 기록 관리 버튼 */}
      <footer className={styles.actions}>
        <button type="button" className={styles.editButton} onClick={onEdit} disabled={disabled}>
          <Pencil size={17} />
          기록 수정
        </button>

        <button
          type="button"
          className={styles.deleteButton}
          onClick={handleDelete}
          disabled={disabled}
        >
          <Trash2 size={17} />
          기록 삭제
        </button>
      </footer>
    </section>
  );
}

export default NoteDetail;
