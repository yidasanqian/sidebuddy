import { DEFAULT_SETTINGS, STORAGE_KEYS } from "../constants";
import type { AppSettings, Language } from "../../types/chat";

function defaultLanguage(): Language {
  if (typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("zh")) {
    return "zh-CN";
  }
  return "en";
}

export async function getSettings(): Promise<AppSettings> {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.settings);
  const value = stored[STORAGE_KEYS.settings] as Partial<AppSettings> | undefined;
  return {
    ...DEFAULT_SETTINGS,
    language: value?.language ?? defaultLanguage(),
    ...value,
  };
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings();
  const next = { ...current, ...patch };
  await chrome.storage.local.set({ [STORAGE_KEYS.settings]: next });
  return next;
}

export async function resetSettings(): Promise<AppSettings> {
  const next = { ...DEFAULT_SETTINGS, language: defaultLanguage() };
  await chrome.storage.local.set({ [STORAGE_KEYS.settings]: next });
  return next;
}

