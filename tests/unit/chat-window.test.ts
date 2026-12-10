import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  normalizeChatWindowBounds,
  openChatWindowWithBounds,
} from "../../src/lib/chatWindow";

type WindowState = { id: number; width: number; height: number };

function stubChrome(options: {
  createdSize: { width: number; height: number };
  honorUpdateAfterMs: number;
}) {
  let current: WindowState = { id: 1, ...options.createdSize };
  let createdAt = Date.now();
  const updates: { width?: number; height?: number }[] = [];

  const chromeStub = {
    windows: {
      create: vi.fn(async () => {
        createdAt = Date.now();
        return { ...current };
      }),
      get: vi.fn(async () => ({ ...current })),
      update: vi.fn(
        async (
          _id: number,
          update: { width?: number; height?: number },
        ) => {
          updates.push(update);
          if (Date.now() - createdAt >= options.honorUpdateAfterMs) {
            current = {
              id: current.id,
              width: update.width ?? current.width,
              height: update.height ?? current.height,
            };
          }
          return { ...current };
        },
      ),
    },
  };

  return { chromeStub, updates, getCurrent: () => current };
}

describe("chat window bounds", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("normalizes missing and out-of-range sizes", () => {
    expect(normalizeChatWindowBounds(undefined)).toEqual({
      width: 960,
      height: 720,
    });
    expect(normalizeChatWindowBounds({ width: 10, height: 10 })).toEqual({
      width: 520,
      height: 420,
    });
    expect(normalizeChatWindowBounds({ width: 9_999, height: 9_999 })).toEqual({
      width: 4_096,
      height: 4_096,
    });
  });

  it("retries the resize until the browser reports the stored size", async () => {
    const { chromeStub, updates } = stubChrome({
      createdSize: { width: 1_296, height: 854 },
      honorUpdateAfterMs: 50,
    });
    vi.stubGlobal("chrome", chromeStub);

    const pending = openChatWindowWithBounds("chat.html", {
      width: 1_200,
      height: 900,
    });
    await vi.advanceTimersByTimeAsync(1_000);

    await expect(pending).resolves.toBe(1);
    expect(updates.length).toBeGreaterThan(0);
    expect(updates.at(-1)).toMatchObject({ width: 1_200, height: 900 });
  });
});
