import { BookOpen } from "lucide-react";

import NoteCard from "./NoteCard";

import type { Note } from "../types/note";

import styles from "../App.module.css";

interface NoteListProps {
  notes: Note[];
  hasNotes: boolean;
  onOpenNote: (id: string) => void;
}

function NoteList({ notes, hasNotes, onOpenNote }: NoteListProps) {
  if (notes.length === 0) {
    return (
      <main className={styles.content}>
        <div className={styles.empty}>
          <BookOpen size={44} />

          <h2>{hasNotes ? "조건에 맞는 기록이 없어요" : "아직 기록된 이야기가 없어요"}</h2>

          <p>
            {hasNotes ? (
              "검색어나 카테고리를 변경해 보세요."
            ) : (
              <>
                소중한 장면과 등장인물을 기록하고
                <br />
                나만의 이야기를 만들어 보세요.
              </>
            )}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.noteList}>
      {notes.map(note => (
        <NoteCard key={note.id} note={note} onOpen={() => onOpenNote(note.id)} />
      ))}
    </main>
  );
}

export default NoteList;
