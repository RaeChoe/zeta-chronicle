import { Square, Radio } from "lucide-react";

import styles from "./CollectionStatus.module.css";

interface CollectionStatusProps {
  isCollecting: boolean;
  chatTitle?: string;
  onStop: () => void;
}

function CollectionStatus({ isCollecting, chatTitle, onStop }: CollectionStatusProps) {
  if (!isCollecting) {
    return null;
  }

  return (
    <aside className={styles.container} aria-label="자동 수집 상태">
      <Radio size={20} className={styles.radio} aria-hidden="true" />

      <div className={styles.info} role="status">
        <strong>자동 수집 중</strong>

        <span className={styles.title}>{chatTitle || "제타 대화를 수집하고 있습니다."}</span>
      </div>

      <button
        type="button"
        className={styles.stopButton}
        onClick={onStop}
        aria-label="자동 수집 종료"
      >
        <Square size={13} />
        종료
      </button>
    </aside>
  );
}

export default CollectionStatus;
