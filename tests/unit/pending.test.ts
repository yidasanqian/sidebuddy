import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PENDING_ACTION_TTL_MS } from "../../src/lib/constants";
import {
  clearPendingActionsForTab,
  getPendingAction,
  pendingActionStorageKey,
  setPendingAction,
  takePendingAction,
} from "../../src/lib/storage/pending";
import type { PendingAction } from "../../src/types/chat";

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
    remove: vi.fn(async (keys: string | string[]) => {
      const requested = Array.isArray(keys) ? keys : [keys];
      for (const key of requested) values.delete(key);
    }),
    clear: vi.fn(async () => values.clear()),
  };
}

function action(
  id: string,
  tabId: number,
  createdAt = Date.now(),
): PendingAction {
  return {
    id,
    tabId,
    windowId: 1,
    kind: "selection",
    action: "ask",
    selection: "selected text",
    page: { title: "Title", url: "https://example.com" },
    createdAt,
  };
}

describe("pending actions", () => {
  let session: ReturnType<typeof createStorageArea>;

  beforeEach(() => {
    session = createStorageArea();
    vi.stubGlobal("chrome", {
      storage: {
        local: createStorageArea(),
        session,
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("isolates and consumes pending actions per consumer", async () => {
    await setPendingAction("sidepanel:tab:1", action("a1", 1));
    await setPendingAction("sidepanel:tab:2", action("a2", 2));

    expect((await takePendingAction("sidepanel:tab:1"))?.id).toBe("a1");
    expect(await getPendingAction("sidepanel:tab:1")).toBeNull();
    expect((await getPendingAction("sidepanel:tab:2"))?.id).toBe("a2");
  });

  it("expires old actions and clears actions for a closed tab", async () => {
    const expired = action("old", 3, Date.now() - PENDING_ACTION_TTL_MS - 1);
    await setPendingAction("sidepanel:tab:3", expired);
    expect(await getPendingAction("sidepanel:tab:3")).toBeNull();

    await setPendingAction("sidepanel:window:1", action("a4", 4));
    await setPendingAction("chat:tab:4", action("a5", 4));
    await clearPendingActionsForTab(4);

    expect(await getPendingAction("sidepanel:window:1")).toBeNull();
    expect(session.get).toHaveBeenCalledWith(null);
    expect(
      (await session.get(pendingActionStorageKey("sidepanel:window:1")))[
        pendingActionStorageKey("sidepanel:window:1")
      ],
    ).toBeUndefined();
  });
});
