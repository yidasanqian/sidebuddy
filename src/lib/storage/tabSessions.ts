import { STORAGE_KEYS } from "../constants";
import type { TabChatSession } from "../../types/chat";

const TAB_SESSION_PREFIX = `${STORAGE_KEYS.tabSession}:`;

export function tabSessionStorageKey(tabId: number): string {
  return `${TAB_SESSION_PREFIX}${tabId}`;
}

export function createEmptyTabChatSession(): TabChatSession {
  return {
    activeConversationId: null,
    draft: "",
    pageContextEnabled: false,
    selection: "",
    selectionAction: null,
    updatedAt: Date.now(),
  };
}

function normalizeTabChatSession(value: unknown): TabChatSession | null {
  if (!value || typeof value !== "object") return null;
  const session = value as Partial<TabChatSession>;
  return {
    activeConversationId:
      typeof session.activeConversationId === "string"
        ? session.activeConversationId
        : null,
    draft: typeof session.draft === "string" ? session.draft : "",
    pageContextEnabled: session.pageContextEnabled === true,
    selection: typeof session.selection === "string" ? session.selection : "",
    selectionAction:
      session.selectionAction === "ask" ||
      session.selectionAction === "translate" ||
      session.selectionAction === "summarize" ||
      session.selectionAction === "rewrite" ||
      session.selectionAction === "explain"
        ? session.selectionAction
        : null,
    updatedAt:
      typeof session.updatedAt === "number" ? session.updatedAt : Date.now(),
  };
}

export async function getTabChatSession(
  tabId: number,
): Promise<TabChatSession | null> {
  const key = tabSessionStorageKey(tabId);
  const stored = await chrome.storage.local.get(key);
  return normalizeTabChatSession(stored[key]);
}

export async function saveTabChatSession(
  tabId: number,
  session: TabChatSession,
): Promise<void> {
  await chrome.storage.local.set({
    [tabSessionStorageKey(tabId)]: {
      ...session,
      updatedAt: Date.now(),
    },
  });
}

export async function deleteTabChatSession(tabId: number): Promise<void> {
  await chrome.storage.local.remove(tabSessionStorageKey(tabId));
}

export async function migrateTabChatSession(
  fromTabId: number,
  toTabId: number,
): Promise<void> {
  if (fromTabId === toTabId) return;
  const fromKey = tabSessionStorageKey(fromTabId);
  const stored = await chrome.storage.local.get(fromKey);
  if (!stored[fromKey]) return;
  await chrome.storage.local.set({
    [tabSessionStorageKey(toTabId)]: stored[fromKey],
  });
  await chrome.storage.local.remove(fromKey);
}

export async function clearTabChatSessions(): Promise<void> {
  const stored = await chrome.storage.local.get(null);
  const keys = Object.keys(stored).filter((key) =>
    key.startsWith(TAB_SESSION_PREFIX),
  );
  if (keys.length > 0) await chrome.storage.local.remove(keys);
}
