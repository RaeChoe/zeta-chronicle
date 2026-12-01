import type { ImportedChat } from "./chat";

export const ANALYSIS_CATEGORIES = ["사건", "인물", "세계관"] as const;

// AI가 생성한 기록 후보
export interface AnalyzedNote {
  category: (typeof ANALYSIS_CATEGORIES)[number];
  title: string;
  content: string;
  sourceMessageIds: string[];
}

// AI 분석 결과
export interface StoryAnalysisResult {
  summary: string;
  notes: AnalyzedNote[];
}

// 확장 프로그램 내부 메시지
export const ANALYZE_STORY = "ANALYZE_STORY";

export interface AnalyzeStoryRequest {
  type: typeof ANALYZE_STORY;
  chat: ImportedChat;
}

// 성공 또는 실패 응답
export type AnalyzeStoryResponse =
  | {
      success: true;
      data: StoryAnalysisResult;
    }
  | {
      success: false;
      error: string;
    };

// 한 번의 요청에 포함할 대화 길이 제한
export const MAX_ANALYSIS_CHARACTERS = 60000;
