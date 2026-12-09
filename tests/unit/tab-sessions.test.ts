import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearTabChatSessions,
  createEmptyTabChatSession,
  deleteTabChatSession,
  getTabChatSession,
  migrateTabChatSession,
  saveTabChatSession,
} from "../../src/lib/storage/tabSessions";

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

describe("tab chat session storage", () => {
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

  it("stores, reads, migrates and deletes a tab session", async () => {
    const session = {
      ...createEmptyTabChatSession(),
      activeConversationId: "conversation-1",
      draft: "draft",
      selection: "selected",
      selectionAction: "translate" as const,
    };
    await saveTabChatSession(7, session);

    const loaded = await getTabChatSession(7);
    expect(loaded).toMatchObject({
      activeConversationId: "conversation-1",
      draft: "draft",
      selection: "selected",
      selectionAction: "translate",
    });

    await migrateTabChatSession(7, 9);
    expect(await getTabChatSession(7)).toBeNull();
    expect((await getTabChatSession(9))?.draft).toBe("draft");

    await deleteTabChatSession(9);
    expect(await getTabChatSession(9)).toBeNull();
  });

  it("clears all tab sessions without touching other local values", async () => {
    await saveTabChatSession(1, createEmptyTabChatSession());
    await saveTabChatSession(2, createEmptyTabChatSession());
    await local.set({ settings: { language: "en" } });

    await clearTabChatSessions();

    expect(await getTabChatSession(1)).toBeNull();
    expect(await getTabChatSession(2)).toBeNull();
    expect((await local.get("settings")).settings).toEqual({ language: "en" });
  });
});
