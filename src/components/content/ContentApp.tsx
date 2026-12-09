import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useTranslation } from "react-i18next";
import { Grip } from "lucide-react";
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
import { BrandMark } from "../ui/brand-mark";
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

function DockLauncher({ onOpen }: { onOpen: () => void }) {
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
    const maxLeft = Math.max(0, window.innerWidth - geometry.width);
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
        side: sideForClientX(event.clientX, window.innerWidth),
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
    launcherRect(position, window.innerWidth, window.innerHeight);
  const docked = dragPosition === null;
  const visibleSide = docked
    ? position.side
    : sideForClientX(
        rect.left + DEFAULT_LAUNCHER_GEOMETRY.width / 2,
        window.innerWidth,
      );
  let edgeStyle: { left?: number; right?: number };
  if (dragPosition) {
    edgeStyle = { left: rect.left };
  } else if (position.side === "left") {
    edgeStyle = { left: 0 };
  } else {
    edgeStyle = { right: 0 };
  }
  let borderRadius: string | number = 16;
  if (docked) {
    borderRadius =
      visibleSide === "right" ? "18px 0 0 18px" : "0 18px 18px 0";
  }
  const borderLeftWidth = docked && visibleSide === "left" ? 0 : 1;
  const borderRightWidth = docked && visibleSide === "right" ? 0 : 1;

  return (
    <button
      data-sidebuddy-launcher
      data-dock-side={docked ? position.side : undefined}
      type="button"
      title={t("openSidebar")}
      aria-label={t("openSidebar")}
      className="fixed z-[2147483646] grid touch-none select-none place-items-center overflow-hidden border border-white/60 bg-buddy-600 p-0 shadow-lg shadow-buddy-950/25 transition-colors hover:bg-buddy-700 active:translate-y-px"
      style={{
        position: "fixed",
        ...edgeStyle,
        top: rect.top,
        zIndex: 2147483646,
        display: "grid",
        placeItems: "center",
        width: DEFAULT_LAUNCHER_GEOMETRY.width,
        height: DEFAULT_LAUNCHER_GEOMETRY.height,
        borderRadius,
        borderLeftWidth,
        borderRightWidth,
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
      <Grip className="absolute left-1/2 top-1 size-3 -translate-x-1/2 opacity-60" />
      <BrandMark className="size-10" />
    </button>
  );
}

export function ContentApp() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [selection, setSelection] = useState<SelectionState | null>(null);

  useEffect(() => {
    let active = true;
    void getSettings().then((next) => {
      if (!active) return;
      setSettings(next);
      void i18n.changeLanguage(next.language);
    });
    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName !== "local" || !changes.settings) return;
      void getSettings().then((next) => {
        setSettings(next);
        void i18n.changeLanguage(next.language);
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
        const left = Math.min(
          Math.max(8, rect.left + rect.width / 2 - estimatedWidth / 2),
          Math.max(8, window.innerWidth - estimatedWidth - 8),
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

  if (!settings) return null;

  return (
    <>
      {settings.floatingBallEnabled ? (
        <DockLauncher
          onOpen={() => {
            void chrome.runtime.sendMessage({
              type: "OPEN_WITH_PAGE",
              page: { title: document.title, url: location.href },
            });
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

