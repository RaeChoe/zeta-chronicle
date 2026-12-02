import { Brain, KeyRound, ChevronRight, AlertCircle, LoaderCircle } from "lucide-react";

import { useAISettingsStatus } from "../hooks/useAISettingsStatus";

import styles from "./ChatImport.module.css";

interface AIModelStatusProps {
  onOpenSettings: () => void;
  disabled?: boolean;
}

function AIModelStatus({ onOpenSettings, disabled = false }: AIModelStatusProps) {
  const { modelName, modelLabel, hasApiKey, isLoaded, error } = useAISettingsStatus();

  if (!isLoaded) {
    return (
      <div className={styles.modelStatus}>
        <LoaderCircle size={18} className={styles.spinner} />

        <span className={styles.description}>AI 설정 확인 중...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.error} role="alert">
        <AlertCircle size={16} />
        <span>{error}</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={styles.modelStatus}
      onClick={onOpenSettings}
      disabled={disabled}
      aria-label="AI 모델 및 API 키 설정 열기"
    >
      <span className={styles.modelIcon}>
        <Brain size={21} />
      </span>

      <span className={styles.modelInfo}>
        <span className={styles.modelCaption}>설정된 AI 모델</span>

        <strong>{modelName}</strong>

        <span className={styles.modelLabel}>{modelLabel}</span>

        <span className={styles.keyStatus} data-registered={hasApiKey}>
          <KeyRound size={12} />

          {hasApiKey ? "API 키 등록됨" : "API 키 등록 필요"}
        </span>
      </span>

      <ChevronRight size={17} className={styles.modelArrow} />
    </button>
  );
}

export default AIModelStatus;
