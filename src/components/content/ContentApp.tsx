import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useTranslation } from "react-i18next";
import i18n from "../../lib/i18n";
import { STORAGE_KEYS } from "../../lib/constants";
import {
  DEFAULT_LAUNCHER_GEOMETRY,
  clampLauncherTop,
  defaultLauncherPosition,
  launcherRect,
  normalizeLauncherPosition,
  sideForClientX,
  type LauncherPosition,
} from "../../lib/launcher";
import { getSettings } from "../../lib/storage/settings";
import {
  DEFAULT_SIDE_PANEL_WIDTH,
  loadSidePanelWidth,
  normalizePreferredSidePanelWidth,
  normalizeSidePanelWidth,
  saveSidePanelWidth,
} from "../../lib/sidePanelWidth";
import {
  applySidePanelPageSpace,
  clearSidePanelPageSpace,
} from "../../lib/sidePanelSpace";
import {
  isOpenSidePanelMessage,
  isToggleSidePanelMessage,
  type SidePanelContentResponse,
} from "../../lib/messages";
import { usesInPageSidePanel } from "../../lib/sidepanel";
import { BrandGlyph, BrandMark } from "../ui/brand-mark";
import { SidePanelFrame } from "./SidePanelFrame";
import type { AppSettings, SelectionAction } from "../../types/chat";

type Position = { left: number; top: number };
type SelectionState = {
  text: string;
  left: number;
  top: number;
  placement: "above" | "below";
};

function saveLauncherPosition(position: LauncherPosition): void {
  void chrome.storage.local.set({
    [STORAGE_KEYS.floatingPosition]: position,
  });
}

function SelectionToolbar({
  selection,
  onDone,
}: {
  selection: SelectionState;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const actions: SelectionAction[] = ["ask", "translate", "summarize", "rewrite", "explain"];

  const run = (action: SelectionAction) => {
    void chrome.runtime.sendMessage({
      type: "OPEN_WITH_SELECTION",
      selection: selection.text,
      action,
      page: { title: document.title, url: location.href },
    });
    onDone();
  };

  return (
    <div
      data-sidebuddy-toolbar
      className="fixed z-[2147483647] flex max-w-[calc(100vw-16px)] flex-wrap items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900"
      style={{
        position: "fixed",
        left: selection.left,
        top: selection.top,
        zIndex: 2147483647,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        transform: selection.placement === "above" ? "translateY(-100%)" : undefined,
      }}
      onMouseDown={(event) => event.preventDefault()}
    >
      <span
        className="grid size-6 shrink-0 place-items-center"
        title={t("appName")}
        aria-label={t("appName")}
        role="img"
      >
        <BrandMark className="size-6" />
      </span>
      <span className="mx-1 h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
      {actions.map((action) => (
        <button
          key={action}
          type="button"
          className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          onClick={() => run(action)}
        >
          {t(`selection.${action}`)}
        </button>
      ))}
    </div>
  );
}

function DockLauncher({
  onOpen,
  rightInset,
}: {
  onOpen: () => void;
  rightInset: number;
}) {
  const { t } = useTranslation();
  const [position, setPosition] = useState<LauncherPosition>(() =>
    defaultLauncherPosition(window.innerHeight),
  );
  const [dragPosition, setDragPosition] = useState<Position | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startLeft: number;
    startTop: number;
    moved: boolean;
  } | null>(null);
  const viewportWidth = Math.max(0, window.innerWidth - rightInset);

  useEffect(() => {
    let active = true;
    void chrome.storage.local
      .get(STORAGE_KEYS.floatingPosition)
      .then((stored) => {
        if (!active) return;
        setPosition(
          normalizeLauncherPosition(
            stored[STORAGE_KEYS.floatingPosition],
            window.innerWidth,
            window.innerHeight,
          ),
        );
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onResize = () =>
      setPosition((current) => ({
        side: current.side,
        top: clampLauncherTop(current.top, window.innerHeight),
      }));
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
    };
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = event.currentTarget.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startLeft: rect.left,
      startTop: rect.top,
      moved: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) drag.moved = true;
    if (!drag.moved) return;
    const geometry = DEFAULT_LAUNCHER_GEOMETRY;
    const maxLeft = Math.max(0, viewportWidth - geometry.width);
    const maxTop = Math.max(
      geometry.margin,
      window.innerHeight - geometry.height - geometry.margin,
    );
    setDragPosition({
      left: Math.min(Math.max(0, drag.startLeft + dx), maxLeft),
      top: Math.min(Math.max(geometry.margin, drag.startTop + dy), maxTop),
    });
  };

  const finishDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (drag.moved) {
      const next: LauncherPosition = {
        side: sideForClientX(event.clientX, viewportWidth),
        top: clampLauncherTop(
          event.clientY - DEFAULT_LAUNCHER_GEOMETRY.height / 2,
          window.innerHeight,
        ),
      };
      setDragPosition(null);
      setPosition(next);
      saveLauncherPosition(next);
    } else {
      setDragPosition(null);
      onOpen();
    }
  };

  const rect =
    dragPosition ??
    launcherRect(position, viewportWidth, window.innerHeight);
  const docked = dragPosition === null;
  let edgeStyle: { left?: number; right?: number };
  if (dragPosition) {
    edgeStyle = { left: rect.left };
  } else if (position.side === "left") {
    edgeStyle = { left: 0 };
  } else {
    edgeStyle = { right: rightInset };
  }
  return (
    <button
      data-sidebuddy-launcher
      data-dock-side={docked ? position.side : undefined}
      type="button"
      title={t("openSidebar")}
      aria-label={t("openSidebar")}
      className="fixed z-[2147483646] grid touch-none select-none place-items-center bg-transparent p-0 transition-transform hover:scale-105 active:scale-95"
      style={{
        position: "fixed",
        ...edgeStyle,
        top: rect.top,
        zIndex: 2147483646,
        display: "grid",
        placeItems: "center",
        width: DEFAULT_LAUNCHER_GEOMETRY.width,
        height: DEFAULT_LAUNCHER_GEOMETRY.height,
        cursor: dragPosition ? "grabbing" : "grab",
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={() => {
        dragRef.current = null;
        setDragPosition(null);
      }}
    >
      <BrandGlyph className="size-9 drop-shadow-[0_1px_4px_rgba(15,23,42,0.35)]" />
    </button>
  );
}

export function ContentApp() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [selection, setSelection] = useState<SelectionState | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelWidth, setPanelWidth] = useState(DEFAULT_SIDE_PANEL_WIDTH);
  const [tabId, setTabId] = useState<number | null>(null);
  const panelOpenRef = useRef(false);
  const panelWidthRef = useRef(DEFAULT_SIDE_PANEL_WIDTH);
  const preferredWidthRef = useRef(DEFAULT_SIDE_PANEL_WIDTH);
  const settingsRef = useRef<AppSettings | null>(null);
  const tabIdRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    void chrome.runtime
      .sendMessage({ type: "GET_TAB_CONTEXT" })
      .then((response: unknown) => {
        if (!active || !response || typeof response !== "object") return;
        const nextTabId = (response as { tabId?: unknown }).tabId;
        if (
          typeof nextTabId === "number" &&
          Number.isInteger(nextTabId) &&
          nextTabId > 0
        ) {
          tabIdRef.current = nextTabId;
          setTabId(nextTabId);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const applyWidth = (next: number) => {
      panelWidthRef.current = next;
      setPanelWidth(next);
    };
    void loadSidePanelWidth(window.innerWidth).then((next) => {
      if (!active) return;
      preferredWidthRef.current = normalizePreferredSidePanelWidth(next);
      applyWidth(next);
    });
    const onStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      const change = changes[STORAGE_KEYS.sidePanelWidth];
      if (areaName !== "local" || !change) return;
      preferredWidthRef.current = normalizePreferredSidePanelWidth(
        change.newValue,
      );
      applyWidth(
        normalizeSidePanelWidth(preferredWidthRef.current, window.innerWidth),
      );
    };
    const onResize = () => {
      applyWidth(
        normalizeSidePanelWidth(preferredWidthRef.current, window.innerWidth),
      );
    };
    chrome.storage.onChanged.addListener(onStorageChange);
    window.addEventListener("resize", onResize);
    return () => {
      active = false;
      chrome.storage.onChanged.removeListener(onStorageChange);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  useEffect(() => {
    const listener = (
      message: unknown,
      sender: chrome.runtime.MessageSender,
      sendResponse: (response: SidePanelContentResponse) => void,
    ) => {
      if (!isToggleSidePanelMessage(message) && !isOpenSidePanelMessage(message)) {
        return false;
      }
      if (settingsRef.current && !settingsRef.current.sidePanelFollowTab) {
        sendResponse({ handled: false });
        return false;
      }
      const senderTabId = sender.tab?.id;
      const nextTabId = isOpenSidePanelMessage(message)
        ? message.tabId
        : message.tabId ?? tabIdRef.current ?? senderTabId ?? null;
      if (nextTabId === null) {
        sendResponse({ handled: false });
        return false;
      }
      if (tabIdRef.current !== nextTabId) {
        tabIdRef.current = nextTabId;
        setTabId(nextTabId);
      }
      const nextOpen = isToggleSidePanelMessage(message)
        ? !panelOpenRef.current
        : true;
      panelOpenRef.current = nextOpen;
      setPanelOpen(nextOpen);
      sendResponse({ handled: true, open: nextOpen });
      return false;
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => {
      chrome.runtime.onMessage.removeListener(listener);
    };
  }, []);

  useEffect(() => {
    let active = true;
    void getSettings().then((next) => {
      if (!active) return;
      settingsRef.current = next;
      setSettings(next);
      void i18n.changeLanguage(next.language);
      if (!next.sidePanelFollowTab && panelOpenRef.current) {
        panelOpenRef.current = false;
        setPanelOpen(false);
      }
    });
    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName !== "local" || !changes.settings) return;
      void getSettings().then((next) => {
        settingsRef.current = next;
        setSettings(next);
        void i18n.changeLanguage(next.language);
        if (!next.sidePanelFollowTab && panelOpenRef.current) {
          panelOpenRef.current = false;
          setPanelOpen(false);
        }
      });
    };
    chrome.storage.onChanged.addListener(listener);
    return () => {
      active = false;
      chrome.storage.onChanged.removeListener(listener);
    };
  }, []);

  useEffect(() => {
    if (!settings?.selectionToolbarEnabled) {
      setSelection(null);
      return;
    }

    let timer: number | undefined;
    const hide = () => setSelection(null);
    const checkSelection = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const current = window.getSelection();
        if (!current || current.isCollapsed || current.rangeCount === 0) {
          hide();
          return;
        }
        const text = current.toString().trim();
        if (!text || text.length > 4_000) {
          hide();
          return;
        }
        const range = current.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) {
          hide();
          return;
        }
        const estimatedWidth = 404;
        const availableWidth = panelOpenRef.current
          ? Math.max(0, window.innerWidth - panelWidthRef.current)
          : window.innerWidth;
        const left = Math.min(
          Math.max(8, rect.left + rect.width / 2 - estimatedWidth / 2),
          Math.max(8, availableWidth - estimatedWidth - 8),
        );
        const above = rect.top > 90;
        const top = above ? rect.top - 8 : rect.bottom + 8;
        setSelection({ text, left, top, placement: above ? "above" : "below" });
      }, 20);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") hide();
    };

    document.addEventListener("mouseup", checkSelection);
    document.addEventListener("keyup", checkSelection);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mouseup", checkSelection);
      document.removeEventListener("keyup", checkSelection);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [settings?.selectionToolbarEnabled]);

  useLayoutEffect(() => {
    if (!panelOpen) return;
    applySidePanelPageSpace(panelWidth);
    return () => {
      clearSidePanelPageSpace();
    };
  }, [panelOpen, panelWidth]);

  if (!settings) return null;

  return (
    <>
      {settings.floatingBallEnabled ? (
        <DockLauncher
          rightInset={panelOpen ? panelWidth : 0}
          onOpen={() => {
            if (
              usesInPageSidePanel() &&
              settings.sidePanelFollowTab &&
              tabId !== null
            ) {
              const nextOpen = !panelOpenRef.current;
              panelOpenRef.current = nextOpen;
              setPanelOpen(nextOpen);
              return;
            }
            void chrome.runtime.sendMessage({
              type: "OPEN_WITH_PAGE",
              page: { title: document.title, url: location.href },
            });
          }}
        />
      ) : null}
      {panelOpen && tabId !== null ? (
        <SidePanelFrame
          tabId={tabId}
          width={panelWidth}
          onWidthChange={(nextWidth) => {
            panelWidthRef.current = nextWidth;
            setPanelWidth(nextWidth);
          }}
          onWidthCommit={(nextWidth) => {
            preferredWidthRef.current = normalizePreferredSidePanelWidth(
              nextWidth,
            );
            void saveSidePanelWidth(preferredWidthRef.current);
          }}
        />
      ) : null}
      {selection ? (
        <SelectionToolbar
          selection={selection}
          onDone={() => {
            setSelection(null);
            window.getSelection()?.removeAllRanges();
          }}
        />
      ) : null}
    </>
  );
}

