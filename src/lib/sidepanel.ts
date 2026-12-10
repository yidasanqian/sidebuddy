import type { AppSettings } from "../types/chat";
import { getSettings } from "./storage/settings";

export const SIDEPANEL_PAGE = "sidepanel.html";

export function sidePanelPathForTab(tabId: number): string {
  return `${SIDEPANEL_PAGE}?tabId=${tabId}`;
}

export function parseSidePanelTabId(search: string): number | null {
  const value = new URLSearchParams(search).get("tabId");
  if (!value) return null;
  const tabId = Number(value);
  return Number.isInteger(tabId) && tabId > 0 ? tabId : null;
}

export function sidePanelTabConsumerId(tabId: number): string {
  return `sidepanel:tab:${tabId}`;
}

export function sidePanelWindowConsumerId(windowId: number): string {
  return `sidepanel:window:${windowId}`;
}

export function chatConsumerId(id: string): string {
  return `chat:${id}`;
}

export function sidePanelConsumerIdForTab(
  tabId: number,
  windowId: number,
  settings: Pick<AppSettings, "sidePanelFollowTab">,
): string {
  return settings.sidePanelFollowTab
    ? sidePanelTabConsumerId(tabId)
    : sidePanelWindowConsumerId(windowId);
}

export function supportsProgrammaticSidePanelOpen(): boolean {
  return typeof chrome.sidePanel?.open === "function";
}

export function supportsSidePanelClose(): boolean {
  return typeof chrome.sidePanel?.close === "function";
}

export function usesInPageSidePanel(): boolean {
  return (
    typeof chrome !== "undefined" &&
    supportsProgrammaticSidePanelOpen() &&
    typeof navigator !== "undefined" &&
    /Edg\//.test(navigator.userAgent)
  );
}

async function closeGlobalSidePanels(): Promise<void> {
  if (typeof chrome.sidePanel?.close !== "function") return;
  const windows = await chrome.windows.getAll();
  await Promise.all(
    windows.map(async (window) => {
      if (window.id === undefined) return;
      try {
        await chrome.sidePanel.close({ windowId: window.id });
      } catch {
        // No global panel is open in this window.
      }
    }),
  );
}

export async function configureSidePanelMode(
  closeGlobalPanel = false,
): Promise<boolean> {
  const settings = await getSettings();
  const followTab = settings.sidePanelFollowTab;

  if (!supportsProgrammaticSidePanelOpen()) {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    await chrome.sidePanel.setOptions({
      path: SIDEPANEL_PAGE,
      enabled: true,
    });
    return false;
  }

  if (followTab) {
    if (closeGlobalPanel) await closeGlobalSidePanels();
    if (usesInPageSidePanel()) {
      await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });
      await chrome.sidePanel.setOptions({ enabled: false });
      return true;
    }

    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    await chrome.sidePanel.setOptions({ path: SIDEPANEL_PAGE, enabled: true });
    return true;
  }

  await closeGlobalSidePanels();
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  await chrome.sidePanel.setOptions({
    path: SIDEPANEL_PAGE,
    enabled: true,
  });
  return false;
}

export async function prepareSidePanelForTab(
  tabId: number,
  followTab: boolean,
): Promise<void> {
  if (!supportsProgrammaticSidePanelOpen()) return;
  if (followTab) {
    await chrome.sidePanel.setOptions({
      tabId,
      path: sidePanelPathForTab(tabId),
      enabled: true,
    });
  } else {
    await chrome.sidePanel.setOptions({
      path: SIDEPANEL_PAGE,
      enabled: true,
    });
  }
}

export function openPreparedSidePanelForTab(tabId: number): Promise<void> {
  if (!supportsProgrammaticSidePanelOpen()) {
    return Promise.reject(
      new Error("The side panel cannot be opened programmatically."),
    );
  }
  return chrome.sidePanel.open({ tabId });
}

export async function openSidePanelForTab(tabId: number): Promise<void> {
  if (!supportsProgrammaticSidePanelOpen()) {
    throw new Error("The side panel cannot be opened programmatically.");
  }

  const settings = await getSettings();
  await prepareSidePanelForTab(tabId, settings.sidePanelFollowTab);
  await openPreparedSidePanelForTab(tabId);
}
