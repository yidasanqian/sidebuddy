import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchProviderModels } from "../../src/lib/ai/models";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchProviderModels", () => {
  it("loads OpenAI-compatible models with auth and custom headers", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [{ id: "z-model" }, { id: "a-model" }, { id: "a-model" }],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const models = await fetchProviderModels({
      protocol: "openai-chat",
      baseUrl: "https://api.example.com/v1/",
      apiKey: "sk-test",
      customHeaders: { "X-Test": "1" },
    });

    expect(models).toEqual([
      { id: "a-model", label: "a-model" },
      { id: "z-model", label: "z-model" },
    ]);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.example.com/v1/models");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer sk-test",
      "X-Test": "1",
    });
  });

  it("uses Anthropic's model list headers", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: [{ id: "claude-test" }] }));
    vi.stubGlobal("fetch", fetchMock);

    await fetchProviderModels({
      protocol: "anthropic",
      baseUrl: "https://api.anthropic.com/v1",
      apiKey: "sk-ant-test",
    });

    const [, init] = fetchMock.mock.calls[0]!;
    expect(init.headers).toMatchObject({
      "x-api-key": "sk-ant-test",
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    });
  });

  it("removes the models/ prefix from Gemini IDs and keeps the original names as labels", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        models: [
          { name: "models/gemini-2.5-pro" },
          { name: "models/gemini-2.5-flash" },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const models = await fetchProviderModels({
      protocol: "google",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      apiKey: "google-test",
    });

    expect(models).toEqual([
      { id: "gemini-2.5-flash", label: "models/gemini-2.5-flash" },
      { id: "gemini-2.5-pro", label: "models/gemini-2.5-pro" },
    ]);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models");
    expect(init.headers).toMatchObject({ "x-goog-api-key": "google-test" });
  });

  it("prefers name, then display_name, then the model ID as the label", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [
          { id: "named-id", name: "  Friendly Name  ", display_name: "Ignored" },
          { id: "display-id", name: "  ", display_name: "  Display Name  " },
          { id: "fallback-id", name: 7, display_name: " " },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchProviderModels({
        protocol: "openai",
        baseUrl: "https://api.example.com/v1",
        apiKey: "",
      }),
    ).resolves.toEqual([
      { id: "display-id", label: "Display Name" },
      { id: "fallback-id", label: "fallback-id" },
      { id: "named-id", label: "Friendly Name" },
    ]);
  });

  it("surfaces the provider error message", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: { message: "invalid key" } }, 401),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchProviderModels({
        protocol: "openai",
        baseUrl: "https://api.openai.com/v1",
        apiKey: "bad-key",
      }),
    ).rejects.toThrow("401: invalid key");
  });
});
