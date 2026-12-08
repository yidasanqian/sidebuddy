import type { ProviderProfile } from "../../types/chat";
import { ChatApiError } from "./errors";
import { buildRequestHeaders } from "./headers";
import { normalizeBaseUrl } from "./url";

export async function fetchModels(profile: ProviderProfile, apiKey: string): Promise<string[]> {
  const endpoints = normalizeBaseUrl(profile.baseUrl);
  const headers = buildRequestHeaders(profile, apiKey);
  headers.delete("Content-Type");

  const response = await fetch(endpoints.modelsUrl, { headers });
  if (!response.ok) {
    throw new ChatApiError(`HTTP ${response.status}`, response.status);
  }
  const payload = (await response.json()) as { data?: Array<{ id?: unknown }> };
  return (payload.data ?? [])
    .map((item) => item.id)
    .filter((id): id is string => typeof id === "string" && id.length > 0);
}

