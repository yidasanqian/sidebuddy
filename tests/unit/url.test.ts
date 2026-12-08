import { describe, expect, it } from "vitest";
import { normalizeProviderBaseUrl, validateApiUrl } from "../../src/lib/ai/url";

describe("provider URLs", () => {
  it("normalizes trailing slashes without changing the provider path", () => {
    expect(normalizeProviderBaseUrl("https://api.openai.com/v1/")).toBe(
      "https://api.openai.com/v1",
    );
    expect(normalizeProviderBaseUrl("https://api.anthropic.com/v1")).toBe(
      "https://api.anthropic.com/v1",
    );
  });

  it("allows local http endpoints", () => {
    expect(normalizeProviderBaseUrl("http://127.0.0.1:11434/v1")).toBe(
      "http://127.0.0.1:11434/v1",
    );
  });

  it("rejects remote plain http", () => {
    expect(() => validateApiUrl("http://api.example.com/v1")).toThrow(/HTTPS/);
  });

  it("rejects credentials in the URL", () => {
    expect(() => validateApiUrl("https://user:pass@api.example.com/v1")).toThrow(/credentials/);
  });
});

