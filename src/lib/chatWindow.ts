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

const CREATE_SIZE_SETTLE_MS = 80;
const CREATE_SIZE_RETRIES = 6;

function waitForWindowCreated(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, CREATE_SIZE_SETTLE_MS);
  });
}

async function resizeCreatedWindow(
  windowId: number,
  bounds: ChatWindowBounds,
): Promise<void> {
  for (let attempt = 0; attempt < CREATE_SIZE_RETRIES; attempt += 1) {
    try {
      const current = await chrome.windows.get(windowId);
      if (current.width === bounds.width && current.height === bounds.height) {
        return;
      }
      await chrome.windows.update(windowId, {
        state: "normal",
        width: bounds.width,
        height: bounds.height,
      });
      const updated = await chrome.windows.get(windowId);
      if (updated.width === bounds.width && updated.height === bounds.height) {
        return;
      }
    } catch {
      return;
    }
    await waitForWindowCreated();
  }
}

/**
 * `windows.create` ignores the requested size in Chromium when a popup is
 * created, and an update in the same task is also dropped. Resize only after
 * the window has been created, retrying until the browser reports the size.
 */
export async function openChatWindowWithBounds(
  url: string,
  bounds: ChatWindowBounds,
): Promise<number | undefined> {
  const created = await chrome.windows.create({
    url,
    type: "popup",
    width: bounds.width,
    height: bounds.height,
    focused: true,
  });
  if (created?.id === undefined) return undefined;

  await waitForWindowCreated();
  await resizeCreatedWindow(created.id, bounds);
  return created.id;
}
