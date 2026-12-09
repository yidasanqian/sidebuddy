import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_CHAT_WINDOW_BOUNDS,
  loadChatWindowBounds,
  normalizeChatWindowBounds,
  saveChatWindowBounds,
} from "../../src/lib/chatWindow";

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

describe("chat window bounds", () => {
  let local: ReturnType<typeof createStorageArea>;

  beforeEach(() => {
    local = createStorageArea();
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

  it("normalizes missing and out-of-range sizes", () => {
    expect(normalizeChatWindowBounds(undefined)).toEqual(
      DEFAULT_CHAT_WINDOW_BOUNDS,
    );
    expect(normalizeChatWindowBounds({ width: 100, height: 100 })).toEqual({
      width: 520,
      height: 420,
    });
    expect(normalizeChatWindowBounds({ width: 12_000, height: "bad" })).toEqual({
      width: 4096,
      height: DEFAULT_CHAT_WINDOW_BOUNDS.height,
    });
  });

  it("persists the latest window size", async () => {
    await saveChatWindowBounds({ width: 1120, height: 760 });
    expect(await loadChatWindowBounds()).toEqual({
      width: 1120,
      height: 760,
    });
  });
});
