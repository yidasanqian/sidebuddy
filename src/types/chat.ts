export type Language = "zh-CN" | "en";
export type Theme = "system" | "light" | "dark";
export type KeyStorage = "local" | "session";
export type ProviderProtocol = "openai" | "openai-chat" | "anthropic" | "google";
export type ReasoningEffort =
  | "provider-default"
  | "none"
  | "low"
  | "medium"
  | "high"
  | "max";

export type ProviderProfile = {
  id: string;
  name: string;
  protocol: ProviderProtocol;
  baseUrl: string;
  model: string;
  models?: string[];
  modelLabels?: Record<string, string>;
  customHeaders?: Record<string, string>;
  temperature?: number;
  maxTokens?: number;
  keyStorage: KeyStorage;
  createdAt: number;
  updatedAt: number;
};

export type AppSettings = {
  language: Language;
  theme: Theme;
  floatingBallEnabled: boolean;
  selectionToolbarEnabled: boolean;
  sidePanelFollowTab: boolean;
  maxPageChars: number;
  activeProfileId: string | null;
  activeModel: string | null;
  reasoning: ReasoningEffort;
};

export type PageContext = {
  title: string;
  url: string;
  siteName?: string;
  lang?: string;
  markdown: string;
  selection?: string;
  truncated: boolean;
  capturedAt: number;
};

export type MessageContextMeta = {
  title?: string;
  url?: string;
  truncated?: boolean;
  pageIncluded: boolean;
  selectionLength?: number;
};

export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  conversationId: string;
  role: ChatRole;
  content: string;
  reasoning?: string;
  streamOwner?: string;
  status: "streaming" | "complete" | "stopped" | "error";
  error?: string;
  errorStatus?: number;
  createdAt: number;
  context?: MessageContextMeta;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
  };
};

export type TabChatSession = {
  activeConversationId: string | null;
  draft: string;
  pageContextEnabled: boolean;
  selection: string;
  selectionAction: SelectionAction | null;
  updatedAt: number;
};

export type Conversation = {
  id: string;
  title: string;
  profileId: string | null;
  model: string | null;
  reasoning?: ReasoningEffort;
  pageContextEnabled: boolean;
  createdAt: number;
  updatedAt: number;
};

export type PromptTemplate = {
  id: string;
  name: string;
  description?: string;
  template: string;
  builtin?: boolean;
};

export type SelectionAction = "ask" | "translate" | "summarize" | "rewrite" | "explain";

export type PendingAction = {
  id: string;
  tabId: number;
  windowId: number;
  kind: "page" | "selection";
  action: SelectionAction;
  selection?: string;
  page: {
    title: string;
    url: string;
  };
  createdAt: number;
};

export type StreamEvent =
  | { type: "text"; delta: string }
  | { type: "reasoning"; delta: string }
  | { type: "usage"; promptTokens?: number; completionTokens?: number }
  | { type: "done"; finishReason?: string }
  | { type: "error"; message: string; status?: number };

