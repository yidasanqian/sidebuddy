import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CONTENT_SCRIPT_FILE,
  sendContentPanelMessage,
} from "../../src/lib/contentPanel";

function stubChrome(options: { listenerMissing: boolean }) {
  let injected = false;
  const sendMessage = vi.fn(async () => {
    if (options.listenerMissing && !injected) {
      throw new Error("Could not establish connection.");
    }
    return { handled: true, open: true };
  });
  const executeScript = vi.fn(async () => {
    injected = true;
    return [];
  });
  vi.stubGlobal("chrome", {
    tabs: { sendMessage },
    scripting: { executeScript },
  });
  return { sendMessage, executeScript };
}

describe("content panel messaging", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("injects the content script when the tab has no listener", async () => {
    const { sendMessage, executeScript } = stubChrome({
      listenerMissing: true,
    });

    await expect(
      sendContentPanelMessage(7, { type: "TOGGLE_SIDE_PANEL" }),
    ).resolves.toEqual({ handled: true, open: true });

    expect(executeScript).toHaveBeenCalledWith({
      target: { tabId: 7 },
      files: [CONTENT_SCRIPT_FILE],
    });
    expect(sendMessage).toHaveBeenCalledTimes(2);
  });

  it("does not inject when the content script answers", async () => {
    const { executeScript } = stubChrome({ listenerMissing: false });

    await sendContentPanelMessage(7, { type: "TOGGLE_SIDE_PANEL" });

    expect(executeScript).not.toHaveBeenCalled();
  });

  it("returns the panel response when the listener answers", async () => {
    stubChrome({ listenerMissing: false });

    await expect(
      sendContentPanelMessage(7, { type: "TOGGLE_SIDE_PANEL" }),
    ).resolves.toEqual({ handled: true, open: true });
  });

  it("gives up when the tab cannot be injected", async () => {
    vi.stubGlobal("chrome", {
      tabs: {
        sendMessage: vi.fn(async () => {
          throw new Error("Could not establish connection.");
        }),
      },
      scripting: {
        executeScript: vi.fn(async () => {
          throw new Error("Cannot access contents of the page.");
        }),
      },
    });

    await expect(
      sendContentPanelMessage(7, { type: "TOGGLE_SIDE_PANEL" }),
    ).resolves.toBeNull();
  });
});
