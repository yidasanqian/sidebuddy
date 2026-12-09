import { create } from "zustand";
import { streamChat } from "../lib/ai/chat";
import { isAbortError, toChatApiError } from "../lib/ai/errors";
import { pagePrompt, resolvePrompt, selectionPrompt } from "../lib/ai/prompt";
import { getProfileModels, resolveActiveSelection } from "../lib/ai/selection";
import { createSyncChannel, type SyncEvent } from "../lib/sync";
import {
  addMessage,
  createConversation,
  deleteConversation as deleteConversationStorage,
  deleteMessage,
  getConversation,
  listConversations,
  listMessages,
  markStaleStreamingMessages,
  updateConversation,
  updateMessage,
} from "../lib/storage/conversations";
import { takePendingAction } from "../lib/storage/pending";
import { getSecretForProfile } from "../lib/storage/secrets";
import {
  extractPageContextFromTab,
  getPageMetaFromTab,
  getTargetTabId,
  PageAccessError,
} from "../lib/page/context";
import { createId, now } from "../lib/utils";
import type {
  ChatMessage,
  Conversation,
  PageContext,
  PendingAction,
  ProviderProfile,
  ReasoningEffort,
  SelectionAction,
} from "../types/chat";
import { useSettingsStore } from "./settings";

type ChatSurface = "sidepanel" | "chat";

type ChatState = {
  surface: ChatSurface;
  sourceTabId: number | null;
  canReadPage: boolean;
  initialized: boolean;
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: ChatMessage[];
  draft: string;
  selection: string;
  selectionAction: SelectionAction | null;
  pageContextEnabled: boolean;
  pageMeta: { title: string; url: string } | null;
  pageContextError: string | null;
  isStreaming: boolean;
  streamingMessageId: string | null;
  notice: string | null;
  focusNonce: number;
  initialize: (options: { surface: ChatSurface; sourceTabId?: number | null }) => Promise<void>;
  refreshConversations: () => Promise<void>;
  refreshActiveMessages: () => Promise<void>;
  newConversation: () => Promise<void>;
  selectConversation: (id: string) => Promise<void>;
  renameConversation: (id: string, title: string) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  setDraft: (draft: string) => void;
  setSelection: (selection: string, action?: SelectionAction | null) => void;
  clearSelection: () => void;
  setPageContextEnabled: (enabled: boolean) => Promise<void>;
  refreshPageMeta: () => Promise<void>;
  setModel: (profileId: string, model: string) => Promise<void>;
  setReasoning: (reasoning: ReasoningEffort) => Promise<void>;
  send: () => Promise<void>;
  retry: () => Promise<void>;
  stop: () => void;
  applyPendingAction: (action: PendingAction) => Promise<void>;
  clearNotice: () => void;
};

let activeAbort: AbortController | null = null;
let syncChannel: BroadcastChannel | null = null;
let syncInitialized = false;

function titleFromText(text: string): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  return normalized.slice(0, 48) || "New chat";
}

function noticeForPageError(error: unknown): string {
  if (error instanceof PageAccessError) {
    return error.code === "extraction" ? "errors.extractionFailed" : "errors.restrictedPage";
  }
  return "errors.restrictedPage";
}

function contextMeta(pageContext: PageContext | null, selection: string): ChatMessage["context"] {
  return {
    title: pageContext?.title,
    url: pageContext?.url,
    truncated: pageContext?.truncated,
    pageIncluded: Boolean(pageContext),
    selectionLength: selection ? selection.length : undefined,
  };
}

export const useChatStore = create<ChatState>((set, get) => {
  const ensureSync = () => {
    if (syncInitialized) return;
    syncInitialized = true;
    syncChannel = createSyncChannel();
    syncChannel?.addEventListener("message", (event: MessageEvent<SyncEvent>) => {
      const data = event.data;
      if (data.type === "conversations-changed") {
        void get().refreshConversations();
      } else if (
        data.type === "conversation-updated" &&
        data.id === get().activeConversationId &&
        !get().isStreaming
      ) {
        void get().refreshActiveMessages();
      }
    });
  };

  const resolveSelection = (): { profile: ProviderProfile; model: string } | null => {
    const settings = useSettingsStore.getState();
    return resolveActiveSelection(
      settings.profiles,
      settings.settings.activeProfileId,
      settings.settings.activeModel,
    );
  };

  const extractPageContext = async (): Promise<PageContext | null> => {
    const state = get();
    if (!state.pageContextEnabled) return null;
    const tabId = await getTargetTabId(state.sourceTabId);
    return extractPageContextFromTab(tabId, useSettingsStore.getState().settings.maxPageChars);
  };

  const runAssistant = async (args: {
    conversation: Conversation;
    history: ChatMessage[];
    userMessage: ChatMessage;
    pageContext: PageContext | null;
    selection: string;
    profile: ProviderProfile;
    model: string;
    reasoning: ReasoningEffort;
    apiKey: string;
    requestText?: string;
  }) => {
    const assistant: ChatMessage = {
      id: createId(),
      conversationId: args.conversation.id,
      role: "assistant",
      content: "",
      status: "streaming",
      createdAt: now(),
    };

    await addMessage(assistant);
    set((state) => ({
      messages: [...state.messages, assistant],
      isStreaming: true,
      streamingMessageId: assistant.id,
      notice: null,
    }));

    const controller = new AbortController();
    activeAbort = controller;
    let content = "";
    let reasoning = "";
    let usage: ChatMessage["usage"];
    let lastPersisted = 0;

    const updateLocal = (patch: Partial<ChatMessage>) => {
      if (patch.content !== undefined) content = patch.content;
      if (patch.reasoning !== undefined) reasoning = patch.reasoning;
      if (patch.usage !== undefined) usage = patch.usage;
      set((state) => ({
        messages: state.messages.map((message) =>
          message.id === assistant.id ? { ...message, ...patch } : message,
        ),
      }));

      const timestamp = Date.now();
      if (timestamp - lastPersisted > 750) {
        lastPersisted = timestamp;
        void updateMessage(assistant.id, {
          content,
          reasoning,
          usage,
          status: "streaming",
        }).catch(() => undefined);
      }
    };

    let finalStatus: ChatMessage["status"] = "complete";
    let errorMessage: string | undefined;
    let errorStatus: number | undefined;

    try {
      for await (const event of streamChat({
        profile: args.profile,
        apiKey: args.apiKey,
        history: args.history,
        userMessage: args.requestText
          ? { ...args.userMessage, content: args.requestText }
          : args.userMessage,
        modelId: args.model,
        reasoning: args.reasoning,
        pageContext: args.pageContext,
        selection: args.selection,
        signal: controller.signal,
      })) {
        if (event.type === "text") {
          content += event.delta;
          updateLocal({ content });
        } else if (event.type === "reasoning") {
          reasoning += event.delta;
          updateLocal({ reasoning });
        } else if (event.type === "usage") {
          usage = {
            promptTokens: event.promptTokens,
            completionTokens: event.completionTokens,
          };
          updateLocal({ usage });
        } else if (event.type === "done") {
          finalStatus = event.finishReason === "aborted" ? "stopped" : "complete";
          break;
        } else if (event.type === "error") {
          finalStatus = "error";
          errorMessage = event.message;
          errorStatus = event.status;
          break;
        }
      }

      if (finalStatus === "complete" && !content.trim()) {
        finalStatus = "error";
        errorMessage = "errors.noContent";
      }
    } catch (error) {
      if (isAbortError(error)) {
        finalStatus = "stopped";
      } else {
        const normalized = toChatApiError(error);
        finalStatus = "error";
        errorMessage = normalized.message;
        errorStatus = normalized.status;
      }
    } finally {
      activeAbort = null;
      await updateMessage(assistant.id, {
        content,
        reasoning: reasoning || undefined,
        usage,
        status: finalStatus,
        error: errorMessage,
        errorStatus,
      });
      set((state) => ({
        messages: state.messages.map((message) =>
          message.id === assistant.id
            ? {
                ...message,
                content,
                reasoning: reasoning || undefined,
                usage,
                status: finalStatus,
                error: errorMessage,
                errorStatus,
              }
            : message,
        ),
        isStreaming: false,
        streamingMessageId: null,
        notice: finalStatus === "error" ? "errors.requestFailed" : null,
      }));
      void get().refreshConversations();
    }
  };

  const preparePageContext = async (): Promise<PageContext | null> => {
    try {
      const context = await extractPageContext();
      if (context) {
        set({
          pageMeta: { title: context.title, url: context.url },
          pageContextError: null,
        });
      }
      return context;
    } catch (error) {
      set({ pageContextError: noticeForPageError(error), notice: noticeForPageError(error) });
      return null;
    }
  };

  const resolveCredential = async (profile: ProviderProfile): Promise<string | null> => {
    const secret = await getSecretForProfile(profile);
    if (!secret && profile.keyStorage === "session") {
      set({ notice: "errors.keyMissing" });
      return null;
    }
    return secret ?? "";
  };

  return {
    surface: "sidepanel",
    sourceTabId: null,
    canReadPage: true,
    initialized: false,
    conversations: [],
    activeConversationId: null,
    messages: [],
    draft: "",
    selection: "",
    selectionAction: null,
    pageContextEnabled: false,
    pageMeta: null,
    pageContextError: null,
    isStreaming: false,
    streamingMessageId: null,
    notice: null,
    focusNonce: 0,

    initialize: async ({ surface, sourceTabId = null }) => {
      if (get().initialized) return;
      ensureSync();
      await useSettingsStore.getState().initialize();
      await markStaleStreamingMessages();
      const conversations = await listConversations();
      set({
        surface,
        sourceTabId,
        canReadPage: surface === "sidepanel" || sourceTabId !== null,
        conversations,
        initialized: true,
      });

      const pending = await takePendingAction();
      if (pending) await get().applyPendingAction(pending);
    },

    refreshConversations: async () => {
      set({ conversations: await listConversations() });
    },

    refreshActiveMessages: async () => {
      const id = get().activeConversationId;
      if (!id) return;
      set({ messages: await listMessages(id) });
    },

    newConversation: async () => {
      get().stop();
      set({
        activeConversationId: null,
        messages: [],
        draft: "",
        selection: "",
        selectionAction: null,
        pageContextEnabled: false,
        pageMeta: null,
        pageContextError: null,
        notice: null,
      });
    },

    selectConversation: async (id) => {
      if (get().activeConversationId === id) return;
      get().stop();
      const [conversation, messages] = await Promise.all([getConversation(id), listMessages(id)]);
      if (!conversation) return;
      set({
        activeConversationId: id,
        messages,
        pageContextEnabled: conversation.pageContextEnabled,
        pageMeta: null,
        pageContextError: null,
        selection: "",
        selectionAction: null,
        notice: null,
      });
      const settingsStore = useSettingsStore.getState();
      if (conversation.profileId) {
        const profile = settingsStore.profiles.find(
          (item) => item.id === conversation.profileId,
        );
        if (profile) {
          const model =
            conversation.model && getProfileModels(profile).includes(conversation.model)
              ? conversation.model
              : profile.model;
          await settingsStore.setActiveModel(profile.id, model);
        }
      }
      if (conversation.reasoning) {
        await settingsStore.setReasoning(conversation.reasoning);
      }
      if (conversation.pageContextEnabled) void get().refreshPageMeta();
    },

    renameConversation: async (id, title) => {
      const nextTitle = title.trim();
      if (!nextTitle) return;
      await updateConversation(id, { title: nextTitle });
      set({ conversations: await listConversations() });
    },

    deleteConversation: async (id) => {
      await deleteConversationStorage(id);
      if (get().activeConversationId === id) {
        await get().newConversation();
      }
      set({ conversations: await listConversations() });
    },

    setDraft: (draft) => set({ draft }),

    setSelection: (selection, action = null) => {
      set({
        selection: selection.slice(0, 4_000),
        selectionAction: action,
        pageContextError: null,
      });
    },

    clearSelection: () => set({ selection: "", selectionAction: null }),

    setPageContextEnabled: async (enabled) => {
      if (!enabled) {
        set({ pageContextEnabled: false, pageContextError: null });
        const id = get().activeConversationId;
        if (id) await updateConversation(id, { pageContextEnabled: false });
        return;
      }
      if (!get().canReadPage) {
        set({ notice: "errors.restrictedPage" });
        return;
      }
      try {
        const tabId = await getTargetTabId(get().sourceTabId);
        const meta = await getPageMetaFromTab(tabId);
        set({ pageContextEnabled: true, pageMeta: meta, pageContextError: null });
        const id = get().activeConversationId;
        if (id) await updateConversation(id, { pageContextEnabled: true });
      } catch (error) {
        set({
          pageContextEnabled: false,
          pageMeta: null,
          pageContextError: noticeForPageError(error),
          notice: noticeForPageError(error),
        });
      }
    },

    refreshPageMeta: async () => {
      if (!get().canReadPage) return;
      try {
        const tabId = await getTargetTabId(get().sourceTabId);
        set({ pageMeta: await getPageMetaFromTab(tabId), pageContextError: null });
      } catch (error) {
        set({ pageMeta: null, pageContextError: noticeForPageError(error) });
      }
    },

    setModel: async (profileId, model) => {
      await useSettingsStore.getState().setActiveModel(profileId, model);
      const conversationId = get().activeConversationId;
      if (conversationId) {
        await updateConversation(conversationId, {
          profileId,
          model,
        });
        set({ conversations: await listConversations() });
      }
    },

    setReasoning: async (reasoning) => {
      await useSettingsStore.getState().setReasoning(reasoning);
      const conversationId = get().activeConversationId;
      if (conversationId) {
        await updateConversation(conversationId, { reasoning });
        set({ conversations: await listConversations() });
      }
    },

    send: async () => {
      const state = get();
      const text = state.draft.trim();
      if (!text || state.isStreaming) return;

      const activeSelection = resolveSelection();
      if (!activeSelection) {
        set({ notice: "chat.noProvider" });
        return;
      }
      const { profile, model } = activeSelection;
      const reasoning = useSettingsStore.getState().settings.reasoning;
      const apiKey = await resolveCredential(profile);
      if (apiKey === null) return;

      const pageContext = await preparePageContext();
      if (state.pageContextEnabled && !pageContext) return;
      const resolved = resolvePrompt(text, { page: pageContext, selection: state.selection });
      if (resolved.missing.length > 0) {
        set({ notice: "errors.missingVariable" });
        return;
      }
      const usesPageVariable = /\{\{page\}\}/.test(text);
      const usesSelectionVariable = /\{\{selection\}\}/.test(text);

      let conversation = state.activeConversationId
        ? await getConversation(state.activeConversationId)
        : undefined;
      if (!conversation) {
        conversation = await createConversation({
          title: titleFromText(text),
          profileId: profile.id,
          model,
          reasoning,
          pageContextEnabled: state.pageContextEnabled,
        });
        set({ activeConversationId: conversation.id, conversations: await listConversations() });
      } else if (
        conversation.profileId !== profile.id ||
        conversation.model !== model ||
        conversation.reasoning !== reasoning
      ) {
        conversation =
          (await updateConversation(conversation.id, {
            profileId: profile.id,
            model,
            reasoning,
          })) ?? conversation;
      }

      const history = state.activeConversationId ? state.messages : [];
      const selection = state.selection;
      const userMessage: ChatMessage = {
        id: createId(),
        conversationId: conversation.id,
        role: "user",
        content: text,
        status: "complete",
        createdAt: now(),
        context: contextMeta(pageContext, selection),
      };
      await addMessage(userMessage);
      set({
        messages: [...history, userMessage],
        draft: "",
        selection: "",
        selectionAction: null,
        notice: null,
      });

      await runAssistant({
        conversation,
        history,
        userMessage,
        pageContext: usesPageVariable ? null : pageContext,
        selection: usesSelectionVariable ? "" : selection,
        profile,
        model,
        reasoning,
        apiKey,
        requestText: resolved.text,
      });
    },

    retry: async () => {
      const state = get();
      if (state.isStreaming) return;
      const failed = [...state.messages]
        .reverse()
        .find(
          (message) =>
            message.role === "assistant" &&
            (message.status === "error" || message.status === "stopped"),
        );
      if (!failed) return;
      const failedIndex = state.messages.findIndex((message) => message.id === failed.id);
      let userIndex = failedIndex - 1;
      while (userIndex >= 0 && state.messages[userIndex]?.role !== "user") userIndex -= 1;
      const userMessage = state.messages[userIndex];
      const conversation = state.activeConversationId
        ? await getConversation(state.activeConversationId)
        : undefined;
      if (!userMessage || !conversation) return;

      const selection = resolveSelection();
      if (!selection) {
        set({ notice: "chat.noProvider" });
        return;
      }
      const settings = useSettingsStore.getState();
      const profile =
        (conversation.profileId
          ? settings.profiles.find((item) => item.id === conversation.profileId)
          : null) ?? selection.profile;
      const model = conversation.model ?? selection.model;
      const reasoning = conversation.reasoning ?? settings.settings.reasoning;
      const apiKey = await resolveCredential(profile);
      if (apiKey === null) return;
      const pageContext = await preparePageContext();
      if (conversation.pageContextEnabled && !pageContext) return;
      const resolved = resolvePrompt(userMessage.content, { page: pageContext, selection: "" });
      if (resolved.missing.length > 0) {
        set({ notice: "errors.missingVariable" });
        return;
      }
      const usesPageVariable = /\{\{page\}\}/.test(userMessage.content);

      await deleteMessage(failed.id);
      set({ messages: state.messages.filter((message) => message.id !== failed.id) });
      await runAssistant({
        conversation,
        history: state.messages.slice(0, userIndex),
        userMessage,
        pageContext: usesPageVariable ? null : pageContext,
        selection: "",
        profile,
        model,
        reasoning,
        apiKey,
        requestText: resolved.text,
      });
    },

    stop: () => {
      activeAbort?.abort();
    },

    applyPendingAction: async (action) => {
      const language = useSettingsStore.getState().settings.language;
      if (action.kind === "selection" && action.selection) {
        set({
          selection: action.selection.slice(0, 4_000),
          selectionAction: action.action,
          draft: selectionPrompt(action.action, language),
          pageMeta: action.page,
          focusNonce: get().focusNonce + 1,
          notice: null,
        });
      } else {
        set({
          pageContextEnabled: true,
          pageMeta: action.page,
          draft: pagePrompt(language),
          focusNonce: get().focusNonce + 1,
          notice: null,
        });
        void get().refreshPageMeta();
      }
    },

    clearNotice: () => set({ notice: null }),
  };
});

