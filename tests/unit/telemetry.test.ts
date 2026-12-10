import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("telemetry privacy boundary", () => {
  let stored: Record<string, unknown>;
  let permission: boolean;
  let fetchMock: ReturnType<typeof vi.fn>;
  let handle: typeof import("../../src/lib/telemetry-background").handleTelemetryMessage;
  const storageListeners: Array<(changes: Record<string, chrome.storage.StorageChange>, area: string) => void> = [];
  const sender = { id: "test", url: "chrome-extension://test/sidepanel.html?tabId=123" };
  const options = { ...sender, url: "chrome-extension://test/options.html" };
  const view = { type: "TELEMETRY_EVENT", event: { kind: "pageview", surface: "sidepanel" } };

  beforeEach(async () => {
    vi.resetModules();
    vi.stubEnv("WXT_UMAMI_WEBSITE_ID", "11111111-1111-4111-8111-111111111111");
    stored = {};
    storageListeners.length = 0;
    permission = true;
    fetchMock = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("chrome", {
      runtime: { id: "test", getURL: (path: string) => `chrome-extension://test/${path}`, getManifest: () => ({ version: "0.1.0" }), onMessage: { addListener: vi.fn() } },
      permissions: { contains: vi.fn(async () => permission), onRemoved: { addListener: vi.fn() } },
      storage: { onChanged: { addListener: vi.fn((fn) => storageListeners.push(fn)) }, local: {
        get: vi.fn(async () => ({ ...stored })),
        set: vi.fn(async (value) => { Object.assign(stored, value); }),
      } },
    });
    handle = (await import("../../src/lib/telemetry-background")).handleTelemetryMessage;
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  const consent = (enabled: boolean) => ({ type: "TELEMETRY_CONSENT", enabled });

  it("makes no requests or ID until consent, including permission denial", async () => {
    await handle(view, sender);
    permission = false;
    await expect(handle(consent(true), options)).resolves.toEqual({ decided: true, enabled: false });
    await handle(view, sender);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(JSON.stringify(stored)).not.toMatch(/[0-9a-f]{8}-/);
  });

  it("serializes concurrent consent and strips page metadata from pageviews", async () => {
    await Promise.all([handle(consent(true), options), handle(consent(true), options)]);
    const state = JSON.stringify(stored);
    await handle(view, sender);
    expect(JSON.stringify(stored)).toBe(state);
    const payload = JSON.parse(fetchMock.mock.calls[0]![1].body).payload;
    expect(payload.url).toBe("/sidepanel");
    expect(payload.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(payload.name).toBeUndefined();
    expect(payload.referrer).toBeUndefined();
    expect(fetchMock.mock.calls[0]![1].redirect).toBe("error");
    expect(JSON.stringify(payload)).not.toContain("tabId");
  });

  it("rejects untrusted origins, surfaces, arbitrary fields and content scripts", async () => {
    await handle(consent(true), options);
    await handle(view, { ...sender, url: "https://example.org/" });
    await handle(view, { ...sender, id: "other" });
    await handle(view, { ...sender, url: "chrome-extension://test/chat.html" });
    await handle({ ...view, event: { ...view.event, apiKey: "secret" } }, sender);
    await handle(consent(true), sender);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("deletes identity on disable and re-enable generates a new one", async () => {
    await handle(consent(true), options);
    const original = JSON.stringify(stored);
    await handle(consent(false), options);
    await handle(view, sender);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(JSON.stringify(stored)).not.toMatch(/[0-9a-f]{8}-/);
    await handle(consent(true), options);
    expect(JSON.stringify(stored)).not.toBe(original);
  });

  it("requires permission on every send and tolerates network failures", async () => {
    await handle(consent(true), options);
    permission = false;
    await handle(view, sender);
    expect(fetchMock).not.toHaveBeenCalled();
    permission = true;
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await expect(handle(view, sender)).resolves.toBeDefined();
  });

  it("drops a send if data is cleared during its permission check", async () => {
    const { registerTelemetry } = await import("../../src/lib/telemetry-background");
    registerTelemetry();
    await handle(consent(true), options);
    let resolvePermission!: (allowed: boolean) => void;
    vi.mocked(chrome.permissions.contains).mockImplementationOnce(() => new Promise<boolean>((resolve) => {
      resolvePermission = resolve;
    }));
    const pending = handle(view, sender);
    await vi.waitFor(() => expect(resolvePermission).toBeDefined());
    stored = {};
    for (const listener of storageListeners) listener({ telemetry: { oldValue: {} } }, "local");
    resolvePermission(true);
    await pending;
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("honors denied native permission even if another permission covers the origin", async () => {
    const { setTelemetryConsent } = await import("../../src/lib/telemetry");
    chrome.permissions.request = vi.fn(async () => false) as typeof chrome.permissions.request;
    chrome.runtime.sendMessage = vi.fn(async (message) => handle(message, options)) as typeof chrome.runtime.sendMessage;
    await expect(setTelemetryConsent(true)).resolves.toEqual({ decided: true, enabled: false });
    expect(stored.telemetry).toEqual({ decided: true, enabled: false });
    await handle(view, sender);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is inert with no build ID", async () => {
    vi.stubEnv("WXT_UMAMI_WEBSITE_ID", "");
    vi.resetModules();
    handle = (await import("../../src/lib/telemetry-background")).handleTelemetryMessage;
    await handle(consent(true), options);
    await handle(view, sender);
    expect(stored).toEqual({});
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("aborts in-flight sends on disabling and clearing local state", async () => {
    const { registerTelemetry } = await import("../../src/lib/telemetry-background");
    registerTelemetry();
    fetchMock.mockImplementation((_url, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener("abort", () => reject(new Error("aborted")));
    }));
    await handle(consent(true), options);
    const first = handle(view, sender);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await handle(consent(false), options);
    await first;
    expect(fetchMock.mock.calls[0]![1].signal.aborted).toBe(true);
    await handle(consent(true), options);
    const second = handle(view, sender);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    stored = {};
    for (const listener of storageListeners) listener({ telemetry: { oldValue: {} } }, "local");
    await second;
    expect(fetchMock.mock.calls[1]![1].signal.aborted).toBe(true);
    await handle(view, sender);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("limits request telemetry to the protocol/result schema and times out", async () => {
    await handle(consent(true), options);
    const event = {
      kind: "request_finished", surface: "sidepanel", protocol: "openai",
      duration_ms: 123, outcome: "error", error_category: "rate_limit",
    };
    const consentId = (stored.telemetry as { id: string }).id;
    await handle({ type: "TELEMETRY_EVENT", event }, sender);
    expect(fetchMock).not.toHaveBeenCalled();
    await handle({ type: "TELEMETRY_EVENT", event, consentId }, sender);
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body).payload.data).toEqual({
      surface: "sidepanel", protocol: "openai", duration_ms: 123,
      outcome: "error", error_category: "rate_limit", extension_version: "0.1.0",
    });
    await handle({ type: "TELEMETRY_EVENT", event: { ...event, duration_ms: -1 }, consentId }, sender);
    await handle(view, { ...sender, url: "invalid" });
    await handle(consent(false), options);
    await handle(consent(true), options);
    await handle({ type: "TELEMETRY_EVENT", event, consentId }, sender);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockImplementation((_url, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener("abort", () => reject(new Error("timeout")));
    }));
    vi.useFakeTimers();
    try {
      const pending = handle(view, sender);
      await vi.advanceTimersByTimeAsync(5001);
      await pending;
      expect(fetchMock.mock.calls[1]![1].signal.aborted).toBe(true);
    } finally { vi.useRealTimers(); }
  });
});
