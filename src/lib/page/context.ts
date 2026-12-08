import type { PageContext } from "../../types/chat";
import type { PageContextResponse, PageMeta, PageMetaResponse } from "../messages";

export class PageAccessError extends Error {
  code: "restricted" | "extraction" | "no-tab";

  constructor(code: "restricted" | "extraction" | "no-tab", message?: string) {
    super(message ?? code);
    this.name = "PageAccessError";
    this.code = code;
  }
}

export async function getTargetTabId(sourceTabId?: number | null): Promise<number> {
  if (sourceTabId !== undefined && sourceTabId !== null) return sourceTabId;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new PageAccessError("no-tab");
  return tab.id;
}

async function sendToTab<T>(tabId: number, message: unknown): Promise<T> {
  try {
    return (await chrome.tabs.sendMessage(tabId, message)) as T;
  } catch {
    throw new PageAccessError("restricted");
  }
}

export async function getPageMetaFromTab(tabId: number): Promise<PageMeta> {
  const response = await sendToTab<PageMetaResponse>(tabId, { type: "GET_PAGE_META" });
  if (!response?.ok) {
    throw new PageAccessError("restricted", response?.error);
  }
  return response.meta;
}

export async function extractPageContextFromTab(
  tabId: number,
  maxChars: number,
): Promise<PageContext> {
  const response = await sendToTab<PageContextResponse>(tabId, {
    type: "EXTRACT_PAGE_CONTEXT",
    maxChars,
  });
  if (!response?.ok) {
    throw new PageAccessError("extraction", response?.error);
  }
  return response.context;
}

