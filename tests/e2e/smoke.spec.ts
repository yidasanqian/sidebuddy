import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium, expect, test } from "@playwright/test";

const extensionPath = path.resolve(".output/chrome-mv3");
const edgePath =
  process.env.EDGE_PATH ??
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

test("loads the extension pages and content UI", async () => {
  const userDataDir = await mkdtemp(path.join(tmpdir(), "sidebuddy-e2e-"));
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: true,
    executablePath: edgePath,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  });

  try {
    let [serviceWorker] = context.serviceWorkers();
    if (!serviceWorker) serviceWorker = await context.waitForEvent("serviceworker");
    const extensionId = new URL(serviceWorker.url()).host;

    const sidepanel = await context.newPage();
    await sidepanel.setViewportSize({ width: 400, height: 800 });
    await sidepanel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await expect(sidepanel.getByText("SideBuddy").first()).toBeVisible();
    await expect(sidepanel.getByText(/Add your first model/i)).toBeVisible();
    await sidepanel.screenshot({ path: "test-results/sidepanel.png", fullPage: true });

    const options = await context.newPage();
    await options.goto(`chrome-extension://${extensionId}/options.html`);
    await expect(options.getByText("SideBuddy settings").first()).toBeVisible();
    await options.getByRole("tab", { name: "General" }).click();
    await expect(
      options.getByRole("switch", { name: "Sidebar per tab" }),
    ).toHaveAttribute("aria-checked", "true");
    await options.getByRole("tab", { name: "Models" }).click();
    await options.screenshot({ path: "test-results/options.png", fullPage: true });

    const page = await context.newPage();
    await page.goto("https://example.com");
    await expect(page.locator("sidebuddy-ui")).toHaveCount(1, { timeout: 15_000 });
    const floatingButton = page.getByRole("button", { name: "Open in sidebar" });
    const originalViewport = await page.evaluate(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
    }));
    await expect
      .poll(async () => (await floatingButton.boundingBox())?.x ?? -1)
      .toBe(originalViewport.width - 44);
    await expect(floatingButton).toHaveAttribute("data-dock-side", "right");
    const defaultBox = await floatingButton.boundingBox();
    expect(defaultBox?.width).toBe(44);
    expect(defaultBox?.height).toBe(64);
    await page.setViewportSize({ width: 900, height: originalViewport.height });
    await expect
      .poll(async () => (await floatingButton.boundingBox())?.x ?? -1)
      .toBe(900 - 44);
    await page.setViewportSize(originalViewport);
    await page.evaluate(() => {
      const target = document.querySelector("p");
      if (!target) return;
      const range = document.createRange();
      range.selectNodeContents(target);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    });
    await expect(page.getByRole("button", { name: "Ask", exact: true })).toBeVisible();
    await page.screenshot({ path: "test-results/selection.png" });
    console.log(
      await page.evaluate(() => {
        const host = document.querySelector("sidebuddy-ui");
        const button = host?.shadowRoot?.querySelector("button");
        const style = button ? getComputedStyle(button) : null;
        return {
          innerWidth: window.innerWidth,
          host: host?.getBoundingClientRect().toJSON(),
          hostPosition: host ? getComputedStyle(host).position : null,
          hostTransform: host ? getComputedStyle(host).transform : null,
          button: button?.getBoundingClientRect().toJSON(),
          buttonPosition: style?.position,
          buttonLeft: style?.left,
          buttonTop: style?.top,
        };
      }),
    );
    await page.screenshot({ path: "test-results/content.png", fullPage: true });

    const sideTabBox = await floatingButton.boundingBox();
    if (!sideTabBox) throw new Error("Side tab has no bounding box");
    await page.mouse.move(
      sideTabBox.x + sideTabBox.width / 2,
      sideTabBox.y + sideTabBox.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(220, sideTabBox.y + 20, { steps: 8 });
    await page.mouse.up();
    await expect
      .poll(async () => (await floatingButton.boundingBox())?.x ?? -1)
      .toBe(0);
    await expect(floatingButton).toHaveAttribute("data-dock-side", "left");
    const leftBox = await floatingButton.boundingBox();
    await page.reload();
    await expect(page.locator("sidebuddy-ui")).toHaveCount(1, {
      timeout: 15_000,
    });
    await expect
      .poll(async () => (await floatingButton.boundingBox())?.x ?? -1)
      .toBe(0);
    await expect(floatingButton).toHaveAttribute("data-dock-side", "left");
    const reloadedLeftBox = await floatingButton.boundingBox();
    expect(
      Math.abs((reloadedLeftBox?.y ?? -1) - (leftBox?.y ?? -2)),
    ).toBeLessThanOrEqual(2);

    const extracted = await sidepanel.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) return null;
      const response = await chrome.tabs.sendMessage(tab.id, {
        type: "EXTRACT_PAGE_CONTEXT",
        maxChars: 20_000,
      });
      return {
        tabId: tab.id,
        ok: response?.ok,
        title: response?.context?.title,
        preview: response?.context?.markdown?.slice(0, 120),
      };
    });
    expect(extracted?.ok).toBe(true);
    expect(extracted?.title).toBe("Example Domain");
    expect(extracted?.preview).toContain("This domain is for use");

    const sourceA = await context.newPage();
    await sourceA.goto("https://example.com");
    await sourceA.bringToFront();
    const tabA = await options.evaluate(async () => {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      return tab?.id;
    });
    const sourceB = await context.newPage();
    await sourceB.goto("https://example.com");
    await sourceB.bringToFront();
    const tabB = await options.evaluate(async () => {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      return tab?.id;
    });
    expect(typeof tabA).toBe("number");
    expect(typeof tabB).toBe("number");

    await options.evaluate(
      async ({ tabA, tabB }) => {
        const timestamp = Date.now();
        await chrome.storage.local.set({
          [`tabSession:${tabA}`]: {
            activeConversationId: null,
            draft: "Draft A",
            pageContextEnabled: false,
            selection: "",
            selectionAction: null,
            updatedAt: timestamp,
          },
          [`tabSession:${tabB}`]: {
            activeConversationId: null,
            draft: "Draft B",
            pageContextEnabled: false,
            selection: "",
            selectionAction: null,
            updatedAt: timestamp,
          },
        });
      },
      { tabA, tabB },
    );

    const panelA = await context.newPage();
    await panelA.goto(
      `chrome-extension://${extensionId}/sidepanel.html?tabId=${tabA}`,
    );
    await expect(panelA.locator("textarea")).toHaveValue("Draft A");
    const panelB = await context.newPage();
    await panelB.goto(
      `chrome-extension://${extensionId}/sidepanel.html?tabId=${tabB}`,
    );
    await expect(panelB.locator("textarea")).toHaveValue("Draft B");

    await options.evaluate(
      async ({ tabA }) => {
        await chrome.storage.session.set({
          [`pendingAction:sidepanel:tab:${tabA}`]: {
            id: "pending-a",
            tabId: tabA,
            windowId: 1,
            kind: "selection",
            action: "ask",
            selection: "selected from tab A",
            page: { title: "Example Domain", url: "https://example.com/" },
            createdAt: Date.now(),
          },
        });
      },
      { tabA },
    );
    await expect(panelA.locator("textarea")).not.toHaveValue("Draft A");
    await expect(panelB.locator("textarea")).toHaveValue("Draft B");

    const sidePanelOptions = await options.evaluate(async () => {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (!tab?.id) return null;
      const path = `sidepanel.html?tabId=${tab.id}`;
      await chrome.sidePanel.setOptions({ tabId: tab.id, path, enabled: true });
      return chrome.sidePanel.getOptions({ tabId: tab.id });
    });
    expect(sidePanelOptions?.enabled).toBe(true);
    expect(sidePanelOptions?.path).toMatch(/^sidepanel\.html\?tabId=\d+$/);

    await page.bringToFront();
    const floatingTabId = await options.evaluate(async () => {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      return tab?.id;
    });
    expect(typeof floatingTabId).toBe("number");
    const fallbackPagePromise = context
      .waitForEvent("page", { timeout: 2_000 })
      .catch(() => null);
    await page.getByRole("button", { name: "Open in sidebar" }).click();
    const fallbackPage = await fallbackPagePromise;
    expect(fallbackPage?.url() ?? "").not.toContain("/chat.html");
    await expect
      .poll(async () =>
        options.evaluate(async () => {
          const stored = await chrome.storage.session.get(
            "sidePanelOpenState",
          );
          return (
            (stored.sidePanelOpenState as { tabs?: number[] } | undefined)
              ?.tabs ?? []
          );
        }),
      )
      .toContain(floatingTabId);

    const closeFallbackPagePromise = context
      .waitForEvent("page", { timeout: 2_000 })
      .catch(() => null);
    await page.getByRole("button", { name: "Open in sidebar" }).click();
    const closeFallbackPage = await closeFallbackPagePromise;
    expect(closeFallbackPage?.url() ?? "").not.toContain("/chat.html");
    await expect
      .poll(async () =>
        options.evaluate(async () => {
          const stored = await chrome.storage.session.get(
            "sidePanelOpenState",
          );
          return (
            (stored.sidePanelOpenState as { tabs?: number[] } | undefined)
              ?.tabs ?? []
          );
        }),
      )
      .not.toContain(floatingTabId);

    const firstChatWindowPromise = context.waitForEvent("page");
    await sidepanel.evaluate(async () => {
      await chrome.runtime.sendMessage({
        type: "OPEN_CHAT_WINDOW",
        sourceTabId: null,
      });
    });
    const firstChatWindow = await firstChatWindowPromise;
    await expect(firstChatWindow.getByText("SideBuddy").first()).toBeVisible();
    const firstChatWindowId = await firstChatWindow.evaluate(async () => {
      const window = await chrome.windows.getCurrent();
      return window.id;
    });
    if (typeof firstChatWindowId !== "number") {
      throw new Error("Chat window has no id");
    }
    await firstChatWindow.evaluate(
      async ({ windowId }) => {
        await chrome.windows.update(windowId, {
          width: 1_000,
          height: 700,
        });
      },
      { windowId: firstChatWindowId },
    );
    await firstChatWindow.waitForTimeout(600);
    const savedChatWindowBounds = await sidepanel.evaluate(async () => {
      const stored = await chrome.storage.local.get("chatWindowBounds");
      return stored.chatWindowBounds as
        | { width: number; height: number }
        | undefined;
    });
    expect(savedChatWindowBounds).toEqual({ width: 1_000, height: 700 });
    await firstChatWindow.evaluate(
      async ({ windowId }) => {
        await chrome.windows.remove(windowId);
      },
      { windowId: firstChatWindowId },
    );

    const secondChatWindowPromise = context.waitForEvent("page");
    await sidepanel.evaluate(async () => {
      await chrome.runtime.sendMessage({
        type: "OPEN_CHAT_WINDOW",
        sourceTabId: null,
      });
    });
    const secondChatWindow = await secondChatWindowPromise;
    await expect(secondChatWindow.getByText("SideBuddy").first()).toBeVisible();
  } finally {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});

