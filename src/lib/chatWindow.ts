import { STORAGE_KEYS } from "./constants";

export type ChatWindowBounds = {
  width: number;
  height: number;
};

export const DEFAULT_CHAT_WINDOW_BOUNDS: ChatWindowBounds = {
  width: 960,
  height: 720,
};

const MIN_WIDTH = 520;
const MIN_HEIGHT = 420;
const MAX_SIZE = 4096;

function normalizeDimension(value: unknown, fallback: number, min: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(Math.max(Math.round(value), min), MAX_SIZE);
}

export function normalizeChatWindowBounds(value: unknown): ChatWindowBounds {
  if (!value || typeof value !== "object") return { ...DEFAULT_CHAT_WINDOW_BOUNDS };
  const bounds = value as Partial<ChatWindowBounds>;
  return {
    width: normalizeDimension(
      bounds.width,
      DEFAULT_CHAT_WINDOW_BOUNDS.width,
      MIN_WIDTH,
    ),
    height: normalizeDimension(
      bounds.height,
      DEFAULT_CHAT_WINDOW_BOUNDS.height,
      MIN_HEIGHT,
    ),
  };
}

export async function loadChatWindowBounds(): Promise<ChatWindowBounds> {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.chatWindowBounds);
  return normalizeChatWindowBounds(stored[STORAGE_KEYS.chatWindowBounds]);
}

export async function saveChatWindowBounds(
  bounds: ChatWindowBounds,
): Promise<void> {
  await chrome.storage.local.set({
    [STORAGE_KEYS.chatWindowBounds]: normalizeChatWindowBounds(bounds),
  });
}
