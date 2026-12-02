import { useMemo, useState } from "react";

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
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import type { useChatCollector } from "../hooks/useChatCollector";

import StoryAnalysis from "./StoryAnalysis";
import AIModelStatus from "./AIModelStatus";

import type { Note } from "../types/note";

import type { ImportedChat } from "../../../types/chat";

import type { AnalyzedNote } from "../../../types/analysis";

import styles from "./ChatImport.module.css";

// 한 페이지에 표시할 대화 개수
const PREVIEW_PAGE_SIZE = 50;

interface ChatImportProps {
  collector: ReturnType<typeof useChatCollector>;

  existingNotes: Note[];

  analysisDisabled?: boolean;

  onOpenSettings: () => void;

  onCommitAnalysis: (
    drafts: AnalyzedNote[],
    chat: ImportedChat,
    summary: string,
    skippedCount: number,
  ) => Promise<string>;
}

// 수집 대화 미리보기
function ChatPreview({ chat }: { chat: ImportedChat }) {
  const [isOpen, setIsOpen] = useState(false);

  const [page, setPage] = useState(0);

  const totalMessages = chat.messages.length;

  const pageCount = Math.max(1, Math.ceil(totalMessages / PREVIEW_PAGE_SIZE));

  const currentPage = Math.min(page, pageCount - 1);

  const start = currentPage * PREVIEW_PAGE_SIZE;

  const end = Math.min(start + PREVIEW_PAGE_SIZE, totalMessages);

  const visibleMessages = isOpen ? chat.messages.slice(start, end) : [];

  return (
    <details
      className={styles.preview}
      open={isOpen}
      onToggle={event => setIsOpen(event.currentTarget.open)}
    >
      <summary>
        <span>수집한 대화 미리보기 · {totalMessages}개</span>

        <ChevronDown size={16} />
      </summary>

      {/* 펼쳤을 때만 메시지 렌더링 */}
      {isOpen && (
        <>
          <div key={currentPage} className={styles.messageList}>
            {visibleMessages.map((message, index) => (
              <article key={message.id} className={styles.message}>
                <div className={styles.messageHeader}>
                  <span className={styles.speaker} data-role={message.role}>
                    {message.speaker}
                  </span>

                  <span className={styles.messageNumber}>#{start + index + 1}</span>
                </div>

                <p>{message.content}</p>
              </article>
            ))}
          </div>

          {totalMessages > PREVIEW_PAGE_SIZE && (
            <div className={styles.pagination}>
              <button
                type="button"
                onClick={() => setPage(Math.max(0, currentPage - 1))}
                disabled={currentPage === 0}
                aria-label="이전 대화 페이지"
              >
                <ChevronLeft size={16} />
              </button>

              <span>
                {start + 1}–{end} / {totalMessages}
              </span>

              <button
                type="button"
                onClick={() => setPage(Math.min(pageCount - 1, currentPage + 1))}
                disabled={currentPage >= pageCount - 1}
                aria-label="다음 대화 페이지"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </>
      )}
    </details>
  );
}

function ChatImport({
  collector,
  existingNotes,
  onCommitAnalysis,
  onOpenSettings,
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
  } = collector;

  // 수집 통계 계산
  const counts = useMemo(() => {
    const total = chat?.messages.length ?? 0;

    const user = chat?.messages.filter(message => message.role === "user").length ?? 0;

    return {
      total,
      user,
      ai: total - user,
    };
  }, [chat]);

  // 현재 수집한 이야기의 기록 개수
  const noteCount = useMemo(() => {
    if (!chat) return 0;

    return existingNotes.filter(note => note.chatId === chat.chatId).length;
  }, [chat, existingNotes]);

  // 수집 데이터 초기화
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
    <div className={styles.dashboard}>
      {/* 스토리 수집 영역 */}
      <section className={styles.container}>
        <div className={styles.headingRow}>
          <h2 className={styles.heading}>
            <MessageSquare size={18} />
            스토리 수집
          </h2>

          <span className={styles.status} data-active={isCollecting}>
            <span className={styles.statusDot} />

            {isLoading ? "연결 중" : isCollecting ? "수집 중" : "수집 대기"}
          </span>
        </div>

        {chat ? (
          <>
            <div className={styles.storyInfo}>
              <span className={styles.description}>최근 수집한 이야기</span>

              <div className={styles.connected}>
                <Link size={15} />
                <strong>{chat.title}</strong>
              </div>

              <p className={styles.description}>
                마지막 수집: {new Date(chat.capturedAt).toLocaleString("ko-KR")}
              </p>

              <p className={styles.description}>저장된 도감 기록 {noteCount}개</p>
            </div>

            {/* 수집 통계 */}
            <div className={styles.stats}>
              <div className={styles.stat}>
                <strong>{counts.total}</strong>
                <span>누적 대화</span>
              </div>

              <div className={styles.stat}>
                <strong>{counts.user}</strong>
                <span>플레이어</span>
              </div>

              <div className={styles.stat}>
                <strong>{counts.ai}</strong>
                <span>AI·나레이션</span>
              </div>
            </div>
          </>
        ) : (
          <div className={styles.emptyStory}>
            <MessageSquare size={30} />

            <strong>아직 수집한 대화가 없어요</strong>

            <p className={styles.description}>
              제타 채팅방을 열고 대화를 수집해 나만의 이야기 도감을 만들어 보세요.
            </p>
          </div>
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

        <p className={styles.description}>
          {isCollecting
            ? "채팅방을 스크롤하거나 이야기를 진행하면 대화가 자동으로 수집됩니다. 도감으로 이동해도 수집은 유지됩니다."
            : "자동 수집을 시작하거나 수동 추가 수집으로 제타의 대화를 가져올 수 있어요."}
        </p>

        {/* 수집 오류 */}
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
            <ChatPreview key={chat.chatId} chat={chat} />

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
          </>
        )}
      </section>

      {/* AI 스토리 분석 영역 */}
      <section className={styles.container}>
        <AIModelStatus onOpenSettings={onOpenSettings} />

        {isCollecting && (
          <p className={styles.analysisNotice}>
            <AlertCircle size={15} />

            <span>자동 수집을 종료한 후 AI 분석을 진행할 수 있습니다.</span>
          </p>
        )}

        {chat ? (
          <StoryAnalysis
            key={chat.chatId}
            chat={chat}
            existingNotes={existingNotes}
            onCommit={onCommitAnalysis}
            disabled={isLoading || isCollecting || loadFailed || analysisDisabled}
          />
        ) : (
          <p className={styles.description}>대화를 수집하면 AI 스토리 분석을 이용할 수 있습니다.</p>
        )}
      </section>
    </div>
  );
}

export default ChatImport;
