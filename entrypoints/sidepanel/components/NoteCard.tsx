import { ChevronRight, Sparkles, Pencil } from "lucide-react";

import type { Note } from "../types/note";

import styles from "./NoteCard.module.css";

interface NoteCardProps {
  note: Note;
  onOpen: () => void;
}

function NoteCard({ note, onOpen }: NoteCardProps) {
  const formattedDate = new Date(note.createdAt).toLocaleDateString("ko-KR");

  return (
    <button type="button" className={styles.card} onClick={onOpen}>
      <span className={styles.header}>
        <span className={styles.category} data-category={note.category}>
          {note.category}
        </span>

        <time className={styles.date} dateTime={new Date(note.createdAt).toISOString()}>
          {formattedDate}
        </time>
      </span>

      <span className={styles.title}>{note.title}</span>

      <span className={styles.content}>{note.content}</span>

      <span className={styles.cardFooter}>
        <span className={styles.sourceLabel}>
          {note.source === "ai" ? <Sparkles size={13} /> : <Pencil size={13} />}

          {note.source === "ai" ? "AI 생성" : "직접 작성"}
        </span>

        <span className={styles.detailLink}>
          상세보기
          <ChevronRight size={15} />
        </span>
      </span>
    </button>
  );
}

export default NoteCard;
