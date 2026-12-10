import type { PageContext, SelectionAction } from "../types/chat";

export type PageMeta = {
  title: string;
  url: string;
};

export type OpenWithSelectionMessage = {
  type: "OPEN_WITH_SELECTION";
  selection: string;
  action: SelectionAction;
  page: PageMeta;
};

export type OpenWithPageMessage = {
  type: "OPEN_WITH_PAGE";
  page: PageMeta;
};

export type ExtractPageMessage = {
  type: "EXTRACT_PAGE_CONTEXT";
  maxChars: number;
};

export type GetPageMetaMessage = {
  type: "GET_PAGE_META";
};

export type OpenChatWindowMessage = {
  type: "OPEN_CHAT_WINDOW";
  sourceTabId: number | null;
};

export type GetTabContextMessage = {
  type: "GET_TAB_CONTEXT";
};

export type ToggleSidePanelMessage = {
  type: "TOGGLE_SIDE_PANEL";
  tabId?: number;
};

export type OpenSidePanelMessage = {
  type: "OPEN_SIDE_PANEL";
  tabId: number;
};

export type SidePanelContentResponse =
  | { handled: true; open: boolean }
  | { handled: false };

export type PageContextResponse =
  | { ok: true; context: PageContext }
  | { ok: false; error: string };

export type PageMetaResponse = { ok: true; meta: PageMeta } | { ok: false; error: string };

export type ContentToBackgroundMessage = OpenWithSelectionMessage | OpenWithPageMessage;
export type UiToContentMessage = ExtractPageMessage | GetPageMetaMessage;

export function isOpenWithSelectionMessage(value: unknown): value is OpenWithSelectionMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    (value as { type: unknown }).type === "OPEN_WITH_SELECTION"
  );
}

export function isOpenWithPageMessage(value: unknown): value is OpenWithPageMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    (value as { type: unknown }).type === "OPEN_WITH_PAGE"
  );
}

export function isExtractPageMessage(value: unknown): value is ExtractPageMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    (value as { type: unknown }).type === "EXTRACT_PAGE_CONTEXT"
  );
}

export function isGetPageMetaMessage(value: unknown): value is GetPageMetaMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    (value as { type: unknown }).type === "GET_PAGE_META"
  );
}

export function isOpenChatWindowMessage(
  value: unknown,
): value is OpenChatWindowMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    (value as { type: unknown }).type === "OPEN_CHAT_WINDOW"
  );
}

export function isGetTabContextMessage(
  value: unknown,
): value is GetTabContextMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    (value as { type: unknown }).type === "GET_TAB_CONTEXT"
  );
}

export function isToggleSidePanelMessage(
  value: unknown,
): value is ToggleSidePanelMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    (value as { type: unknown }).type === "TOGGLE_SIDE_PANEL"
  );
}

export function isOpenSidePanelMessage(
  value: unknown,
): value is OpenSidePanelMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    (value as { type: unknown }).type === "OPEN_SIDE_PANEL"
  );
}

