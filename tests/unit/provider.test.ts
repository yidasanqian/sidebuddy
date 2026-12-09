import { describe, expect, it } from "vitest";
import { createLanguageModel } from "../../src/lib/ai/provider";
import type { ProviderProfile } from "../../src/types/chat";

function profile(protocol: ProviderProfile["protocol"]): ProviderProfile {
  const baseUrls: Record<ProviderProfile["protocol"], string> = {
    openai: "https://api.openai.com/v1",
    "openai-chat": "https://api.openai.com/v1",
    anthropic: "https://api.anthropic.com/v1",
    google: "https://generativelanguage.googleapis.com/v1beta",
  };
  return {
    id: "p1",
    name: "Provider",
    protocol,
    baseUrl: baseUrls[protocol],
    model: "test-model",
    keyStorage: "local",
    createdAt: 1,
    updatedAt: 1,
  };
}

describe("createLanguageModel", () => {
  it("creates every supported protocol's model", () => {
    const openaiResponses = createLanguageModel(profile("openai"), "sk-test");
    const openaiChat = createLanguageModel(profile("openai-chat"), "sk-test");
    const customChat = createLanguageModel(
      profile("openai-chat"),
      "sk-test",
      "custom-model",
    );
    const anthropic = createLanguageModel(profile("anthropic"), "sk-test");
    const google = createLanguageModel(profile("google"), "sk-test");

    expect(openaiResponses.modelId).toBe("test-model");
    expect(openaiResponses.provider).toBe("openai.responses");
    expect(openaiChat.modelId).toBe("test-model");
    expect(openaiChat.provider).toBe("openai.chat");
    expect(customChat.modelId).toBe("custom-model");
    expect(anthropic.provider).toContain("anthropic");
    expect(google.provider).toContain("google");
  });
});

