import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium, expect, test } from "@playwright/test";

const extensionPath = path.resolve(".output/chrome-mv3");
const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

test("restores the chat window size after resizing it", async () => {
  const userDataDir = await mkdtemp(path.join(tmpdir(), "sidebuddy-chat-window-"));
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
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
    const extensionId = new URL(serviceWorker.url()).host;

    const page = await context.newPage();
    await page.goto("https://example.com");
    await expect(page.locator("sidebuddy-ui")).toHaveCount(1, {
      timeout: 15_000,
    });

    const extensionPage = await context.newPage();
    await extensionPage.goto(`chrome-extension://${extensionId}/options.html`);

    const openChatWindow = () =>
      extensionPage.evaluate(async () => {
        await chrome.runtime.sendMessage({
          type: "OPEN_CHAT_WINDOW",
          sourceTabId: null,
        });
        await new Promise((resolve) => setTimeout(resolve, 1_200));
        const windows = await chrome.windows.getAll({ populate: true });
        const chat = windows.find((window) =>
          window.tabs?.some((tab) => (tab.url ?? "").includes("chat.html")),
        );
        return chat ? { id: chat.id, width: chat.width, height: chat.height } : null;
      });

    const first = await openChatWindow();
    if (!first?.id) throw new Error("Chat window was not created");

    await extensionPage.evaluate(async (id) => {
      await chrome.windows.update(id, { width: 1_200, height: 900 });
    }, first.id);
    await expect
      .poll(
        async () =>
          extensionPage.evaluate(async () => {
            const stored = await chrome.storage.local.get("chatWindowBounds");
            return stored.chatWindowBounds as
              | { width: number; height: number }
              | undefined;
          }),
        { timeout: 15_000 },
      )
      .toEqual({ width: 1_200, height: 900 });

    await extensionPage.evaluate(async (id) => {
      await chrome.windows.remove(id);
    }, first.id);
    await page.waitForTimeout(500);

    const reopened = await openChatWindow();
    expect(reopened?.width).toBe(1_200);
    expect(reopened?.height).toBe(900);
  } finally {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});
