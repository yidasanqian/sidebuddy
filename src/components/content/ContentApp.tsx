import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useTranslation } from "react-i18next";
import { Grip } from "lucide-react";
import i18n from "../../lib/i18n";
import { getSettings } from "../../lib/storage/settings";
import { BrandMark } from "../ui/brand-mark";
import type { AppSettings, SelectionAction } from "../../types/chat";

const BALL_SIZE = 44;
const EDGE_GAP = 18;
const SNAP_DISTANCE = 28;
const POSITION_KEY = "floatingPosition";

type Position = { left: number; top: number };
type DockSide = "left" | "right" | null;
type StoredFloatingPosition = Position & { dock?: DockSide };
type SelectionState = {
  text: string;
  left: number;
  top: number;
  placement: "above" | "below";
};

function clampPosition(position: Position): Position {
  return {
    left: Math.min(Math.max(8, position.left), Math.max(8, window.innerWidth - BALL_SIZE - 8)),
    top: Math.min(Math.max(8, position.top), Math.max(8, window.innerHeight - BALL_SIZE - 8)),
  };
}

function dockPosition(side: Exclude<DockSide, null>, top: number): Position {
  return clampPosition({
    left: side === "right" ? window.innerWidth - BALL_SIZE - EDGE_GAP : EDGE_GAP,
    top,
  });
}

function detectDock(position: Position): Exclude<DockSide, null> | null {
  if (position.left <= SNAP_DISTANCE) return "left";
  if (window.innerWidth - BALL_SIZE - position.left <= SNAP_DISTANCE) return "right";
  return null;
}

function defaultPosition(): Position {
  return dockPosition("right", window.innerHeight - 128);
}

function saveFloatingPosition(position: Position, dock: DockSide): void {
  const value: StoredFloatingPosition = { ...position, dock };
  void chrome.storage.local.set({ [POSITION_KEY]: value });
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

function FloatingBuddy({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation();
  const [position, setPosition] = useState<Position>(() => defaultPosition());
  const [dock, setDock] = useState<DockSide>("right");
  const positionRef = useRef(position);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startLeft: number;
    startTop: number;
    moved: boolean;
  } | null>(null);

  const updatePosition = (next: Position) => {
    positionRef.current = next;
    setPosition(next);
  };

  useEffect(() => {
    let active = true;
    void chrome.storage.local.get(POSITION_KEY).then((stored) => {
      if (!active) return;
      const value = stored[POSITION_KEY] as StoredFloatingPosition | undefined;
      if (value && Number.isFinite(value.left) && Number.isFinite(value.top)) {
        const storedDock: DockSide =
          value.dock === "left" || value.dock === "right" || value.dock === null
            ? value.dock
            : "right";
        const next =
          storedDock === null
            ? clampPosition(value)
            : dockPosition(storedDock, value.top);
        positionRef.current = next;
        setDock(storedDock);
        setPosition(next);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onResize = () =>
      setPosition((current) => {
        const next =
          dock === null
            ? clampPosition(current)
            : dockPosition(dock, current.top);
        positionRef.current = next;
        return next;
      });
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
    };
  }, [dock]);

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startLeft: positionRef.current.left,
      startTop: positionRef.current.top,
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
    if (dock !== null) setDock(null);
    updatePosition(
      clampPosition({ left: drag.startLeft + dx, top: drag.startTop + dy }),
    );
  };

  const finishDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (drag.moved) {
      const current = positionRef.current;
      const nextDock = detectDock(current);
      const nextPosition =
        nextDock === null
          ? clampPosition(current)
          : dockPosition(nextDock, current.top);
      setDock(nextDock);
      updatePosition(nextPosition);
      saveFloatingPosition(nextPosition, nextDock);
    } else {
      onOpen();
    }
  };

  return (
    <button
      type="button"
      title={t("openSidebar")}
      aria-label={t("openSidebar")}
      className="fixed z-[2147483646] grid touch-none select-none place-items-center overflow-hidden rounded-full border border-white/60 bg-buddy-600 p-0 shadow-lg shadow-buddy-950/20 transition hover:scale-105 hover:bg-buddy-700 active:scale-95"
      style={{
        position: "fixed",
        left: position.left,
        top: position.top,
        zIndex: 2147483646,
        display: "grid",
        placeItems: "center",
        width: BALL_SIZE,
        height: BALL_SIZE,
        borderRadius: BALL_SIZE,
        cursor: "grab",
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
    >
      <Grip className="absolute right-0.5 top-0.5 size-2.5 opacity-50" />
      <BrandMark className="size-11" />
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
        <FloatingBuddy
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

