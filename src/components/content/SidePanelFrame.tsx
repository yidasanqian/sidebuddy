import {
  useRef,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { normalizeSidePanelWidth } from "../../lib/sidePanelWidth";

type SidePanelFrameProps = {
  tabId: number;
  width: number;
  onWidthChange: (width: number) => void;
  onWidthCommit: (width: number) => void;
};

export function SidePanelFrame({
  tabId,
  width,
  onWidthChange,
  onWidthCommit,
}: SidePanelFrameProps) {
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
    width: number;
  } | null>(null);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: width,
      width,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const nextWidth = normalizeSidePanelWidth(
      drag.startWidth + drag.startX - event.clientX,
      window.innerWidth,
    );
    drag.width = nextWidth;
    onWidthChange(nextWidth);
  };

  const finishResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    onWidthCommit(drag.width);
  };

  return (
    <aside
      data-sidebuddy-panel
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        bottom: 0,
        zIndex: 2147483645,
        width,
        maxWidth: "calc(100vw - 16px)",
        background: "#fff",
        boxShadow: "-12px 0 32px rgba(15, 23, 42, 0.18)",
      }}
    >
      <div
        data-sidebuddy-panel-resizer
        aria-hidden="true"
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: 0,
          zIndex: 2,
          width: 8,
          cursor: "ew-resize",
          touchAction: "none",
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishResize}
        onPointerCancel={finishResize}
      />
      <iframe
        title="SideBuddy"
        src={chrome.runtime.getURL(`sidepanel.html?tabId=${tabId}`)}
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          border: 0,
          background: "#fff",
        }}
      />
    </aside>
  );
}
