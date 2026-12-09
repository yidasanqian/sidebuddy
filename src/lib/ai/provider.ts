import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModelV4 } from "@ai-sdk/provider";
import type { ProviderProfile } from "../../types/chat";
import { normalizeProviderBaseUrl } from "./url";

export function createLanguageModel(
  profile: ProviderProfile,
  apiKey: string,
): LanguageModelV4 {
  const baseURL = normalizeProviderBaseUrl(profile.baseUrl);
  const common = {
    apiKey,
    baseURL,
    headers: profile.customHeaders,
  };

  switch (profile.protocol) {
    case "openai":
      return createOpenAI(common).responses(profile.model);
    case "openai-chat":
      return createOpenAI(common).chat(profile.model);
    case "anthropic":
      return createAnthropic({
        ...common,
        headers: {
          "anthropic-dangerous-direct-browser-access": "true",
          ...profile.customHeaders,
        },
      }).messages(profile.model);
    case "google":
      return createGoogle(common)(profile.model);
  }
}

