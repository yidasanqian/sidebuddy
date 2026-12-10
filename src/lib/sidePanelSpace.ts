const PAGE_SPACE_STYLE_ID = "sidebuddy-page-space";

let pageResizeFrame: number | null = null;

function schedulePageResize(): void {
  if (pageResizeFrame !== null) return;
  pageResizeFrame = window.requestAnimationFrame(() => {
    pageResizeFrame = null;
    window.dispatchEvent(new Event("resize"));
  });
}

export function applySidePanelPageSpace(width: number): void {
  if (!document.head) return;

  let style = document.getElementById(PAGE_SPACE_STYLE_ID) as
    | HTMLStyleElement
    | null;
  if (!style) {
    style = document.createElement("style");
    style.id = PAGE_SPACE_STYLE_ID;
    document.head.appendChild(style);
  }

  const next = [
    `html { width: calc(100% - ${Math.round(width)}px) !important; position: relative !important; min-height: 100vh !important; }`,
    `html, body { overflow-x: clip !important; }`,
  ].join("\n");
  if (style.textContent === next) return;
  style.textContent = next;
  schedulePageResize();
}

export function clearSidePanelPageSpace(): void {
  const style = document.getElementById(PAGE_SPACE_STYLE_ID);
  if (!style) return;
  style.remove();
  schedulePageResize();
}
