import type { PageContext, PendingAction, SelectionAction } from "../types/chat";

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

export type PageContextResponse =
  | { ok: true; context: PageContext }
  | { ok: false; error: string };

export type PageMetaResponse = { ok: true; meta: PageMeta } | { ok: false; error: string };

export type ContentToBackgroundMessage = OpenWithSelectionMessage | OpenWithPageMessage;
export type UiToContentMessage = ExtractPageMessage | GetPageMetaMessage;
export type BackgroundToUiMessage = {
  type: "PENDING_ACTION";
  payload: PendingAction;
};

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

export function isPendingActionMessage(value: unknown): value is BackgroundToUiMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    (value as { type: unknown }).type === "PENDING_ACTION"
  );
}

