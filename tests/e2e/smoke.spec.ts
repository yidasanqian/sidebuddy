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
    await options.screenshot({ path: "test-results/options.png", fullPage: true });

    const page = await context.newPage();
    await page.goto("https://example.com");
    await expect(page.locator("sidebuddy-ui")).toHaveCount(1, { timeout: 15_000 });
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
  } finally {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});

