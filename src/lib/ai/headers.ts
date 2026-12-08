import type { ProviderProfile } from "../../types/chat";

function hasHeader(headers: Record<string, string>, name: string): boolean {
  return Object.keys(headers).some((key) => key.toLowerCase() === name);
}

export function buildRequestHeaders(profile: ProviderProfile, apiKey: string): Headers {
  const headers = new Headers();
  headers.set("Content-Type", "application/json");

  const custom = profile.customHeaders ?? {};
  for (const [key, value] of Object.entries(custom)) {
    if (key.trim() && typeof value === "string") {
      headers.set(key.trim(), value);
    }
  }

  const hasAuthorization = hasHeader(custom, "authorization");
  const hasApiKeyHeader = hasHeader(custom, "api-key");
  if (apiKey && !hasAuthorization && !hasApiKeyHeader) {
    headers.set("Authorization", `Bearer ${apiKey}`);
  }

  return headers;
}

