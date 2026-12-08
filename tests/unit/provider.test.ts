import { describe, expect, it } from "vitest";
import { createLanguageModel } from "../../src/lib/ai/provider";
import type { ProviderProfile } from "../../src/types/chat";

function profile(protocol: ProviderProfile["protocol"]): ProviderProfile {
  return {
    id: "p1",
    name: "Provider",
    protocol,
    baseUrl:
      protocol === "openai"
        ? "https://api.openai.com/v1"
        : protocol === "anthropic"
          ? "https://api.anthropic.com/v1"
          : "https://generativelanguage.googleapis.com/v1beta",
    model: "test-model",
    keyStorage: "local",
    createdAt: 1,
    updatedAt: 1,
  };
}

describe("createLanguageModel", () => {
  it("creates OpenAI Responses, Anthropic Messages and Gemini models", () => {
    const openai = createLanguageModel(profile("openai"), "sk-test");
    const anthropic = createLanguageModel(profile("anthropic"), "sk-test");
    const google = createLanguageModel(profile("google"), "sk-test");

    expect(openai.modelId).toBe("test-model");
    expect(openai.provider).toContain("openai");
    expect(anthropic.provider).toContain("anthropic");
    expect(google.provider).toContain("google");
  });
});

