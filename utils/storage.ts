import { browser } from "wxt/browser";

export const STORAGE_KEYS = {
  CHATS: "chronicle:chats",
  NOTES: "chronicle:notes",
  AI_SETTINGS: "chronicle:aiSettings",
  ANALYSIS_HISTORY: "chronicle:analysisHistory",
} as const;

export async function getStorage<T>(key: string, defaultValue: T): Promise<T> {
  const result = await browser.storage.local.get(key);

  return (result[key] as T | undefined) ?? defaultValue;
}

export async function setStorage<T>(key: string, value: T): Promise<void> {
  await browser.storage.local.set({
    [key]: value,
  });
}

export async function removeStorage(key: string): Promise<void> {
  await browser.storage.local.remove(key);
}
