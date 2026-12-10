import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { chromium, expect, test } from "@playwright/test";

const extensionPath = path.resolve(".output/chrome-mv3");
const edgePath =
  process.env.EDGE_PATH ??
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

test("preserves model labels across settings and sends the selected ID to OpenAI Responses", async () => {
  let requestBody = "";
  const server = createServer((request, response) => {
    response.setHeader("Access-Control-Allow-Origin", "*");
    if (request.url === "/v1/models" && request.method === "GET") {
      response.writeHead(200, { "Content-Type": "application/json" }).end(
        JSON.stringify({
          data: [
            { id: "mock-model", name: "Friendly model", display_name: "Ignored label" },
            { id: "second-model", name: " ", display_name: "Friendly model" },
            { id: "fallback-model" },
          ],
        }),
      );
      return;
    }
    if (request.url !== "/v1/responses" || request.method !== "POST") {
      response.writeHead(404).end();
      return;
    }
    request.setEncoding("utf8");
    request.on("data", (chunk: string) => {
      requestBody += chunk;
    });
    request.on("end", () => {
      response.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });
      const writeEvent = (event: object) => response.write(`data: ${JSON.stringify(event)}\n\n`);
      writeEvent({
        type: "response.created",
        response: { id: "resp_test", created_at: Date.now() / 1000, model: "second-model" },
      });
      writeEvent({
        type: "response.output_text.delta",
        item_id: "msg_test",
        output_index: 0,
        delta: "Hello from mock",
      });
      writeEvent({
        type: "response.completed",
        response: { usage: { input_tokens: 4, output_tokens: 3 } },
      });
      response.end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;

  let context;
  try {
    context = await chromium.launchPersistentContext("", {
      headless: true,
      executablePath: edgePath,
      locale: "en-US",
      ignoreDefaultArgs: ["--disable-extensions"],
      args: ["--enable-unsafe-extension-debugging"],
    });
    const cdp = await context.browser()!.newBrowserCDPSession();
    const { id: extensionId } = await cdp.send("Extensions.loadUnpacked", { path: extensionPath });
    const options = await context.newPage();
    await options.goto(`chrome-extension://${extensionId}/options.html`);
    // Native host permission prompts are outside Playwright's page API.
    await options.evaluate(() => {
      chrome.permissions.request = () => Promise.resolve(true);
    });
    await options.getByLabel("Display name", { exact: true }).fill("Mock provider");
    await options.getByLabel("Base URL", { exact: true }).fill(`http://127.0.0.1:${port}/v1`);
    await options.getByLabel("API key", { exact: true }).fill("sk-test-e2e");
    await options.getByRole("button", { name: "Load models", exact: true }).click();

    const namedModels = options.getByRole("button", { name: "Friendly model", exact: true });
    const firstModel = namedModels.and(options.getByTitle("mock-model", { exact: true }));
    const secondModel = namedModels.and(options.getByTitle("second-model", { exact: true }));
    await expect(namedModels).toHaveCount(2);
    await expect(options.getByRole("button", { name: "fallback-model", exact: true })).toBeVisible();
    await firstModel.click();
    await secondModel.click();
    await expect(firstModel).toHaveAttribute("aria-pressed", "true");
    await expect(secondModel).toHaveAttribute("aria-pressed", "true");
    await expect(options.getByLabel("Model ID", { exact: true })).toHaveValue("mock-model");
    await options.getByRole("button", { name: "Save provider", exact: true }).click();
    await expect(options.locator("article").getByTitle("mock-model", { exact: true })).toHaveText(
      "Friendly model",
    );

    await options.reload();
    await options.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(firstModel).toHaveAttribute("aria-pressed", "true");
    await expect(secondModel).toHaveAttribute("aria-pressed", "true");
    await expect(options.getByLabel("Model ID", { exact: true })).toHaveValue("mock-model");
    await options.getByRole("button", { name: "Cancel", exact: true }).click();

    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    const modelLabel = "Friendly model · Mock provider";
    const modelMenu = page.getByRole("button", { name: modelLabel, exact: true });
    await expect(modelMenu).toHaveAttribute("title", "mock-model");
    await modelMenu.click();
    const modelItems = page.getByRole("menuitem", { name: modelLabel, exact: true });
    await expect(modelItems).toHaveCount(2);
    await modelItems.and(page.getByTitle("second-model", { exact: true })).click();
    await expect(modelMenu).toHaveAttribute("title", "second-model");
    const textarea = page.locator("textarea");
    await textarea.fill("hello");
    await textarea.press("Enter");
    await expect(page.getByText("Hello from mock")).toBeVisible({ timeout: 15_000 });
    expect(JSON.parse(requestBody)).toMatchObject({ model: "second-model" });
  } finally {
    await context?.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

