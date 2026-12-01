import {
  MessageSquare,
  Download,
  LoaderCircle,
  ChevronDown,
  Link,
  AlertCircle,
  Trash2,
} from "lucide-react";

import { useChatCollector } from "../hooks/useChatCollector";

import styles from "./ChatImport.module.css";

function ChatImport() {
  const { chat, isLoading, error, collect, reset } = useChatCollector();

  const userCount = chat?.messages.filter(message => message.role === "user").length ?? 0;

  const aiCount = (chat?.messages.length ?? 0) - userCount;

  const handleReset = () => {
    const confirmed = window.confirm("현재 이야기의 수집 데이터를 초기화할까요?");

    if (confirmed) {
      reset();
    }
  };

  return (
    <section className={styles.container}>
      <h2 className={styles.heading}>
        <MessageSquare size={18} />
        스토리 수집
      </h2>

      {chat ? (
        <>
          <div className={styles.connected}>
            <Link size={14} />
            <span>{chat.title}</span>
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

      <button type="button" className={styles.importButton} onClick={collect} disabled={isLoading}>
        {isLoading ? <LoaderCircle size={18} className={styles.spinner} /> : <Download size={18} />}

        {isLoading ? "대화 수집 중..." : chat ? "대화 추가 수집" : "대화 불러오기"}
      </button>

      {chat && (
        <p className={styles.description}>
          채팅방을 스크롤한 뒤 추가 수집하면 이전 대화도 가져올 수 있어요. 중복된 메시지는 자동으로
          제거됩니다.
        </p>
      )}

      {error && (
        <div className={styles.error} role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {chat && (
        <>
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

          <button
            type="button"
            className={styles.resetButton}
            onClick={handleReset}
            disabled={isLoading}
          >
            <Trash2 size={14} />
            수집 데이터 초기화
          </button>
        </>
      )}
    </section>
  );
}

export default ChatImport;
