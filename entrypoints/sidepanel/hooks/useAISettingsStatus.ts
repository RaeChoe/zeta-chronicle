import { useEffect, useState } from "react";
import { browser } from "wxt/browser";

import {
  DEFAULT_AI_SETTINGS,
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODELS,
  resolveGeminiModel,
  type AISettings,
  type GeminiModel,
} from "../../../types/ai";

import { getStorage, STORAGE_KEYS } from "../../../utils/storage";

interface AISettingsStatus {
  model: GeminiModel;
  hasApiKey: boolean;
  isLoaded: boolean;
  error: string;
}

// 화면 표시용 설정 정보만 추출
function resolveStatus(settings: AISettings | undefined): AISettingsStatus {
  return {
    model: resolveGeminiModel(settings?.model),

    hasApiKey: typeof settings?.apiKey === "string" && settings.apiKey.trim().length > 0,

    isLoaded: true,
    error: "",
  };
}

export function useAISettingsStatus() {
  const [status, setStatus] = useState<AISettingsStatus>({
    model: DEFAULT_GEMINI_MODEL,
    hasApiKey: false,
    isLoaded: false,
    error: "",
  });

  useEffect(() => {
    let cancelled = false;
    let hasStorageChange = false;

    // 설정 변경 감지
    const handleStorageChange: Parameters<typeof browser.storage.onChanged.addListener>[0] = (
      changes,
      areaName,
    ) => {
      const change = changes[STORAGE_KEYS.AI_SETTINGS];

      if (areaName !== "local" || !change || cancelled) {
        return;
      }

      hasStorageChange = true;

      const settings = change.newValue as AISettings | undefined;

      setStatus(resolveStatus(settings));
    };

    browser.storage.onChanged.addListener(handleStorageChange);

    // 초기 설정 불러오기
    const loadSettings = async () => {
      try {
        const settings = await getStorage<AISettings>(
          STORAGE_KEYS.AI_SETTINGS,
          DEFAULT_AI_SETTINGS,
        );

        if (!cancelled && !hasStorageChange) {
          setStatus(resolveStatus(settings));
        }
      } catch {
        if (!cancelled && !hasStorageChange) {
          setStatus(previous => ({
            ...previous,
            isLoaded: true,
            error: "AI 설정을 불러오지 못했습니다.",
          }));
        }
      }
    };

    void loadSettings();

    return () => {
      cancelled = true;

      browser.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  const modelInfo = GEMINI_MODELS.find(item => item.id === status.model);

  return {
    ...status,
    modelName: modelInfo?.name ?? status.model,
    modelLabel: modelInfo?.label ?? "",
  };
}
