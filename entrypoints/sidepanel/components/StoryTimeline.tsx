import { useMemo } from "react";

import { Clock, BookOpen, HelpCircle } from "lucide-react";

import NoteCard from "./NoteCard";

import type { ImportedChat } from "../../../types/chat";

import type { Note } from "../types/note";

import styles from "../Workspace.module.css";

interface StoryTimelineProps {
  notes: Note[];
  chat: ImportedChat | undefined;
  hasNotes: boolean;
  onOpenNote: (id: string) => void;
}

interface TimelineEntry {
  note: Note;

  // 최초 근거 메시지 위치
  position: number;
}

function StoryTimeline({ notes, chat, hasNotes, onOpenNote }: StoryTimelineProps) {
  // 근거 메시지 위치를 기준으로
  // 사건 기록 분류 및 정렬
  const { ordered, unordered } = useMemo(() => {
    const messagePositions = new Map<string, number>();

    chat?.messages.forEach((message, index) => {
      messagePositions.set(message.id, index);
    });

    const ordered: TimelineEntry[] = [];
    const unordered: Note[] = [];

    for (const note of notes) {
      // 해당 채팅방의 기록인지 확인
      if (!chat || note.chatId !== chat.chatId) {
        unordered.push(note);
        continue;
      }

      // 근거 메시지가 여러 개라면
      // 가장 먼저 등장한 위치 사용
      let firstPosition = Infinity;

      for (const id of note.sourceMessageIds ?? []) {
        const position = messagePositions.get(id);

        if (position !== undefined) {
          firstPosition = Math.min(firstPosition, position);
        }
      }

      if (!Number.isFinite(firstPosition)) {
        unordered.push(note);
        continue;
      }

      ordered.push({
        note,
        position: firstPosition,
      });
    }

    // 대화 등장 순서대로 정렬
    ordered.sort((a, b) => a.position - b.position || a.note.createdAt - b.note.createdAt);

    // 순서를 모르는 기록은 작성 순서로 정렬
    unordered.sort((a, b) => a.createdAt - b.createdAt);

    return {
      ordered,
      unordered,
    };
  }, [notes, chat]);

  if (notes.length === 0) {
    return (
      <section className={styles.timelineEmpty}>
        <BookOpen size={40} />

        <h3>{hasNotes ? "조건에 맞는 사건이 없어요" : "아직 기록된 사건이 없어요"}</h3>

        <p>
          {hasNotes
            ? "다른 검색어로 찾아보세요."
            : "AI 분석이나 직접 작성을 통해 사건을 기록해 보세요."}
        </p>
      </section>
    );
  }

  return (
    <section className={styles.timeline}>
      <div className={styles.libraryHeading}>
        <Clock size={18} />
        <h2>스토리 타임라인</h2>
      </div>

      <p className={styles.libraryDescription}>
        수집된 원본 대화에서 근거 메시지가 등장한 순서대로 사건을 표시합니다.
      </p>

      {/* 순서를 확인할 수 있는 사건 */}
      {ordered.length > 0 && (
        <ol className={styles.timelineList}>
          {ordered.map(({ note, position }) => (
            <li key={note.id} className={styles.timelineItem}>
              <span className={styles.timelineDot} aria-hidden="true" />

              <div className={styles.timelineContent}>
                <span className={styles.timelinePosition}>수집 대화 {position + 1}번째</span>

                <NoteCard note={note} onOpen={() => onOpenNote(note.id)} />
              </div>
            </li>
          ))}
        </ol>
      )}

      {/* 순서를 확인할 수 없는 사건 */}
      {unordered.length > 0 && (
        <section className={styles.unordered}>
          <div className={styles.libraryHeading}>
            <HelpCircle size={17} />
            <h3>순서 미확인 사건</h3>
          </div>

          <p className={styles.libraryDescription}>
            직접 작성했거나 원본 대화에서 근거 위치를 확인할 수 없는 기록입니다.
          </p>

          <div className={styles.libraryList}>
            {unordered.map(note => (
              <NoteCard key={note.id} note={note} onOpen={() => onOpenNote(note.id)} />
            ))}
          </div>
        </section>
      )}
    </section>
  );
}

export default StoryTimeline;
