import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { telemetryWebsiteId, trackTelemetry } from "../lib/telemetry";
import {
  History,
  Maximize2,
  MessageSquarePlus,
  PanelRight,
  Settings,
} from "lucide-react";
import { toast } from "sonner";
import { pendingActionStorageKey } from "../lib/storage/pending";
import { openSettingsPage } from "../lib/open-settings";
import { openContentSidePanel } from "../lib/contentPanel";
import {
  openPreparedSidePanelForTab,
  openSidePanelForTab,
  usesInPageSidePanel,
} from "../lib/sidepanel";
import { useChatStore } from "../stores/chat";
import { useSettingsStore } from "../stores/settings";
import { BrandMark } from "../components/ui/brand-mark";
import { Button } from "../components/ui/button";
import { Spinner } from "../components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "../components/ui/tooltip";
import { Composer } from "../components/chat/Composer";
import { EmptyState } from "../components/chat/EmptyState";
import { HistoryDrawer } from "../components/chat/HistoryDrawer";
import { MessageItem } from "../components/chat/MessageItem";

export function ChatApp({
  surface,
  sourceTabId = null,
  consumerId,
}: {
  surface: "sidepanel" | "chat";
  sourceTabId?: number | null;
  consumerId: string;
}) {
  const { t } = useTranslation();
  const initialized = useChatStore((state) => state.initialized);
  const initialize = useChatStore((state) => state.initialize);
  const messages = useChatStore((state) => state.messages);
  const activeConversationId = useChatStore((state) => state.activeConversationId);
  const conversations = useChatStore((state) => state.conversations);
  const notice = useChatStore((state) => state.notice);
  const clearNotice = useChatStore((state) => state.clearNotice);
  const newConversation = useChatStore((state) => state.newConversation);
  const retry = useChatStore((state) => state.retry);
  const consumePendingAction = useChatStore((state) => state.consumePendingAction);
  const flushTabSession = useChatStore((state) => state.flushTabSession);
  const refreshProfiles = useSettingsStore((state) => state.refreshProfiles);
  const refreshPrompts = useSettingsStore((state) => state.refreshPrompts);
  const [historyOpen, setHistoryOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const atBottomRef = useRef(true);
  const previousCountRef = useRef(0);
  const viewTracked = useRef(false);

  useEffect(() => {
    if (!telemetryWebsiteId || !initialized || viewTracked.current) return;
    let inView = window === window.top;
    const trackVisibleView = () => {
      if (!inView || document.visibilityState !== "visible" || viewTracked.current) return;
      viewTracked.current = true;
      void trackTelemetry({ kind: "pageview", surface });
    };
    const observer = inView ? null : new IntersectionObserver(([entry]) => {
      inView = entry?.isIntersecting === true;
      trackVisibleView();
    });
    observer?.observe(document.documentElement);
    trackVisibleView();
    document.addEventListener("visibilitychange", trackVisibleView);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", trackVisibleView);
    };
  }, [initialized, surface]);

  const title =
    conversations.find((conversation) => conversation.id === activeConversationId)?.title ??
    t("appName");
  const lastContent = messages.at(-1)?.content ?? "";

  useEffect(() => {
    void initialize({ surface, sourceTabId, consumerId });
  }, [consumerId, initialize, sourceTabId, surface]);

  useEffect(() => {
    if (!notice) return;
    toast.error(t(notice));
    clearNotice();
  }, [clearNotice, notice, t]);

  useEffect(() => {
    const onStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName === "local") {
        if (changes.profiles || changes.settings) void refreshProfiles();
        if (changes.customPrompts) void refreshPrompts();
      }
      if (
        areaName === "session" &&
        changes[pendingActionStorageKey(consumerId)]?.newValue
      ) {
        void consumePendingAction();
      }
    };
    chrome.storage.onChanged.addListener(onStorageChange);
    return () => {
      chrome.storage.onChanged.removeListener(onStorageChange);
    };
  }, [consumePendingAction, consumerId, refreshProfiles, refreshPrompts]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushTabSession();
    };
    const onPageHide = () => flushTabSession();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      flushTabSession();
    };
  }, [flushTabSession]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const grew = messages.length > previousCountRef.current;
    previousCountRef.current = messages.length;
    if (grew || atBottomRef.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [messages.length, lastContent]);

  const openSettings = () => {
    void openSettingsPage();
  };

  const resolveTargetTabId = async () =>
    sourceTabId ??
    (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id;

  const openFullPage = async () => {
    const targetTabId = await resolveTargetTabId();
    try {
      await chrome.runtime.sendMessage({
        type: "OPEN_CHAT_WINDOW",
        sourceTabId: targetTabId ?? null,
      });
    } catch {
      const suffix = targetTabId ? `?sourceTabId=${targetTabId}` : "";
      await chrome.tabs.create({
        url: chrome.runtime.getURL(`chat.html${suffix}`),
      });
    }
  };

  const openSidebar = async () => {
    try {
      const targetTabId = await resolveTargetTabId();
      if (!targetTabId) throw new Error("No target tab");
      if (usesInPageSidePanel() && (await openContentSidePanel(targetTabId))) {
        if (sourceTabId) await chrome.tabs.update(sourceTabId, { active: true });
        return;
      }
      try {
        await openPreparedSidePanelForTab(targetTabId);
      } catch {
        await openSidePanelForTab(targetTabId);
      }
      if (sourceTabId) await chrome.tabs.update(sourceTabId, { active: true });
    } catch {
      toast.error(t("errors.requestFailed"));
    }
  };

  if (!initialized) {
    return (
      <div className="grid h-dvh place-items-center bg-white text-slate-500 dark:bg-slate-950 dark:text-slate-400">
        <div className="flex items-center gap-2 text-sm">
          <Spinner />
          {t("loading")}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="shrink-0 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex w-full max-w-4xl items-center gap-2 px-3 py-2.5">
          <BrandMark className="size-8 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{title}</p>
            <p className="truncate text-[11px] text-slate-400">{t("tagline")}</p>
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" onClick={() => void newConversation()}>
                <MessageSquarePlus className="size-4" />
                <span className="sr-only">{t("newChat")}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("newChat")}</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" onClick={() => setHistoryOpen(true)}>
                <History className="size-4" />
                <span className="sr-only">{t("history")}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("history")}</TooltipContent>
          </Tooltip>

          {surface === "sidepanel" ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={() => void openFullPage()}>
                  <Maximize2 className="size-4" />
                  <span className="sr-only">{t("openFullPage")}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>{t("openFullPage")}</TooltipContent>
            </Tooltip>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={() => void openSidebar()}>
                  <PanelRight className="size-4" />
                  <span className="sr-only">{t("openSidebar")}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>{t("openSidebar")}</TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" onClick={openSettings}>
                <Settings className="size-4" />
                <span className="sr-only">{t("settingsLabel")}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("settingsLabel")}</TooltipContent>
          </Tooltip>
        </div>
      </header>

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto"
        onScroll={(event) => {
          const element = event.currentTarget;
          atBottomRef.current =
            element.scrollHeight - element.scrollTop - element.clientHeight < 80;
        }}
      >
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-3 py-4">
          {messages.length === 0 ? (
            <EmptyState />
          ) : (
            messages.map((message) => (
              <MessageItem
                key={message.id}
                message={message}
                onRetry={() => void retry()}
              />
            ))
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-4xl">
        <Composer />
      </div>

      <HistoryDrawer open={historyOpen} onOpenChange={setHistoryOpen} />
    </div>
  );
}

