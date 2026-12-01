import { useState } from "react";
import {
  MessageSquare,
  Download,
  LoaderCircle,
  ChevronDown,
  Link,
  AlertCircle,
} from "lucide-react";

import { importCurrentChat } from "../../../utils/chatService";
import type { ImportedChat } from "../../../types/chat";

import styles from "./ChatImport.module.css";

function ChatImport() {
  const [chat, setChat] = useState<ImportedChat | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleImport = async () => {
    setIsLoading(true);
    setError("");
    setChat(null);

    try {
      const result = await importCurrentChat();

      setChat(result);

      console.log("[Chronicle] 대화 불러오기 성공", {
        chatId: result.chatId,
        count: result.messages.length,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "대화를 불러오는 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const userCount = chat?.messages.filter(message => message.role === "user").length ?? 0;

  const aiCount = (chat?.messages.length ?? 0) - userCount;

  return (
    <section className={styles.container}>
      <h2 className={styles.heading}>
        <MessageSquare size={18} />
        스토리 불러오기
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
              <span>전체 대화</span>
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
          현재 제타 채팅방에 표시된 대화를 불러와 이야기를 정리해 보세요.
        </p>
      )}

      <button
        type="button"
        className={styles.importButton}
        onClick={handleImport}
        disabled={isLoading}
      >
        {isLoading ? <LoaderCircle size={18} className={styles.spinner} /> : <Download size={18} />}

        {isLoading ? "대화 불러오는 중..." : "현재 대화 불러오기"}
      </button>

      {error && (
        <div className={styles.error} role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {chat && (
        <details className={styles.preview}>
          <summary>
            불러온 대화 미리보기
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
      )}
    </section>
  );
}

export default ChatImport;
