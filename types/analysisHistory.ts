// 채팅방 하나의 분석 이력
export interface ChatAnalysisHistory {
  chatId: string;

  // 메시지 ID와 분석 당시의 해시
  messages: Record<string, string>;

  // 이전 분석의 줄거리
  summary: string;

  // 마지막 분석 확정 시간
  analyzedAt: number;
}

// 전체 채팅방의 분석 이력
export type AnalysisHistory = Record<string, ChatAnalysisHistory>;

// 증분 분석 대상 메시지 개수
export interface AnalysisStats {
  total: number;
  analyzed: number;
  newMessages: number;
  changedMessages: number;
  pending: number;
}
