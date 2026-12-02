import type { ImportedChat } from "../types/chat";
import type { AnalyzedNote } from "../types/analysis";

import type { Note } from "../entrypoints/sidepanel/types/note";

function normalizeText(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export interface MergeNotesResult {
  notes: Note[];
  createdCount: number;
  updatedCount: number;
  duplicateCount: number;
}

export function mergeAnalyzedNotes(
  previous: Note[],
  drafts: AnalyzedNote[],
  chat: ImportedChat,
): MergeNotesResult {
  const nextNotes = [...previous];

  const now = Date.now();

  let createdCount = 0;
  let updatedCount = 0;
  let duplicateCount = 0;

  for (const draft of drafts) {
    const title = draft.title.trim();
    const content = draft.content.trim();

    if (!title || !content) {
      throw new Error("기록의 제목과 내용을 입력해 주세요.");
    }

    const sourceIds = new Set(draft.sourceMessageIds);

    const sourceMessages = chat.messages.filter(message => sourceIds.has(message.id));

    if (sourceIds.size === 0 || sourceMessages.length !== sourceIds.size) {
      throw new Error("기록의 근거 대화를 확인할 수 없습니다.");
    }

    const sourceText = sourceMessages
      .map(message => `${message.speaker}: ${message.content}`)
      .join("\n\n");

    // 기존 기록 갱신
    if (draft.action === "update") {
      const index = nextNotes.findIndex(
        note => note.id === draft.targetNoteId && note.chatId === chat.chatId,
      );

      const existing = nextNotes[index];

      if (!existing) {
        throw new Error("갱신할 기존 기록을 찾을 수 없습니다.");
      }

      if (existing.updatedAt !== draft.targetUpdatedAt) {
        throw new Error("분석 이후 기존 기록이 변경되었습니다. 다시 분석해 주세요.");
      }

      // 기존 근거 ID와 신규 근거 ID 통합
      const mergedSourceIds = [
        ...new Set([...(existing.sourceMessageIds ?? []), ...draft.sourceMessageIds]),
      ];

      // 이전 근거와 신규 근거를 모두 보존
      const mergedSourceText = !existing.sourceText
        ? sourceText
        : existing.sourceText === sourceText
          ? existing.sourceText
          : [existing.sourceText, "[추가 분석 근거]", sourceText].join("\n\n");

      nextNotes[index] = {
        ...existing,

        category: draft.category,
        title,
        content,

        source: "ai",
        sourceMessageIds: mergedSourceIds,
        sourceText: mergedSourceText,

        updatedAt: now,
      };

      updatedCount++;
      continue;
    }

    // 완전히 동일한 신규 기록 중복 검사
    const isDuplicate = nextNotes.some(
      note =>
        note.chatId === chat.chatId &&
        note.category === draft.category &&
        normalizeText(note.title) === normalizeText(title) &&
        normalizeText(note.content) === normalizeText(content),
    );

    if (isDuplicate) {
      duplicateCount++;
      continue;
    }

    // 신규 기록 생성
    nextNotes.unshift({
      id: crypto.randomUUID(),
      chatId: chat.chatId,

      category: draft.category,
      title,
      content,

      source: "ai",
      sourceMessageIds: draft.sourceMessageIds,
      sourceText,

      createdAt: now,
      updatedAt: now,
    });

    createdCount++;
  }

  return {
    notes: nextNotes,
    createdCount,
    updatedCount,
    duplicateCount,
  };
}
