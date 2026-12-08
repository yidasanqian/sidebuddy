import { describe, expect, it } from "vitest";
import { normalizeBaseUrl } from "../../src/lib/ai/url";

describe("normalizeBaseUrl", () => {
  it("appends the chat completions path", () => {
    const result = normalizeBaseUrl("https://api.openai.com/v1/");
    expect(result.chatUrl).toBe("https://api.openai.com/v1/chat/completions");
    expect(result.modelsUrl).toBe("https://api.openai.com/v1/models");
    expect(result.originPattern).toBe("https://api.openai.com/*");
  });

  it("accepts a complete chat completions endpoint", () => {
    const result = normalizeBaseUrl("https://gateway.example.com/v1/chat/completions");
    expect(result.chatUrl).toBe("https://gateway.example.com/v1/chat/completions");
    expect(result.modelsUrl).toBe("https://gateway.example.com/v1/models");
  });

  it("allows local http endpoints", () => {
    expect(normalizeBaseUrl("http://127.0.0.1:11434/v1").chatUrl).toBe(
      "http://127.0.0.1:11434/v1/chat/completions",
    );
    expect(normalizeBaseUrl("http://localhost:1234/v1").modelsUrl).toBe(
      "http://localhost:1234/v1/models",
    );
  });

  it("rejects remote plain http", () => {
    expect(() => normalizeBaseUrl("http://api.example.com/v1")).toThrow(/HTTPS/);
  });

  it("rejects credentials in the URL", () => {
    expect(() => normalizeBaseUrl("https://user:pass@api.example.com/v1")).toThrow(/credentials/);
  });
});

