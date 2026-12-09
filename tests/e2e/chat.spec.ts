import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium, expect, test } from "@playwright/test";

const extensionPath = path.resolve(".output/chrome-mv3");
const edgePath =
  process.env.EDGE_PATH ??
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

test("streams a reply through the OpenAI Responses provider", async () => {
  const server = createServer((request, response) => {
    if (request.url !== "/v1/responses" || request.method !== "POST") {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    response.write(
      `data: ${JSON.stringify({
        type: "response.created",
        response: { id: "resp_test", created_at: Date.now() / 1000, model: "mock-model" },
      })}\n\n`,
    );
    response.write(
      `data: ${JSON.stringify({
        type: "response.output_text.delta",
        item_id: "msg_test",
        output_index: 0,
        delta: "Hello from mock",
      })}\n\n`,
    );
    response.write(
      `data: ${JSON.stringify({
        type: "response.completed",
        response: { usage: { input_tokens: 4, output_tokens: 3 } },
      })}\n\n`,
    );
    response.end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;

  const userDataDir = await mkdtemp(path.join(tmpdir(), "sidebuddy-chat-e2e-"));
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

    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await page.evaluate(
      async ({ baseUrl }) => {
        const profile = {
          id: "e2e-profile",
          name: "Mock provider",
          protocol: "openai" as const,
          baseUrl,
          model: "mock-model",
          models: ["mock-model"],
          keyStorage: "local" as const,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        await chrome.storage.local.set({
          profiles: [profile],
          settings: {
            language: "en",
            theme: "light",
            floatingBallEnabled: true,
            selectionToolbarEnabled: true,
            maxPageChars: 20000,
            activeProfileId: profile.id,
            activeModel: "mock-model",
            reasoning: "provider-default" as const,
          },
          "secrets.local": { [profile.id]: "sk-test-e2e" },
        });
      },
      { baseUrl: `http://127.0.0.1:${port}/v1` },
    );
    await page.reload();

    await expect(page.getByText("Mock provider").first()).toBeVisible();
    const textarea = page.locator("textarea");
    await textarea.fill("hello");
    await textarea.press("Enter");
    await expect(page.getByText("Hello from mock")).toBeVisible({ timeout: 15_000 });
  } finally {
    await context.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(userDataDir, { recursive: true, force: true });
  }
});

