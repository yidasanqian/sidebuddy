import { existsSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { chromium, expect, test, type FrameLocator, type Page } from "@playwright/test";

const websiteId = process.env.WXT_UMAMI_WEBSITE_ID;
const extensionPath = path.resolve(process.env.SIDEBUDDY_TELEMETRY_EXTENSION_PATH ?? ".output/chrome-mv3");
const gateway = "https://gateway.umami.is/api/send";
const gatewayOrigin = "https://gateway.umami.is/*";
const browsers = [
  { name: "Edge", executable: process.env.EDGE_PATH ?? "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" },
  { name: "Chrome", executable: process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" },
] as const;

function launchBrowser(executablePath: string) {
  return chromium.launchPersistentContext("", {
    executablePath,
    headless: true,
    locale: "en-US",
    ignoreDefaultArgs: ["--disable-extensions"],
    args: ["--enable-unsafe-extension-debugging", "--host-resolver-rules=MAP gateway.umami.is ~NOTFOUND"],
  });
}

type CollectedEvent = {
  website: string;
  id: string;
  hostname: string;
  url: string;
  name?: string;
  data: Record<string, string | number>;
};

for (const browser of browsers) {
  test(`${browser.name} sends consented Umami pageviews and request outcomes`, async () => {
    test.skip(!websiteId, "Build with WXT_UMAMI_WEBSITE_ID before running this test.");
    test.skip(!existsSync(browser.executable), `${browser.name} is not installed.`);

    let modelRequests = 0;
    const server = createServer((request, response) => {
      if (request.method !== "POST" || request.url !== "/v1/responses") {
        response.writeHead(200, { "Content-Type": "text/html" }).end("<h1>Private fixture page</h1>");
        return;
      }
      request.resume();
      modelRequests++;
      if (modelRequests === 2) {
        response.writeHead(429, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ error: { message: "private upstream error", type: "rate_limit_error" } }));
        return;
      }
      response.writeHead(200, { "Content-Type": "text/event-stream" });
      const write = (data: object) => response.write(`data: ${JSON.stringify(data)}\n\n`);
      write({ type: "response.created", response: { id: "resp_test", created_at: Date.now() / 1_000, model: "private-model" } });
      const item = { id: "msg_test", type: "message" };
      write({ type: "response.output_item.added", output_index: 0, item });
      write({ type: "response.output_text.delta", item_id: "msg_test", output_index: 0, delta: "Mock response" });
      if (modelRequests === 3) return;
      write({ type: "response.output_item.done", output_index: 0, item });
      write({ type: "response.completed", response: { usage: { input_tokens: 4, output_tokens: 3 } } });
      response.end();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    let context;
    try {
      context = await launchBrowser(browser.executable);
      const events: CollectedEvent[] = [];
      await context.route(gateway, async (route) => {
        const { payload } = route.request().postDataJSON() as { payload: CollectedEvent };
        events.push(payload);
        await route.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, json: { sessionId: "local-fixture" } });
      });
      const cdp = await context.browser()!.newBrowserCDPSession();
      const { id } = await cdp.send("Extensions.loadUnpacked", { path: extensionPath });
      const root = `chrome-extension://${id}`;
      const worker = context.serviceWorkers().find((candidate) => candidate.url().startsWith(root)) ??
        await context.waitForEvent("serviceworker", { predicate: (candidate) => candidate.url().startsWith(root) });
      const options = context.pages().find((page) => page.url() === `${root}/options.html`) ??
        await context.waitForEvent("page", { predicate: (page) => page.url() === `${root}/options.html` });

      // The native permission dialog is outside Playwright's page API.
      await worker.evaluate((origin) => {
        const contains = chrome.permissions.contains.bind(chrome.permissions);
        chrome.permissions.contains = ((permissions: chrome.permissions.Permissions) =>
          permissions.origins?.includes(origin) ? Promise.resolve(true) : contains(permissions)) as typeof chrome.permissions.contains;
      }, gatewayOrigin);
      await options.evaluate(async ({ origin, baseUrl }) => {
        const request = chrome.permissions.request.bind(chrome.permissions);
        let allowTelemetry = false;
        chrome.permissions.request = ((permissions: chrome.permissions.Permissions) => {
          if (permissions.origins?.length !== 1 || permissions.origins[0] !== origin) return request(permissions);
          const granted = allowTelemetry;
          allowTelemetry = true;
          return Promise.resolve(granted);
        }) as typeof chrome.permissions.request;
        const profile = {
          id: "test-profile",
          name: "Mock provider",
          protocol: "openai",
          baseUrl,
          model: "private-model",
          models: ["private-model"],
          keyStorage: "local",
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        await chrome.storage.local.set({
          profiles: [profile],
          settings: { language: "en", activeProfileId: profile.id, activeModel: profile.model },
          "secrets.local": { [profile.id]: "sk-test-telemetry" },
        });
      }, { origin: gatewayOrigin, baseUrl: `http://127.0.0.1:${port}/v1` });

      const preConsent = await context.newPage();
      await preConsent.goto(`${root}/sidepanel.html`);
      await expect(preConsent.locator("textarea")).toBeVisible();
      await preConsent.close();
      const enable = options.getByRole("button", { name: "Enable usage statistics" });
      await expect(options.getByRole("button", { name: "Don't enable" })).toBeVisible();
      await expect(options.locator("body")).not.toContainText(/umami/i);
      const notice = options.getByRole("region", { name: "Usage statistics" });
      await expect(notice).not.toContainText(/Umami|random installation ID|6 months/);
      await expect(notice.locator("details")).toHaveCount(0);
      await enable.click();
      await expect(options.getByText(/Usage statistics remain off/)).toBeVisible();
      await expect(enable).toHaveCount(0);
      expect(events).toHaveLength(0);
      await options.getByRole("tab", { name: "Privacy & about" }).click();
      await expect(options.locator("body")).not.toContainText(/umami/i);
      const toggle = options.getByRole("switch", { name: "Usage statistics" });
      await expect(options.getByRole("region", { name: "Usage statistics" }).getByRole("switch")).toHaveCount(1);
      await expect(toggle).toHaveAttribute("aria-checked", "false");
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-checked", "true");

      const surfacePage = await context.newPage();
      let sidepanel: Page | FrameLocator = surfacePage;
      if (browser.name === "Edge") {
        await surfacePage.goto(`http://127.0.0.1:${port}/private-page`);
        await surfacePage.getByRole("button", { name: "Open in sidebar" }).click();
        sidepanel = surfacePage.frameLocator("[data-sidebuddy-panel] iframe");
      } else {
        await surfacePage.goto(`${root}/sidepanel.html`);
      }
      const composer = sidepanel.locator("textarea");
      await expect(composer).toBeVisible();
      await expect.poll(() => events.map((event) => event.url)).toEqual(["/sidepanel"]);

      await composer.fill("first private question");
      await composer.press("Enter");
      await expect(sidepanel.getByText("Mock response").first()).toBeVisible();
      await expect.poll(() => events[1]?.data.outcome).toBe("success");

      await composer.fill("second private question");
      await composer.press("Enter");
      await expect.poll(() => events[2]?.data.error_category).toBe("rate_limit");

      await composer.fill("third private question");
      await composer.press("Enter");
      await expect.poll(() => modelRequests).toBe(3);
      await sidepanel.getByRole("button", { name: "Stop", exact: true }).click();
      await expect.poll(() => events[3]?.data.outcome).toBe("stopped");

      const chatOpened = context.waitForEvent("page");
      await sidepanel.getByRole("button", { name: "Open full page" }).click();
      const chat = await chatOpened;
      await expect(chat.locator("textarea")).toBeVisible();
      await expect.poll(() => events[4]?.url).toBe("/chat");

      const expectedVersion = await options.evaluate(() => chrome.runtime.getManifest().version);
      const installId = events[0]?.id;
      expect(installId).toMatch(/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i);
      const pageview = (surface: "sidepanel" | "chat") => ({
        website: websiteId, id: installId, hostname: "sidebuddy", url: `/${surface}`,
        data: { surface, extension_version: expectedVersion },
      });
      const outcome = (result: "success" | "error" | "stopped") => ({
        ...pageview("sidepanel"),
        name: "chat_request_finished",
        data: {
          ...pageview("sidepanel").data,
          protocol: "openai",
          duration_ms: expect.any(Number),
          outcome: result,
          ...(result === "error" ? { error_category: "rate_limit" } : {}),
        },
      });
      expect(events).toEqual([pageview("sidepanel"), outcome("success"), outcome("error"), outcome("stopped"), pageview("chat")]);

      if (browser.name === "Chrome") {
        const website = await context.newPage();
        await website.goto(`http://127.0.0.1:${port}/native-panel-fixture`);
        await website.getByRole("button", { name: "Open in sidebar" }).click();
        // Native panels are CDP targets outside Playwright's Page collection.
        await expect.poll(async () => {
          const { targetInfos } = await cdp.send("Target.getTargets");
          return targetInfos.some((target) => target.url.startsWith(`${root}/sidepanel.html?`));
        }).toBe(true);
        await expect.poll(() => events[5]).toEqual(pageview("sidepanel"));
        await website.close();
      }
      const eventCountBeforeDisabling = events.length;
      await expect(toggle).toHaveAttribute("aria-checked", "true");
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-checked", "false");
      expect(await options.evaluate(async () => JSON.stringify(await chrome.storage.local.get(null)))).not.toContain(installId);
      await chat.reload();
      const chatComposer = chat.locator("textarea");
      await chatComposer.fill("request with telemetry off");
      await chatComposer.press("Enter");
      await expect(chat.getByText("Mock response").first()).toBeVisible();
      expect(events).toHaveLength(eventCountBeforeDisabling);
    } finally {
      await context?.close();
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
}

test("unconfigured builds hide usage statistics in Edge", async () => {
  const edge = browsers[0];
  test.skip(Boolean(websiteId), "Run this test with a build that has no WXT_UMAMI_WEBSITE_ID.");
  test.skip(!existsSync(edge.executable), "Edge is not installed.");

  const context = await launchBrowser(edge.executable);
  try {
    let reports = 0;
    await context.route(gateway, async (route) => {
      reports++;
      await route.abort();
    });
    const cdp = await context.browser()!.newBrowserCDPSession();
    const { id } = await cdp.send("Extensions.loadUnpacked", { path: extensionPath });
    const root = `chrome-extension://${id}`;
    const options = await context.newPage();
    await options.goto(`${root}/options.html`);
    await options.getByRole("tab", { name: "Privacy & about" }).click();
    await expect(options.getByRole("switch", { name: "Usage statistics" })).toHaveCount(0);
    await options.getByRole("tab", { name: "General" }).click();
    await expect(options.getByRole("button", { name: "Enable usage statistics" })).toHaveCount(0);
    const sidepanel = await context.newPage();
    await sidepanel.goto(`${root}/sidepanel.html`);
    await expect(sidepanel.locator("textarea")).toBeVisible();
    const chatOpened = context.waitForEvent("page");
    await sidepanel.getByRole("button", { name: "Open full page" }).click();
    const chat = await chatOpened;
    await expect(chat.locator("textarea")).toBeVisible();
    expect(reports).toBe(0);
  } finally {
    await context.close();
  }
});
