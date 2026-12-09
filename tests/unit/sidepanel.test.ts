import { describe, expect, it } from "vitest";
import {
  parseSidePanelTabId,
  sidePanelConsumerIdForTab,
  sidePanelPathForTab,
  sidePanelTabConsumerId,
  sidePanelWindowConsumerId,
} from "../../src/lib/sidepanel";

describe("side panel identity", () => {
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
});
