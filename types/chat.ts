export type MessageRole = "user" | "character" | "narration";

export interface ChatMessage {
  id: string;
  index: number;
  role: MessageRole;
  speaker: string;
  content: string;
}

export interface ChatSnapshot {
  title: string;
  messages: ChatMessage[];
  capturedAt: number;
}

export type ChatSnapshotResponse =
  | {
      success: true;
      data: ChatSnapshot;
    }
  | {
      success: false;
      error: string;
    };

export interface ImportedChat extends ChatSnapshot {
  chatId: string;
}

export type CollectedChats = Record<string, ImportedChat>;

export const CHAT_COLLECTOR_PORT = "chronicle-chat-collector";

export type ChatCollectorMessage =
  | {
      type: "CHAT_SNAPSHOT";
      data: ChatSnapshot;
    }
  | {
      type: "COLLECTOR_ERROR";
      error: string;
    };
