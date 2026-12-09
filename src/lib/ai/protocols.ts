import type { ProviderProtocol } from "../../types/chat";

export const PROTOCOL_LABELS: Record<ProviderProtocol, string> = {
  openai: "OpenAI Responses",
  "openai-chat": "OpenAI Chat Completions",
  anthropic: "Anthropic Messages",
  google: "Gemini",
};

export const DEFAULT_BASE_URLS: Record<ProviderProtocol, string> = {
  openai: "https://api.openai.com/v1",
  "openai-chat": "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com/v1",
  google: "https://generativelanguage.googleapis.com/v1beta",
};
