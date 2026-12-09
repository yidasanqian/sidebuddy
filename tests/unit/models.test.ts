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

    expect(models).toEqual(["a-model", "z-model"]);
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

  it("flattens Gemini model names and removes the models/ prefix", async () => {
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

    expect(models).toEqual(["gemini-2.5-flash", "gemini-2.5-pro"]);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models");
    expect(init.headers).toMatchObject({ "x-goog-api-key": "google-test" });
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
