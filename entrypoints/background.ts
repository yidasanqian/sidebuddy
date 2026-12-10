import { registerTelemetry } from "../src/lib/telemetry-background";
import { createId } from "../src/lib/utils";
import { STORAGE_KEYS } from "../src/lib/constants";
import {
  loadChatWindowBounds,
  openChatWindowWithBounds,
  saveChatWindowBounds,
  type ChatWindowBounds,
} from "../src/lib/chatWindow";
import {
  clearPendingAction,
  clearPendingActionsForTab,
  setPendingAction,
} from "../src/lib/storage/pending";
import { markStaleStreamingMessages } from "../src/lib/storage/conversations";
import { getSettings } from "../src/lib/storage/settings";
import {
  chatConsumerId,
  configureSidePanelMode,
  openPreparedSidePanelForTab,
  openSidePanelForTab,
  prepareSidePanelForTab,
  sidePanelConsumerIdForTab,
  supportsProgrammaticSidePanelOpen,
  supportsSidePanelClose,
  usesInPageSidePanel,
} from "../src/lib/sidepanel";
import {
  clearTabChatSessions,
  deleteTabChatSession,
  migrateTabChatSession,
} from "../src/lib/storage/tabSessions";
import {
  openContentSidePanel,
  toggleContentSidePanel,
} from "../src/lib/contentPanel";
import {
  isGetTabContextMessage,
  isOpenWithPageMessage,
  isOpenWithSelectionMessage,
  isOpenChatWindowMessage,
} from "../src/lib/messages";
import type { PendingAction, SelectionAction } from "../src/types/chat";

const SELECTION_MENU = "sidebuddy-selection";
const PAGE_MENU = "sidebuddy-page";
let followTabMode: boolean | null = null;
let openPanelTabs = new Set<number>();
let openPanelWindows = new Set<number>();
let openStateLoaded = false;
let openStatePromise: Promise<void> | null = null;
let openStateSave: Promise<void> = Promise.resolve();

async function ensureOpenStateLoaded(): Promise<void> {
  if (openStateLoaded) return;
  if (!openStatePromise) {
    openStatePromise = chrome.storage.session
      .get(STORAGE_KEYS.sidePanelOpenState)
      .then((stored) => {
        const state = stored[STORAGE_KEYS.sidePanelOpenState] as
          | { tabs?: unknown; windows?: unknown }
          | undefined;
        if (Array.isArray(state?.tabs)) {
          openPanelTabs = new Set(
            state.tabs.filter(
              (tabId): tabId is number =>
                typeof tabId === "number" && Number.isInteger(tabId),
            ),
          );
        }
        if (Array.isArray(state?.windows)) {
          openPanelWindows = new Set(
            state.windows.filter(
              (windowId): windowId is number =>
                typeof windowId === "number" && Number.isInteger(windowId),
            ),
          );
        }
        openStateLoaded = true;
      })
      .catch(() => {
        openStateLoaded = true;
      });
  }
  await openStatePromise;
}

function persistOpenState(): void {
  const state = {
    tabs: [...openPanelTabs],
    windows: [...openPanelWindows],
  };
  openStateSave = openStateSave
    .then(() =>
      chrome.storage.session.set({
        [STORAGE_KEYS.sidePanelOpenState]: state,
      }),
    )
    .catch(() => undefined);
}

function markPanelOpened(tabId: number | null, windowId: number): void {
  if (tabId === null) {
    openPanelWindows.add(windowId);
  } else {
    openPanelTabs.add(tabId);
  }
  persistOpenState();
}

function markPanelClosed(tabId: number | null, windowId: number): void {
  if (tabId === null) {
    openPanelWindows.delete(windowId);
  } else {
    openPanelTabs.delete(tabId);
  }
  persistOpenState();
}

let chatWindowIds = new Set<number>();
let chatWindowIdsLoaded = false;
let chatWindowIdsPromise: Promise<void> | null = null;
let chatWindowBoundsTimer: ReturnType<typeof setTimeout> | null = null;
let pendingChatWindowBounds: ChatWindowBounds | null = null;

async function ensureChatWindowIdsLoaded(): Promise<void> {
  if (chatWindowIdsLoaded) return;
  if (!chatWindowIdsPromise) {
    chatWindowIdsPromise = chrome.storage.session
      .get(STORAGE_KEYS.chatWindowIds)
      .then((stored) => {
        const ids = stored[STORAGE_KEYS.chatWindowIds];
        if (Array.isArray(ids)) {
          chatWindowIds = new Set(
            ids.filter(
              (windowId): windowId is number =>
                typeof windowId === "number" && Number.isInteger(windowId),
            ),
          );
        }
        chatWindowIdsLoaded = true;
      })
      .catch(() => {
        chatWindowIdsLoaded = true;
      });
  }
  await chatWindowIdsPromise;
}

function persistChatWindowIds(): void {
  void chrome.storage.session.set({
    [STORAGE_KEYS.chatWindowIds]: [...chatWindowIds],
  });
}

async function trackChatWindow(windowId: number): Promise<void> {
  await ensureChatWindowIdsLoaded();
  chatWindowIds.add(windowId);
  persistChatWindowIds();
}

function scheduleChatWindowBoundsSave(updatedWindow: chrome.windows.Window): void {
  if (updatedWindow.id === undefined) return;
  if (updatedWindow.state && updatedWindow.state !== "normal") return;
  if (!updatedWindow.width || !updatedWindow.height) return;
  pendingChatWindowBounds = {
    width: updatedWindow.width,
    height: updatedWindow.height,
  };
  if (chatWindowBoundsTimer !== null) return;
  chatWindowBoundsTimer = setTimeout(() => {
    chatWindowBoundsTimer = null;
    const bounds = pendingChatWindowBounds;
    pendingChatWindowBounds = null;
    if (bounds) void saveChatWindowBounds(bounds);
  }, 250);
}

async function openChatWindow(sourceTabId: number | null): Promise<void> {
  const bounds = await loadChatWindowBounds();
  const params = new URLSearchParams();
  if (sourceTabId !== null) params.set("sourceTabId", String(sourceTabId));
  const suffix = params.size > 0 ? `?${params.toString()}` : "";
  const windowId = await openChatWindowWithBounds(
    chrome.runtime.getURL(`chat.html${suffix}`),
    bounds,
  );
  if (windowId !== undefined) await trackChatWindow(windowId);
}

async function resolveFollowTabMode(): Promise<boolean> {
  if (followTabMode === null) {
    followTabMode = (await getSettings()).sidePanelFollowTab;
  }
  return followTabMode;
}

async function prepareAllTabsForSidePanel(): Promise<void> {
  const tabs = await chrome.tabs.query({});
  await Promise.allSettled(
    tabs.map((tab) =>
      tab.id === undefined
        ? Promise.resolve()
        : prepareSidePanelForTab(tab.id, true),
    ),
  );
}

async function configureSidePanel(closeGlobalPanel = false): Promise<void> {
  try {
    followTabMode = await configureSidePanelMode(closeGlobalPanel);
    if (followTabMode && !usesInPageSidePanel()) {
      await prepareAllTabsForSidePanel();
    }
  } catch (error) {
    console.warn("SideBuddy: unable to configure the side panel", error);
  }
}

function createMenus(): void {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: SELECTION_MENU,
      title: "SideBuddy",
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: `${SELECTION_MENU}-ask`,
      parentId: SELECTION_MENU,
      title: "Ask SideBuddy",
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: `${SELECTION_MENU}-translate`,
      parentId: SELECTION_MENU,
      title: "Translate selection",
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: `${SELECTION_MENU}-summarize`,
      parentId: SELECTION_MENU,
      title: "Summarize selection",
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: PAGE_MENU,
      title: "Summarize this page with SideBuddy",
      contexts: ["page"],
    });
  });
}

function openChatFallback(
  tabId: number,
  consumerId?: string,
): Promise<chrome.tabs.Tab> {
  const params = new URLSearchParams({ sourceTabId: String(tabId) });
  if (consumerId) params.set("consumerId", consumerId);
  return chrome.tabs.create({
    url: chrome.runtime.getURL(`chat.html?${params.toString()}`),
  });
}

async function trackOpenedPanel(
  tabId: number,
  windowId: number,
): Promise<void> {
  await ensureOpenStateLoaded();
  const followTab = await resolveFollowTabMode();
  markPanelOpened(followTab ? tabId : null, windowId);
}

async function openSidebar(
  tabId: number,
  windowId: number,
): Promise<boolean> {
  if (
    (await resolveFollowTabMode()) &&
    usesInPageSidePanel() &&
    (await openContentSidePanel(tabId))
  ) {
    return true;
  }
  try {
    await openPreparedSidePanelForTab(tabId);
    await trackOpenedPanel(tabId, windowId);
    return true;
  } catch {
    try {
      await openSidePanelForTab(tabId);
      await trackOpenedPanel(tabId, windowId);
      return true;
    } catch {
      return false;
    }
  }
}

async function openSidebarWithFallback(
  tabId: number,
  windowId: number,
): Promise<void> {
  if (await openSidebar(tabId, windowId)) return;
  await openChatFallback(tabId);
}

async function toggleSidebarWithFallback(
  tabId: number,
  windowId: number,
): Promise<void> {
  const followTab = await resolveFollowTabMode();
  if (followTab && usesInPageSidePanel()) {
    const contentPanelOpen = await toggleContentSidePanel(tabId);
    if (contentPanelOpen !== null) return;
  }

  if (openStateLoaded && supportsSidePanelClose()) {
    if (followTab !== false && openPanelTabs.has(tabId)) {
      markPanelClosed(tabId, windowId);
      void chrome.sidePanel.close({ tabId }).catch(() => undefined);
      return;
    } else if (followTab !== true && openPanelWindows.has(windowId)) {
      markPanelClosed(null, windowId);
      void chrome.sidePanel.close({ windowId }).catch(() => undefined);
      return;
    }
  }

  await openSidebarWithFallback(tabId, windowId);
}

function toggleNativeSidePanelFromGesture(
  tabId: number,
  windowId: number,
): void {
  const followTab = followTabMode ?? true;
  const panelIsOpen = followTab
    ? openPanelTabs.has(tabId)
    : openPanelWindows.has(windowId);

  if (openStateLoaded && panelIsOpen && supportsSidePanelClose()) {
    markPanelClosed(followTab ? tabId : null, windowId);
    void chrome.sidePanel
      .close(followTab ? { tabId } : { windowId })
      .catch(() => undefined);
    return;
  }

  // Keep this call in the content-script message's user-gesture turn. Awaiting
  // settings or tab preparation first makes Chrome reject sidePanel.open().
  const opening = followTab
    ? chrome.sidePanel.open({ tabId })
    : chrome.sidePanel.open({ windowId });
  void opening.then(() => trackOpenedPanel(tabId, windowId)).catch((error) => {
    console.warn("SideBuddy: unable to open the native side panel", error);
  });
}

async function openWithPending(
  tab: chrome.tabs.Tab,
  action: PendingAction,
): Promise<void> {
  if (tab.id === undefined) return;

  let consumerId: string | null = null;
  try {
    const settings = await getSettings();
    consumerId = sidePanelConsumerIdForTab(
      tab.id,
      tab.windowId,
      settings,
    );
    await setPendingAction(consumerId, action);
    if (await openSidebar(tab.id, tab.windowId)) return;
    await clearPendingAction(consumerId);
  } catch (error) {
    if (consumerId) await clearPendingAction(consumerId).catch(() => undefined);
    console.warn("SideBuddy: unable to open the side panel", error);
  }

  const fallbackConsumerId = chatConsumerId(createId());
  await setPendingAction(fallbackConsumerId, action);
  await openChatFallback(tab.id, fallbackConsumerId);
}

async function createPendingFromTab(
  tab: chrome.tabs.Tab,
  input: {
    kind: PendingAction["kind"];
    action: SelectionAction;
    selection?: string;
    page?: { title: string; url: string };
  },
): Promise<PendingAction> {
  return {
    id: createId(),
    tabId: tab.id ?? -1,
    windowId: tab.windowId,
    kind: input.kind,
    action: input.action,
    selection: input.selection,
    page: input.page ?? {
      title: tab.title ?? "",
      url: tab.url ?? "",
    },
    createdAt: Date.now(),
  };
}

export default defineBackground(() => {
  registerTelemetry();
  void configureSidePanel();
  void ensureOpenStateLoaded();
  void ensureChatWindowIdsLoaded();

  chrome.sidePanel.onOpened?.addListener((info) => {
    void ensureOpenStateLoaded().then(() => {
      markPanelOpened(info.tabId ?? null, info.windowId);
    });
  });
  chrome.sidePanel.onClosed?.addListener((info) => {
    void ensureOpenStateLoaded().then(() => {
      markPanelClosed(info.tabId ?? null, info.windowId);
    });
  });

  chrome.runtime.onInstalled.addListener((details) => {
    createMenus();
    void configureSidePanel();
    void markStaleStreamingMessages();
    if (details.reason === "install") {
      void clearTabChatSessions();
      void chrome.tabs.create({ url: chrome.runtime.getURL("options.html") });
    }
  });

  chrome.runtime.onStartup.addListener(() => {
    void configureSidePanel();
    createMenus();
    void clearTabChatSessions();
    void markStaleStreamingMessages();
  });

  chrome.commands.onCommand.addListener((command) => {
    if (command !== "open-sidebar") return;
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      if (tab?.id === undefined) return;
      void toggleSidebarWithFallback(tab.id, tab.windowId);
    });
  });

  chrome.action.onClicked.addListener((tab) => {
    if (tab.id === undefined) return;
    void toggleSidebarWithFallback(tab.id, tab.windowId);
  });

  chrome.tabs.onCreated.addListener((tab) => {
    if (
      tab.id !== undefined &&
      followTabMode === true &&
      !usesInPageSidePanel()
    ) {
      void prepareSidePanelForTab(tab.id, true);
    }
  });

  chrome.tabs.onActivated.addListener(({ tabId }) => {
    if (followTabMode === true && !usesInPageSidePanel()) {
      void prepareSidePanelForTab(tabId, true);
    }
  });

  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (!tab || tab.id === undefined) return;
    if (info.menuItemId === `${SELECTION_MENU}-ask`) {
      void createPendingFromTab(tab, {
        kind: "selection",
        action: "ask",
        selection: info.selectionText ?? "",
      }).then((action) => openWithPending(tab, action));
      return;
    }
    if (info.menuItemId === `${SELECTION_MENU}-translate`) {
      void createPendingFromTab(tab, {
        kind: "selection",
        action: "translate",
        selection: info.selectionText ?? "",
      }).then((action) => openWithPending(tab, action));
      return;
    }
    if (info.menuItemId === `${SELECTION_MENU}-summarize`) {
      void createPendingFromTab(tab, {
        kind: "selection",
        action: "summarize",
        selection: info.selectionText ?? "",
      }).then((action) => openWithPending(tab, action));
      return;
    }
    if (info.menuItemId === PAGE_MENU) {
      void createPendingFromTab(tab, { kind: "page", action: "summarize" }).then((action) =>
        openWithPending(tab, action),
      );
    }
  });

  chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    if (isGetTabContextMessage(message)) {
      sendResponse({
        tabId: sender.tab?.id ?? null,
        windowId: sender.tab?.windowId ?? null,
      });
      return;
    }

    if (isOpenChatWindowMessage(message)) {
      void openChatWindow(message.sourceTabId).catch((error) => {
        console.warn("SideBuddy: unable to open the chat window", error);
      });
      return;
    }

    if (isOpenWithSelectionMessage(message)) {
      const tab = sender.tab;
      if (!tab || tab.id === undefined) return;
      void createPendingFromTab(tab, {
        kind: "selection",
        action: message.action,
        selection: message.selection,
        page: message.page,
      }).then((action) => openWithPending(tab, action));
      return;
    }

    if (isOpenWithPageMessage(message)) {
      const tab = sender.tab;
      if (!tab || tab.id === undefined) return;
      if (!usesInPageSidePanel() && supportsProgrammaticSidePanelOpen()) {
        toggleNativeSidePanelFromGesture(tab.id, tab.windowId);
        return;
      }
      void toggleSidebarWithFallback(tab.id, tab.windowId);
    }
  });

  chrome.tabs.onRemoved.addListener((tabId) => {
    void ensureOpenStateLoaded().then(() => {
      if (openPanelTabs.delete(tabId)) persistOpenState();
    });
    void deleteTabChatSession(tabId);
    void clearPendingActionsForTab(tabId);
    void markStaleStreamingMessages(`sidepanel:tab:${tabId}`);
    void markStaleStreamingMessages(`chat:tab:${tabId}`);
  });

  chrome.tabs.onReplaced.addListener((addedTabId, removedTabId) => {
    void ensureOpenStateLoaded().then(() => {
      if (openPanelTabs.delete(removedTabId)) persistOpenState();
    });
    void migrateTabChatSession(removedTabId, addedTabId);
    void clearPendingActionsForTab(removedTabId);
    void markStaleStreamingMessages(`sidepanel:tab:${removedTabId}`);
    void markStaleStreamingMessages(`chat:tab:${removedTabId}`);
    if (followTabMode === true && !usesInPageSidePanel()) {
      void prepareSidePanelForTab(addedTabId, true);
    }
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes.settings) return;
    const previous = changes.settings.oldValue as
      | { sidePanelFollowTab?: boolean }
      | undefined;
    const next = changes.settings.newValue as
      | { sidePanelFollowTab?: boolean }
      | undefined;
    if (previous?.sidePanelFollowTab !== next?.sidePanelFollowTab) {
      void configureSidePanel(true);
    }
  });

  chrome.windows.onRemoved.addListener((windowId) => {
    void ensureOpenStateLoaded().then(() => {
      if (openPanelWindows.delete(windowId)) persistOpenState();
    });
    void ensureChatWindowIdsLoaded().then(() => {
      if (chatWindowIds.delete(windowId)) persistChatWindowIds();
    });
  });

  chrome.windows.onBoundsChanged.addListener((updatedWindow) => {
    void ensureChatWindowIdsLoaded().then(() => {
      if (
        updatedWindow.id !== undefined &&
        chatWindowIds.has(updatedWindow.id)
      ) {
        scheduleChatWindowBoundsSave(updatedWindow);
      }
    });
  });
});

