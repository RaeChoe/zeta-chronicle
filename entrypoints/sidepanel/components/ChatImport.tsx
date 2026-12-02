import {
  MessageSquare,
  Download,
  LoaderCircle,
  ChevronDown,
  Link,
  AlertCircle,
  Trash2,
  Play,
  Square,
} from "lucide-react";

import { useChatCollector } from "../hooks/useChatCollector";

import StoryAnalysis from "./StoryAnalysis";

import type { Note } from "../types/note";

import type { ImportedChat } from "../../../types/chat";

import type { AnalyzedNote } from "../../../types/analysis";

import styles from "./ChatImport.module.css";

interface ChatImportProps {
  existingNotes: Note[];

  analysisDisabled?: boolean;

  onCommitAnalysis: (
    drafts: AnalyzedNote[],
    chat: ImportedChat,
    summary: string,
    skippedCount: number,
  ) => Promise<string>;
}

function ChatImport({
  existingNotes,
  onCommitAnalysis,
  analysisDisabled = false,
}: ChatImportProps) {
  const {
    chat,
    isLoaded,
    loadFailed,
    storageError,
    isLoading,
    isCollecting,
    error,
    collect,
    reset,
    startAutoCollect,
    stopAutoCollect,
  } = useChatCollector();

  const userCount = chat?.messages.filter(message => message.role === "user").length ?? 0;

  const aiCount = (chat?.messages.length ?? 0) - userCount;

  const handleReset = () => {
    const confirmed = window.confirm(
      "현재 이야기의 수집 데이터를 초기화할까요? 저장한 기록과 분석 이력은 유지됩니다.",
    );

    if (confirmed) {
      reset();
    }
  };

  if (!isLoaded) {
    return (
      <section className={styles.container}>
        <p className={styles.description}>저장된 대화를 불러오는 중...</p>
      </section>
    );
  }

  return (
    <section className={styles.container}>
      <div className={styles.headingRow}>
        <h2 className={styles.heading}>
          <MessageSquare size={18} />
          스토리 수집
        </h2>

        <span className={styles.status} data-active={isCollecting}>
          <span className={styles.statusDot} />

          {isCollecting ? "수집 중" : "수집 대기"}
        </span>
      </div>

      {chat ? (
        <>
          <div className={styles.connected}>
            <Link size={14} />

            <span>{isCollecting ? chat.title : `최근 수집: ${chat.title}`}</span>
          </div>

          <div className={styles.stats}>
            <div className={styles.stat}>
              <strong>{chat.messages.length}</strong>

              <span>누적 대화</span>
            </div>

            <div className={styles.stat}>
              <strong>{userCount}</strong>
              <span>플레이어</span>
            </div>

            <div className={styles.stat}>
              <strong>{aiCount}</strong>
              <span>AI·나레이션</span>
            </div>
          </div>
        </>
      ) : (
        <p className={styles.description}>
          제타 채팅방의 대화를 수집하고 나만의 이야기를 정리해 보세요.
        </p>
      )}

      {/* 자동 수집 */}
      <button
        type="button"
        className={`${styles.importButton} ${isCollecting ? styles.stopButton : ""}`}
        onClick={isCollecting ? stopAutoCollect : startAutoCollect}
        disabled={isLoading || loadFailed}
      >
        {isLoading ? (
          <LoaderCircle size={18} className={styles.spinner} />
        ) : isCollecting ? (
          <Square size={18} />
        ) : (
          <Play size={18} />
        )}

        {isLoading ? "연결 중..." : isCollecting ? "자동 수집 종료" : "자동 수집 시작"}
      </button>

      {/* 수동 수집 */}
      <button
        type="button"
        className={styles.manualButton}
        onClick={collect}
        disabled={isLoading || isCollecting || loadFailed}
      >
        <Download size={16} />
        수동 추가 수집
      </button>

      {(chat || isCollecting) && (
        <p className={styles.description}>
          {isCollecting
            ? "채팅방을 스크롤하거나 이야기를 진행하면 새로운 대화가 자동으로 수집됩니다."
            : "자동 수집을 시작하거나 수동 추가 수집을 통해 대화를 가져올 수 있어요."}
        </p>
      )}

      {error && (
        <div className={styles.error} role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {storageError && (
        <div className={styles.error} role="alert">
          <AlertCircle size={16} />
          <span>{storageError}</span>
        </div>
      )}

      {chat && (
        <>
          {/* 수집 대화 미리보기 */}
          <details className={styles.preview}>
            <summary>
              수집한 대화 미리보기
              <ChevronDown size={16} />
            </summary>

            <div className={styles.messageList}>
              {chat.messages.map(message => (
                <article key={message.id} className={styles.message}>
                  <span className={styles.speaker} data-role={message.role}>
                    {message.speaker}
                  </span>

                  <p>{message.content}</p>
                </article>
              ))}
            </div>
          </details>

          {/* 수집 데이터 초기화 */}
          <button
            type="button"
            className={styles.resetButton}
            onClick={handleReset}
            disabled={isLoading || isCollecting || loadFailed}
          >
            <Trash2 size={14} />
            수집 데이터 초기화
          </button>

          {/* 증분 AI 스토리 분석 */}
          <StoryAnalysis
            key={chat.chatId}
            chat={chat}
            existingNotes={existingNotes}
            onCommit={onCommitAnalysis}
            disabled={isLoading || isCollecting || loadFailed || analysisDisabled}
          />
        </>
      )}
    </section>
  );
}

export default ChatImport;
