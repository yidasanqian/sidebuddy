import type { AppSettings } from "../types/chat";

export const EXTENSION_NAME = "SideBuddy";
export const DEFAULT_MAX_PAGE_CHARS = 20_000;
export const MAX_SELECTION_CHARS = 4_000;
export const MAX_REQUEST_CHARS = 80_000;
export const SESSION_TIMEOUT_MS = 180_000;

export const DEFAULT_SETTINGS: AppSettings = {
  language: "en",
  theme: "system",
  floatingBallEnabled: true,
  selectionToolbarEnabled: true,
  maxPageChars: DEFAULT_MAX_PAGE_CHARS,
  activeProfileId: null,
  activeModel: null,
  reasoning: "provider-default",
};

export const STORAGE_KEYS = {
  settings: "settings",
  profiles: "profiles",
  customPrompts: "customPrompts",
  secretsLocal: "secrets.local",
  secretsSession: "secrets.session",
  pendingAction: "pendingAction",
  floatingPosition: "floatingPosition",
} as const;

export const DB_NAME = "sidebuddy";

export const SELECTION_ACTION_LABELS = {
  ask: "Ask",
  translate: "Translate",
  summarize: "Summarize",
  rewrite: "Rewrite",
  explain: "Explain",
} as const;

