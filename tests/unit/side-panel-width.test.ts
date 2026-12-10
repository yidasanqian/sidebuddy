import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SIDE_PANEL_WIDTH,
  loadSidePanelWidth,
  normalizePreferredSidePanelWidth,
  normalizeSidePanelWidth,
  saveSidePanelWidth,
} from "../../src/lib/sidePanelWidth";

function createStorageArea(initial: Record<string, unknown> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    get: vi.fn(async (keys?: string | string[] | null) => {
      if (keys === null || keys === undefined) {
        return Object.fromEntries(values);
      }
      const requested = Array.isArray(keys) ? keys : [keys];
      return Object.fromEntries(
        requested
          .filter((key) => values.has(key))
          .map((key) => [key, values.get(key)]),
      );
    }),
    set: vi.fn(async (next: Record<string, unknown>) => {
      for (const [key, value] of Object.entries(next)) values.set(key, value);
    }),
    remove: vi.fn(async () => undefined),
  };
}

describe("side panel width", () => {
  let local: ReturnType<typeof createStorageArea>;

  beforeEach(() => {
    local = createStorageArea();
    vi.stubGlobal("window", { innerWidth: 1_920 });
    vi.stubGlobal("chrome", {
      storage: {
        local,
        session: createStorageArea(),
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("normalizes missing and out-of-range widths", () => {
    expect(normalizeSidePanelWidth(undefined, 1_920)).toBe(
      DEFAULT_SIDE_PANEL_WIDTH,
    );
    expect(normalizeSidePanelWidth(100, 1_920)).toBe(360);
    expect(normalizeSidePanelWidth(2_000, 1_920)).toBe(1_200);
    expect(normalizeSidePanelWidth(650, 700)).toBe(620);
  });

  it("persists the latest width", async () => {
    await saveSidePanelWidth(720);
    expect(await loadSidePanelWidth(1_920)).toBe(720);
  });

  it("keeps the preferred width when the window is temporarily narrow", async () => {
    await saveSidePanelWidth(720);

    expect(await loadSidePanelWidth(700)).toBe(620);
    expect(await loadSidePanelWidth(1_920)).toBe(720);
    expect(normalizePreferredSidePanelWidth(undefined)).toBe(
      DEFAULT_SIDE_PANEL_WIDTH,
    );
  });
});
