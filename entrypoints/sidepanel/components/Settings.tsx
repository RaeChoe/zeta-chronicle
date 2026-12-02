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
  Zap,
  Brain,
  Circle,
} from "lucide-react";

import { getStorage, setStorage, removeStorage, STORAGE_KEYS } from "../../../utils/storage";

import {
  DEFAULT_AI_SETTINGS,
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODELS,
  resolveGeminiModel,
  type AISettings,
  type AIConnectionResult,
  type GeminiModel,
} from "../../../types/ai";

import { testAIConnection } from "../../../utils/aiService";

import styles from "./Settings.module.css";

interface SettingsProps {
  onBack: () => void;
}

function Settings({ onBack }: SettingsProps) {
  // API 키 상태
  const [apiKey, setApiKey] = useState("");

  const [savedKey, setSavedKey] = useState("");

  // AI 모델 상태
  const [model, setModel] = useState<GeminiModel>(DEFAULT_GEMINI_MODEL);

  const [savedModel, setSavedModel] = useState<GeminiModel>(DEFAULT_GEMINI_MODEL);

  const [showKey, setShowKey] = useState(false);

  const [isLoading, setIsLoading] = useState(true);

  const [loadFailed, setLoadFailed] = useState(false);

  const [isSaving, setIsSaving] = useState(false);

  const [isTesting, setIsTesting] = useState(false);

  const [connectionResult, setConnectionResult] = useState<AIConnectionResult | null>(null);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const hasSavedKey = savedKey.length > 0;

  // 키 또는 모델이 변경됐는지 확인
  const isDirty = apiKey !== savedKey || model !== savedModel;

  const isBusy = isSaving || isTesting;

  // 저장된 AI 설정 불러오기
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

        const resolvedModel = resolveGeminiModel(settings.model);

        setApiKey(settings.apiKey);
        setSavedKey(settings.apiKey);

        setModel(resolvedModel);
        setSavedModel(resolvedModel);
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

  // AI 모델 변경
  const handleChangeModel = (value: GeminiModel) => {
    if (isBusy || loadFailed || value === model) {
      return;
    }

    setModel(value);

    setError("");
    setSuccess("");
    setConnectionResult(null);
  };

  // API 키 및 모델 저장
  const handleSave = async () => {
    if (isLoading || isBusy || loadFailed) {
      return;
    }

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
        model,
      };

      await setStorage(STORAGE_KEYS.AI_SETTINGS, settings);

      setApiKey(trimmedKey);
      setSavedKey(trimmedKey);

      setSavedModel(model);
      setShowKey(false);

      setSuccess("AI 설정을 저장했습니다.");
    } catch {
      setError("AI 설정을 저장하지 못했습니다.");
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

  // API 키 삭제
  const handleDelete = async () => {
    if (isLoading || isBusy || loadFailed) {
      return;
    }

    const confirmed = window.confirm(
      "저장된 API 키를 삭제할까요? 스토리 기록과 수집한 대화는 유지됩니다.",
    );

    if (!confirmed) return;

    setIsSaving(true);

    setError("");
    setSuccess("");
    setConnectionResult(null);

    try {
      // API 키만 제거하고
      // 마지막으로 저장한 모델은 유지
      const settings: AISettings = {
        provider: "gemini",
        apiKey: "",
        model: savedModel,
      };

      await setStorage(STORAGE_KEYS.AI_SETTINGS, settings);

      setApiKey("");
      setSavedKey("");

      setModel(savedModel);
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
          {/* AI 모델 선택 */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              <Sparkles size={18} />
              AI 모델 설정
            </h2>

            <p className={styles.description}>이야기 분석에 사용할 Gemini 모델을 선택해 주세요.</p>

            <div className={styles.modelList} role="group" aria-label="Gemini 모델 선택">
              {GEMINI_MODELS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={styles.modelCard}
                  data-selected={model === item.id}
                  aria-pressed={model === item.id}
                  onClick={() => handleChangeModel(item.id)}
                  disabled={isBusy || loadFailed}
                >
                  <span className={styles.providerIcon}>
                    {item.id === "gemini-3.5-flash-lite" ? <Zap size={22} /> : <Brain size={22} />}
                  </span>

                  <span className={styles.providerInfo}>
                    <strong>{item.name}</strong>

                    <span className={styles.modelLabel}>{item.label}</span>

                    <span>{item.description}</span>
                  </span>

                  {model === item.id ? (
                    <CheckCircle2 size={18} className={styles.selectedIcon} />
                  ) : (
                    <Circle size={18} className={styles.unselectedIcon} />
                  )}
                </button>
              ))}
            </div>

            <p className={styles.description}>
              분석 모델에 따라 응답 속도, 분석 품질 및 API 사용량이 달라질 수 있습니다.
            </p>

            <a
              className={styles.externalLink}
              href="https://ai.google.dev/gemini-api/docs/pricing"
              target="_blank"
              rel="noopener noreferrer"
            >
              Gemini 모델별 가격 및 이용 안내
              <ExternalLink size={13} />
            </a>
          </section>

          {/* API 키 설정 */}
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
              사용자 API 키 방식(BYOK)으로 자신의 AI 사용량 및 할당량을 이용할 수 있습니다.
            </p>

            {/* 연결 테스트 */}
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
              <p className={styles.unsavedNotice}>
                변경한 AI 설정을 저장한 후 연결 테스트를 진행할 수 있습니다.
              </p>
            )}

            <p className={styles.description}>
              연결 테스트에는 짧은 테스트 문장만 전송되며 API 사용량이 발생할 수 있습니다.
            </p>

            {/* 연결 테스트 결과 */}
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

          {/* 개인정보 안내 */}
          <section className={styles.security}>
            <ShieldCheck size={20} />

            <div className={styles.securityContent}>
              <h2>개인정보 및 데이터 안내</h2>

              <p>
                API 키는 현재 브라우저의 로컬 저장소에 보관되며 암호화되어 저장되는 것은 아닙니다.
              </p>

              <p>AI 연결 테스트에는 제타의 대화가 포함되지 않습니다.</p>

              <p>
                실제 스토리 분석을 요청할 때 선택된 대화와 관련 기록이 Google Gemini로 전송됩니다.
              </p>

              <p>
                이용 요금제 및 서비스 정책에 따라 전송한 콘텐츠가 Google 제품 개선에 사용될 수
                있습니다.
              </p>

              <p>API 사용량 및 비용은 등록한 API 계정에 적용됩니다.</p>

              <a
                className={styles.externalLink}
                href="https://ai.google.dev/gemini-api/terms"
                target="_blank"
                rel="noopener noreferrer"
              >
                Gemini API 이용약관
                <ExternalLink size={13} />
              </a>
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

          {/* 설정 저장 및 삭제 */}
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

              {isSaving ? "처리 중..." : "AI 설정 저장"}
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
