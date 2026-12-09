export type LauncherSide = "left" | "right";

export type LauncherGeometry = {
  width: number;
  height: number;
  margin: number;
};

export type LauncherPosition = {
  side: LauncherSide;
  top: number;
};

export type LauncherRect = LauncherPosition & {
  left: number;
};

export const DEFAULT_LAUNCHER_GEOMETRY: LauncherGeometry = {
  width: 40,
  height: 48,
  margin: 8,
};

const BOTTOM_GAP = 48;

function isLauncherSide(value: unknown): value is LauncherSide {
  return value === "left" || value === "right";
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function clampLauncherTop(
  top: unknown,
  viewportHeight: number,
  geometry: LauncherGeometry = DEFAULT_LAUNCHER_GEOMETRY,
): number {
  const maxTop = Math.max(geometry.margin, viewportHeight - geometry.height - geometry.margin);
  const fallbackTop = Math.max(geometry.margin, viewportHeight - geometry.height - BOTTOM_GAP);
  const value = finiteNumber(top) ?? fallbackTop;
  return Math.min(Math.max(Math.round(value), geometry.margin), maxTop);
}

export function defaultLauncherPosition(
  viewportHeight: number,
  geometry: LauncherGeometry = DEFAULT_LAUNCHER_GEOMETRY,
): LauncherPosition {
  return {
    side: "right",
    top: clampLauncherTop(undefined, viewportHeight, geometry),
  };
}

export function launcherRect(
  position: LauncherPosition,
  viewportWidth: number,
  viewportHeight: number,
  geometry: LauncherGeometry = DEFAULT_LAUNCHER_GEOMETRY,
): LauncherRect {
  return {
    side: position.side,
    left: position.side === "right" ? Math.max(0, viewportWidth - geometry.width) : 0,
    top: clampLauncherTop(position.top, viewportHeight, geometry),
  };
}

export function sideForClientX(clientX: number, viewportWidth: number): LauncherSide {
  return clientX < viewportWidth / 2 ? "left" : "right";
}

export function normalizeLauncherPosition(
  value: unknown,
  viewportWidth: number,
  viewportHeight: number,
  geometry: LauncherGeometry = DEFAULT_LAUNCHER_GEOMETRY,
): LauncherPosition {
  if (!value || typeof value !== "object") {
    return defaultLauncherPosition(viewportHeight, geometry);
  }

  const stored = value as {
    side?: unknown;
    dock?: unknown;
    left?: unknown;
    top?: unknown;
  };
  let side: LauncherSide = "right";
  if (isLauncherSide(stored.side)) {
    side = stored.side;
  } else if (isLauncherSide(stored.dock)) {
    side = stored.dock;
  } else {
    const left = finiteNumber(stored.left);
    if (left !== null) {
      side = left < viewportWidth / 2 ? "left" : "right";
    }
  }

  return {
    side,
    top: clampLauncherTop(stored.top, viewportHeight, geometry),
  };
}
