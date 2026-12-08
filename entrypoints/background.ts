import { createId } from "../src/lib/utils";
import { setPendingAction } from "../src/lib/storage/pending";
import {
  isOpenWithPageMessage,
  isOpenWithSelectionMessage,
  type BackgroundToUiMessage,
} from "../src/lib/messages";
import type { PendingAction, SelectionAction } from "../src/types/chat";

const SELECTION_MENU = "sidebuddy-selection";
const PAGE_MENU = "sidebuddy-page";

async function configureSidePanel(): Promise<void> {
  try {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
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

function openChatFallback(tabId: number): Promise<chrome.tabs.Tab> {
  return chrome.tabs.create({
    url: chrome.runtime.getURL(`chat.html?sourceTabId=${tabId}`),
  });
}

async function openSidebar(tabId: number): Promise<void> {
  try {
    await chrome.sidePanel.open({ tabId });
  } catch {
    await openChatFallback(tabId);
  }
}

async function broadcastPending(action: PendingAction): Promise<void> {
  await setPendingAction(action);
  const message: BackgroundToUiMessage = { type: "PENDING_ACTION", payload: action };
  try {
    await chrome.runtime.sendMessage(message);
  } catch {
    // The side panel may not be open yet. It will read the session value on mount.
  }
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

async function openWithPending(tab: chrome.tabs.Tab, action: PendingAction): Promise<void> {
  await broadcastPending(action);
  if (tab.id !== undefined) await openSidebar(tab.id);
}

export default defineBackground(() => {
  void configureSidePanel();

  chrome.runtime.onInstalled.addListener((details) => {
    createMenus();
    void configureSidePanel();
    if (details.reason === "install") {
      void chrome.tabs.create({ url: chrome.runtime.getURL("options.html") });
    }
  });

  chrome.runtime.onStartup.addListener(() => {
    void configureSidePanel();
    createMenus();
  });

  chrome.commands.onCommand.addListener((command) => {
    if (command !== "open-sidebar") return;
    void chrome.tabs.query({ active: true, currentWindow: true }).then(async ([tab]) => {
      if (tab?.id !== undefined) await openSidebar(tab.id);
    });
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

  chrome.runtime.onMessage.addListener((message: unknown, sender) => {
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
      void openSidebar(tab.id);
    }
  });
});

