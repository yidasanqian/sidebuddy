import { afterEach, describe, expect, it, vi } from "vitest";
import { getSettings } from "../../src/lib/storage/settings";

describe("app settings", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defaults the per-tab side panel setting to on for existing settings", async () => {
    vi.stubGlobal("chrome", {
      storage: {
        local: {
          get: vi.fn(async () => ({
            settings: {
              language: "en",
              theme: "system",
              floatingBallEnabled: true,
              selectionToolbarEnabled: true,
              maxPageChars: 20_000,
              activeProfileId: null,
              activeModel: null,
              reasoning: "provider-default",
            },
          })),
        },
      },
    });

    expect((await getSettings()).sidePanelFollowTab).toBe(true);
  });
});
