import { STORAGE_KEYS } from "./constants";

export const DEFAULT_SIDE_PANEL_WIDTH = 480;
export const MIN_SIDE_PANEL_WIDTH = 360;
export const MAX_SIDE_PANEL_WIDTH = 1200;

export function normalizePreferredSidePanelWidth(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_SIDE_PANEL_WIDTH;
  }
  return Math.min(
    Math.max(Math.round(value), MIN_SIDE_PANEL_WIDTH),
    MAX_SIDE_PANEL_WIDTH,
  );
}

/**
 * The stored width is the user's preference; the rendered width additionally
 * has to leave room for the page. Clamping the preference to the current
 * viewport would silently shrink it whenever the window is temporarily narrow.
 */
export function normalizeSidePanelWidth(
  value: unknown,
  viewportWidth: number,
): number {
  const maxWidth = Math.max(
    MIN_SIDE_PANEL_WIDTH,
    Math.min(MAX_SIDE_PANEL_WIDTH, Math.round(viewportWidth - 80)),
  );
  return Math.min(normalizePreferredSidePanelWidth(value), maxWidth);
}

export async function loadSidePanelWidth(
  viewportWidth: number,
): Promise<number> {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.sidePanelWidth);
  return normalizeSidePanelWidth(
    stored[STORAGE_KEYS.sidePanelWidth],
    viewportWidth,
  );
}

export async function saveSidePanelWidth(width: number): Promise<void> {
  await chrome.storage.local.set({
    [STORAGE_KEYS.sidePanelWidth]: normalizePreferredSidePanelWidth(width),
  });
}
