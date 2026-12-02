import type { ImportedChat } from "./chat";

export const ANALYSIS_CATEGORIES = ["사건", "인물", "세계관"] as const;

export type AnalysisCategory = (typeof ANALYSIS_CATEGORIES)[number];

export type AnalysisMode = "incremental" | "full";

// AI에게 참고용으로 전달할 기존 기록
export interface AnalysisReferenceNote {
  id: string;
  category: AnalysisCategory;
  title: string;
  content: string;
  updatedAt: number;
}

// AI 분석 결과의 기록 후보
export interface AnalyzedNote {
  category: AnalysisCategory;
  title: string;
  content: string;
  sourceMessageIds: string[];

  // 신규 기록 또는 기존 기록 갱신
  action: "create" | "update";

  // 갱신 대상 기록
  targetNoteId?: string;
  targetUpdatedAt?: number;
}

export interface StoryAnalysisResult {
  summary: string;
  notes: AnalyzedNote[];

  // 검증 과정에서 제외된 기록 수
  skippedCount: number;
}

export interface AnalysisContext {
  previousSummary: string;
  existingNotes: AnalysisReferenceNote[];
}

export const ANALYZE_STORY = "ANALYZE_STORY";

export interface AnalyzeStoryRequest {
  type: typeof ANALYZE_STORY;
  chat: ImportedChat;
  context: AnalysisContext;
}

export type AnalyzeStoryResponse =
  | {
      success: true;
      data: StoryAnalysisResult;
    }
  | {
      success: false;
      error: string;
    };

export const MAX_ANALYSIS_CHARACTERS = 60000;
