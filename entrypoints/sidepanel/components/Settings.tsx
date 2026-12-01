import { useEffect, useState } from "react";

import {
  ArrowLeft,
  Sparkles,
  KeyRound,
  Eye,
  EyeOff,
  ExternalLink,
  ShieldCheck,
  Save,
  Trash2,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  Wifi,
} from "lucide-react";

import { getStorage, setStorage, removeStorage, STORAGE_KEYS } from "../../../utils/storage";

import {
  DEFAULT_AI_SETTINGS,
  GEMINI_MODEL,
  type AISettings,
  type AIConnectionResult,
} from "../../../types/ai";

import { testAIConnection } from "../../../utils/aiService";

import styles from "./Settings.module.css";

interface SettingsProps {
  onBack: () => void;
}

function Settings({ onBack }: SettingsProps) {
  const [apiKey, setApiKey] = useState("");
  const [savedKey, setSavedKey] = useState("");

  const [showKey, setShowKey] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // AI 연결 테스트 상태
  const [isTesting, setIsTesting] = useState(false);

  const [connectionResult, setConnectionResult] = useState<AIConnectionResult | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const hasSavedKey = savedKey.length > 0;
  const isDirty = apiKey !== savedKey;

  const isBusy = isSaving || isTesting;

  // 저장된 API 설정 불러오기
  useEffect(() => {
    let cancelled = false;

    const loadSettings = async () => {
      try {
        const settings = await getStorage<AISettings>(
          STORAGE_KEYS.AI_SETTINGS,
          DEFAULT_AI_SETTINGS,
        );

        if (cancelled) return;

        if (typeof settings.apiKey !== "string") {
          throw new Error("잘못된 설정 데이터");
        }

        setApiKey(settings.apiKey);
        setSavedKey(settings.apiKey);
      } catch {
        if (!cancelled) {
          setLoadFailed(true);

          setError("저장된 AI 설정을 불러오지 못했습니다.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadSettings();

    return () => {
      cancelled = true;
    };
  }, []);

  // API 키 입력
  const handleChangeKey = (value: string) => {
    setApiKey(value);

    setError("");
    setSuccess("");
    setConnectionResult(null);
  };

  // API 키 저장
  const handleSave = async () => {
    if (isLoading || isBusy || loadFailed) return;

    const trimmedKey = apiKey.trim();

    setError("");
    setSuccess("");
    setConnectionResult(null);

    if (!trimmedKey) {
      setError("API 키를 입력해 주세요.");
      return;
    }

    if (/\s/.test(trimmedKey)) {
      setError("API 키에 공백이 포함되어 있습니다.");
      return;
    }

    setIsSaving(true);

    try {
      const settings: AISettings = {
        provider: "gemini",
        apiKey: trimmedKey,
      };

      await setStorage(STORAGE_KEYS.AI_SETTINGS, settings);

      setApiKey(trimmedKey);
      setSavedKey(trimmedKey);
      setShowKey(false);

      setSuccess("API 키를 저장했습니다.");
    } catch {
      setError("API 키를 저장하지 못했습니다.");
    } finally {
      setIsSaving(false);
    }
  };

  // AI 연결 테스트
  const handleTestConnection = async () => {
    if (isLoading || isBusy || loadFailed || !hasSavedKey || isDirty) {
      return;
    }

    setIsTesting(true);

    setError("");
    setSuccess("");
    setConnectionResult(null);
    setShowKey(false);

    try {
      const result = await testAIConnection();

      setConnectionResult(result);
    } catch {
      setConnectionResult({
        success: false,
        error: "AI 연결 테스트에 실패했습니다.",
      });
    } finally {
      setIsTesting(false);
    }
  };

  // 저장된 API 키 삭제
  const handleDelete = async () => {
    if (isLoading || isBusy || loadFailed) return;

    const confirmed = window.confirm(
      "저장된 API 키를 삭제할까요? 스토리 기록과 수집한 대화는 유지됩니다.",
    );

    if (!confirmed) return;

    setIsSaving(true);

    setError("");
    setSuccess("");
    setConnectionResult(null);

    try {
      await removeStorage(STORAGE_KEYS.AI_SETTINGS);

      setApiKey("");
      setSavedKey("");
      setShowKey(false);

      setSuccess("API 키를 삭제했습니다.");
    } catch {
      setError("API 키를 삭제하지 못했습니다.");
    } finally {
      setIsSaving(false);
    }
  };

  // 설정 화면 닫기
  const handleBack = () => {
    if (isBusy) return;

    if (isDirty) {
      const confirmed = window.confirm("저장하지 않은 변경 사항이 있습니다. 설정 화면을 나갈까요?");

      if (!confirmed) return;
    }

    onBack();
  };

  return (
    <section className={styles.container}>
      <header className={styles.header}>
        <button
          type="button"
          className={styles.backButton}
          onClick={handleBack}
          disabled={isBusy}
          aria-label="설정 닫기"
        >
          <ArrowLeft size={22} />
        </button>

        <h1>설정</h1>
      </header>

      {isLoading ? (
        <div className={styles.loading}>
          <LoaderCircle size={20} className={styles.spinner} />
          설정을 불러오는 중...
        </div>
      ) : (
        <>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              <Sparkles size={18} />
              AI 모델 설정
            </h2>

            <p className={styles.description}>스토리 분석에 사용할 AI를 설정해 주세요.</p>

            <div className={styles.provider}>
              <div className={styles.providerIcon}>
                <Sparkles size={22} />
              </div>

              <div className={styles.providerInfo}>
                <strong>Google Gemini</strong>
                <span>{GEMINI_MODEL}</span>
                <span>사용자 API 키 방식 (BYOK)</span>
              </div>

              <CheckCircle2 size={18} className={styles.selectedIcon} />
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.labelRow}>
              <label htmlFor="gemini-api-key" className={styles.label}>
                <KeyRound size={16} />
                API Key
              </label>

              <span className={styles.keyStatus} data-registered={hasSavedKey}>
                {hasSavedKey ? "등록됨" : "미등록"}
              </span>
            </div>

            <div className={styles.inputBox}>
              <input
                id="gemini-api-key"
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={event => handleChangeKey(event.target.value)}
                placeholder="Gemini API 키를 입력해 주세요"
                disabled={isBusy || loadFailed}
                autoComplete="off"
                spellCheck={false}
              />

              <button
                type="button"
                className={styles.visibilityButton}
                onClick={() => setShowKey(prev => !prev)}
                aria-label={showKey ? "API 키 숨기기" : "API 키 보기"}
                aria-pressed={showKey}
                disabled={isBusy || loadFailed}
              >
                {showKey ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <a
              className={styles.externalLink}
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google AI Studio에서 API 키 발급하기
              <ExternalLink size={13} />
            </a>

            <p className={styles.description}>
              API 키를 직접 발급받아 등록하면 자신의 AI 사용량 및 할당량으로 스토리 분석 기능을
              이용할 수 있습니다.
            </p>

            {/* API 연결 테스트 */}
            <button
              type="button"
              className={styles.testButton}
              onClick={handleTestConnection}
              disabled={isBusy || loadFailed || !hasSavedKey || isDirty}
            >
              {isTesting ? (
                <LoaderCircle size={18} className={styles.spinner} />
              ) : (
                <Wifi size={18} />
              )}

              {isTesting ? "AI 연결 확인 중..." : "API 연결 테스트"}
            </button>

            {isDirty && (
              <p className={styles.description}>
                API 키를 저장한 후 연결 테스트를 진행할 수 있습니다.
              </p>
            )}

            <p className={styles.description}>
              연결 테스트에는 짧은 테스트 문장만 전송되며 API 사용량이 발생할 수 있습니다.
            </p>

            {/* AI 연결 테스트 결과 */}
            {connectionResult && (
              <div
                className={styles.testResult}
                data-success={connectionResult.success}
                role="status"
                aria-live="polite"
              >
                {connectionResult.success ? (
                  <>
                    <div className={styles.resultHeading}>
                      <CheckCircle2 size={18} />
                      Gemini 연결 성공
                    </div>

                    <div className={styles.resultRow}>
                      <span>사용 모델</span>
                      <strong>{connectionResult.model}</strong>
                    </div>

                    <div className={styles.resultRow}>
                      <span>응답 시간</span>

                      <strong>{connectionResult.responseTime.toLocaleString()}ms</strong>
                    </div>
                  </>
                ) : (
                  <>
                    <div className={styles.resultHeading}>
                      <AlertCircle size={18} />
                      Gemini 연결 실패
                    </div>

                    <p className={styles.resultError}>{connectionResult.error}</p>

                    {connectionResult.status !== undefined && (
                      <span className={styles.errorCode}>HTTP {connectionResult.status}</span>
                    )}
                  </>
                )}
              </div>
            )}
          </section>

          <section className={styles.security}>
            <ShieldCheck size={20} />

            <div className={styles.securityContent}>
              <h2>개인정보 및 데이터 안내</h2>

              <p>
                API 키는 현재 브라우저의 로컬 저장소에 보관되며 암호화되어 저장되는 것은 아닙니다.
              </p>

              <p>연결 테스트에는 테스트 문장만 전송되며 제타 대화는 포함되지 않습니다.</p>

              <p>추후 AI 분석 기능을 요청할 때 선택한 대화가 Google Gemini로 전송됩니다.</p>

              <p>
                이용 요금제 및 서비스 정책에 따라 전송한 콘텐츠가 Google 제품 개선에 사용될 수
                있습니다.
              </p>

              <a
                className={styles.externalLink}
                href="https://ai.google.dev/gemini-api/terms"
                target="_blank"
                rel="noopener noreferrer"
              >
                Gemini API 이용약관
                <ExternalLink size={13} />
              </a>

              <p>API 사용량 및 발생하는 비용은 등록한 API 계정에 적용됩니다.</p>
            </div>
          </section>

          {error && (
            <div className={styles.error} role="alert">
              <AlertCircle size={17} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className={styles.success} role="status">
              <CheckCircle2 size={17} />
              <span>{success}</span>
            </div>
          )}

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.saveButton}
              onClick={handleSave}
              disabled={isBusy || loadFailed || !apiKey.trim() || !isDirty}
            >
              {isSaving ? (
                <LoaderCircle size={18} className={styles.spinner} />
              ) : (
                <Save size={18} />
              )}

              {isSaving ? "처리 중..." : "API 키 저장"}
            </button>

            {hasSavedKey && (
              <button
                type="button"
                className={styles.deleteButton}
                onClick={handleDelete}
                disabled={isBusy || loadFailed}
              >
                <Trash2 size={16} />
                API 키 삭제
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

export default Settings;
