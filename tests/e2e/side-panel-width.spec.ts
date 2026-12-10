import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium, expect, test } from "@playwright/test";

const extensionPath = path.resolve(".output/chrome-mv3");
const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

test("remembers the dragged side panel width", async () => {
  const userDataDir = await mkdtemp(path.join(tmpdir(), "sidebuddy-width-"));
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
    if (!serviceWorker) {
      serviceWorker = await context.waitForEvent("serviceworker");
    }

    const page = await context.newPage();
    await page.setViewportSize({ width: 1_200, height: 800 });
    await page.goto("https://example.com");
    await expect(page.locator("sidebuddy-ui")).toHaveCount(1, {
      timeout: 15_000,
    });

    const fullPageWidth = await page.evaluate(
      () => document.documentElement.getBoundingClientRect().width,
    );
    const pageWidth = () =>
      page.evaluate(
        () => document.documentElement.getBoundingClientRect().width,
      );
    const expectPageSpace = (width: number) =>
      expect
        .poll(async () => Math.round(await pageWidth()), { timeout: 15_000 })
        .toBeLessThan(fullPageWidth - width / 2);

    const launcher = page.getByRole("button", {
      name: /Open in sidebar|在边栏打开/,
    });
    const panel = page.locator("[data-sidebuddy-panel]");

    await launcher.click();
    await expect(panel).toBeVisible();
    const initialBox = await panel.boundingBox();
    if (!initialBox) throw new Error("Side panel has no bounding box");
    await expect(page.locator("#sidebuddy-page-space")).toHaveCount(1);
    await expectPageSpace(initialBox.width);
    await expect
      .poll(async () => {
        const box = await launcher.boundingBox();
        return box ? box.x + box.width : -1;
      })
      .toBeCloseTo(initialBox.x, -1);

    await page.mouse.move(initialBox.x + 4, 200);
    await page.mouse.down();
    await page.mouse.move(initialBox.x - 200, 200, { steps: 10 });
    await page.mouse.up();
    await expect
      .poll(async () => (await panel.boundingBox())?.width ?? -1)
      .toBeGreaterThan(initialBox.width + 190);
    const widenedWidth = (await panel.boundingBox())?.width;
    if (widenedWidth === undefined) throw new Error("Side panel disappeared");
    await expectPageSpace(widenedWidth);
    const widenedPanelBox = await panel.boundingBox();
    if (!widenedPanelBox) throw new Error("Side panel has no bounding box");
    await expect
      .poll(async () => {
        const box = await launcher.boundingBox();
        return box ? box.x + box.width : -1;
      })
      .toBeCloseTo(widenedPanelBox.x, -1);

    await expect
      .poll(async () =>
        serviceWorker.evaluate(
          async () =>
            (await chrome.storage.local.get("sidePanelWidth")).sidePanelWidth,
        ),
      )
      .toBe(widenedWidth);

    // Reopen through the toolbar-icon path: the background toggles the
    // content script rather than clicking the floating launcher.
    const toggleFromBackground = () =>
      serviceWorker.evaluate(async () => {
        const tabs = await chrome.tabs.query({});
        for (const tab of tabs) {
          if (tab.id === undefined) continue;
          try {
            const response = await chrome.tabs.sendMessage(tab.id, {
              type: "TOGGLE_SIDE_PANEL",
            });
            if (response?.handled) return response;
          } catch {
            // The tab has no content script.
          }
        }
        return null;
      });

    expect(await toggleFromBackground()).toEqual({
      handled: true,
      open: false,
    });
    await expect(panel).toBeHidden();
    await expect(page.locator("#sidebuddy-page-space")).toHaveCount(0);
    await expect
      .poll(async () => Math.round(await pageWidth()), { timeout: 15_000 })
      .toBeCloseTo(fullPageWidth, -1);
    expect(await toggleFromBackground()).toEqual({ handled: true, open: true });
    await expect(panel).toBeVisible();
    await expectPageSpace(widenedWidth);
    await expect
      .poll(async () => (await panel.boundingBox())?.width ?? -1)
      .toBe(widenedWidth);

    expect(await toggleFromBackground()).toEqual({
      handled: true,
      open: false,
    });
    await expect(panel).toBeHidden();
    await page.reload();
    await expect(page.locator("sidebuddy-ui")).toHaveCount(1, {
      timeout: 15_000,
    });
    await page.waitForTimeout(500);
    expect(await toggleFromBackground()).toEqual({ handled: true, open: true });
    await expect(panel).toBeVisible();
    await expectPageSpace(widenedWidth);
    await expect
      .poll(async () => (await panel.boundingBox())?.width ?? -1)
      .toBe(widenedWidth);
  } finally {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});

test("uses the native side panel without injecting an overlay in Chrome", async () => {
  const userDataDir = await mkdtemp(path.join(tmpdir(), "sidebuddy-chrome-"));
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: true,
    executablePath:
      "C:\\Users\\linyu\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  });

  try {
    let [serviceWorker] = context.serviceWorkers();
    if (!serviceWorker) {
      serviceWorker = await context.waitForEvent("serviceworker");
    }

    const page = await context.newPage();
    await page.setViewportSize({ width: 1_200, height: 800 });
    await page.goto("https://example.com");
    await expect(page.locator("sidebuddy-ui")).toHaveCount(1, {
      timeout: 15_000,
    });

    const pageWidth = () =>
      page.evaluate(
        () => document.documentElement.getBoundingClientRect().width,
      );
    const fullPageWidth = await pageWidth();

    await page.bringToFront();
    const behavior = await serviceWorker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.id === undefined) throw new Error("Test page tab is missing");
      const options = await chrome.sidePanel.getOptions({ tabId: tab.id });
      return {
        tabId: tab.id,
        behavior: await chrome.sidePanel.getPanelBehavior(),
        options,
      };
    });
    expect(behavior.behavior.openPanelOnActionClick).toBe(true);
    expect(behavior.options.enabled).toBe(true);

    const originalPages = context.pages().length;
    await page
      .getByRole("button", { name: /Open in sidebar|在边栏打开/ })
      .click();
    const openPanelTabs = () =>
      serviceWorker.evaluate(async () => {
        const stored = await chrome.storage.session.get("sidePanelOpenState");
        return (stored.sidePanelOpenState as { tabs?: number[] } | undefined)
          ?.tabs ?? [];
      });
    await expect.poll(openPanelTabs).toContain(behavior.tabId);
    expect(context.pages()).toHaveLength(originalPages);
    await expect(page.locator("[data-sidebuddy-panel]")).toHaveCount(0);
    await expect(page.locator("#sidebuddy-page-space")).toHaveCount(0);
    expect(await pageWidth()).toBe(fullPageWidth);

    await page
      .getByRole("button", { name: /Open in sidebar|在边栏打开/ })
      .click();
    await expect.poll(openPanelTabs).not.toContain(behavior.tabId);
    expect(context.pages()).toHaveLength(originalPages);
  } finally {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});
