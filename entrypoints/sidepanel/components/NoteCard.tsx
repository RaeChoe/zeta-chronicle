import type { Note } from "../types/note";
import styles from "./NoteCard.module.css";

interface NoteCardProps {
  note: Note;
}

function NoteCard({ note }: NoteCardProps) {
  const formattedDate = new Date(note.createdAt).toLocaleDateString("ko-KR");

  return (
    <article className={styles.card}>
      <div className={styles.header}>
        <span className={styles.category} data-category={note.category}>
          {note.category}
        </span>

        <time className={styles.date} dateTime={new Date(note.createdAt).toISOString()}>
          {formattedDate}
        </time>
      </div>

      <h2 className={styles.title}>{note.title}</h2>

      <p className={styles.content}>{note.content}</p>
    </article>
  );
}

export default NoteCard;
