export const NOTE_CATEGORIES = ["사건", "인물", "세계관"] as const;

export type NoteCategory = (typeof NOTE_CATEGORIES)[number];

export type FilterCategory = "전체" | NoteCategory;

export interface Note {
  id: string;
  chatId: string;
  category: NoteCategory;
  title: string;
  content: string;
  sourceText: string;
  createdAt: number;
  updatedAt: number;

  // AI 생성 기록 관련 정보
  source?: "manual" | "ai";
  sourceMessageIds?: string[];
}

export interface NoteFormData {
  category: NoteCategory;
  title: string;
  content: string;
}
