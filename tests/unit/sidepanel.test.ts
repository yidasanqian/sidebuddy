import { afterEach, describe, expect, it, vi } from "vitest";
import {
  parseSidePanelTabId,
  prepareSidePanelForTab,
  sidePanelConsumerIdForTab,
  sidePanelPathForTab,
  sidePanelTabConsumerId,
  sidePanelWindowConsumerId,
} from "../../src/lib/sidepanel";

describe("side panel identity", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses a stable side panel path and parses tab ids", () => {
    expect(sidePanelPathForTab()).toBe("sidepanel.html");
    expect(parseSidePanelTabId("?tabId=42")).toBe(42);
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

  it("configures the same tab only once to avoid resetting its panel state", async () => {
    const setOptions = vi.fn(async () => undefined);
    vi.stubGlobal("chrome", {
      sidePanel: {
        open: vi.fn(),
        setOptions,
      },
    });

    await prepareSidePanelForTab(12, true);
    await prepareSidePanelForTab(12, true);

    expect(setOptions).toHaveBeenCalledTimes(1);
    expect(setOptions).toHaveBeenCalledWith({
      tabId: 12,
      path: "sidepanel.html",
      enabled: true,
    });
  });
});
