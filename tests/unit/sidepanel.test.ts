import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  configureSidePanelMode,
  parseSidePanelTabId,
  sidePanelConsumerIdForTab,
  sidePanelPathForTab,
  sidePanelTabConsumerId,
  sidePanelWindowConsumerId,
  usesInPageSidePanel,
} from "../../src/lib/sidepanel";

describe("side panel identity", () => {
  beforeEach(() => {
    vi.stubGlobal("chrome", { sidePanel: { open: vi.fn() } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds and parses a tab-specific side panel path", () => {
    const path = sidePanelPathForTab(42);
    expect(path).toBe("sidepanel.html?tabId=42");
    expect(parseSidePanelTabId(`?${path.split("?")[1]}`)).toBe(42);
    expect(parseSidePanelTabId("?tabId=0")).toBeNull();
    expect(parseSidePanelTabId("?tabId=invalid")).toBeNull();
  });

  it("uses tab consumers only when following tabs", () => {
    expect(
      sidePanelConsumerIdForTab(7, 3, { sidePanelFollowTab: true }),
    ).toBe(sidePanelTabConsumerId(7));
    expect(
      sidePanelConsumerIdForTab(7, 3, { sidePanelFollowTab: false }),
    ).toBe(sidePanelWindowConsumerId(3));
  });

  it("uses the native side panel in Chrome", () => {
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 Chrome/142.0.0.0" });
    expect(usesInPageSidePanel()).toBe(false);
  });

  it("uses the in-page panel in Edge", () => {
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 Chrome/142.0.0.0 Edg/142.0.0.0",
    });
    expect(usesInPageSidePanel()).toBe(true);
  });

  it("keeps native Chrome panels configured per tab", async () => {
    const setPanelBehavior = vi.fn(async () => undefined);
    const setOptions = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 Chrome/142.0.0.0",
      language: "en",
    });
    vi.stubGlobal("chrome", {
      storage: {
        local: {
          get: vi.fn(async () => ({ settings: { sidePanelFollowTab: true } })),
        },
      },
      sidePanel: { open: vi.fn(), setPanelBehavior, setOptions },
    });

    await expect(configureSidePanelMode()).resolves.toBe(true);
    expect(setPanelBehavior).toHaveBeenCalledWith({
      openPanelOnActionClick: true,
    });
    expect(setOptions).toHaveBeenCalledWith({
      path: "sidepanel.html",
      enabled: true,
    });
  });
});
