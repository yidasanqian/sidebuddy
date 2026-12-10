import { z } from "zod";
import type { ProviderProtocol } from "../types/chat";

export const TELEMETRY_ORIGIN = "https://gateway.umami.is/*";
export const TELEMETRY_ENDPOINT = "https://gateway.umami.is/api/send";
export const TELEMETRY_STORAGE_KEY = "telemetry";
const website = z.uuid().safeParse(import.meta.env.WXT_UMAMI_WEBSITE_ID);
export const telemetryWebsiteId = website.success ? website.data : null;
export const telemetryStateSchema = z.object({ decided: z.boolean(), enabled: z.boolean(), id: z.uuid().optional() });

const surface = z.enum(["sidepanel", "chat"]);
export const telemetryEventSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("pageview"), surface }).strict(),
  z.object({
    kind: z.literal("request_finished"),
    surface,
    protocol: z.enum(["openai", "openai-chat", "anthropic", "google"]),
    duration_ms: z.number().finite().nonnegative().max(86_400_000),
    outcome: z.enum(["success", "error", "stopped"]),
    error_category: z.enum(["authentication", "rate_limit", "upstream", "empty_response", "other"]).optional(),
  }).strict().refine((event) => (event.outcome === "error") === (event.error_category !== undefined)),
]);
export type TelemetryEvent = z.infer<typeof telemetryEventSchema>;
export type TelemetryStatus = { decided: boolean; enabled: boolean };

export async function getTelemetryStatus(): Promise<TelemetryStatus> {
  if (!telemetryWebsiteId) return { decided: true, enabled: false };
  return chrome.runtime.sendMessage({ type: "TELEMETRY_STATUS" });
}

// Request permission directly in the click handler's gesture, before any await.
export async function setTelemetryConsent(enabled: boolean): Promise<TelemetryStatus> {
  if (!telemetryWebsiteId) return { decided: true, enabled: false };
  const granted = enabled && await chrome.permissions.request({ origins: [TELEMETRY_ORIGIN] });
  return chrome.runtime.sendMessage({ type: "TELEMETRY_CONSENT", enabled: granted });
}

export async function trackTelemetry(event: TelemetryEvent, consentId?: string): Promise<void> {
  if (!telemetryWebsiteId) return;
  try {
    await chrome.runtime.sendMessage({ type: "TELEMETRY_EVENT", event, ...(consentId ? { consentId } : {}) });
  } catch {
    // Statistics must not interrupt chat, including when the extension is reloaded.
  }
}

export async function getRequestConsentId(): Promise<string | undefined> {
  if (!telemetryWebsiteId) return;
  try {
    const stored = await chrome.storage.local.get(TELEMETRY_STORAGE_KEY);
    const state = telemetryStateSchema.safeParse(stored[TELEMETRY_STORAGE_KEY]);
    if (state.success && state.data.enabled) return state.data.id;
  } catch {
    // Skip reporting if the consent at the start of the request is unknown.
  }
}

export function trackRequestFinished(input: {
  surface: "sidepanel" | "chat";
  protocol: ProviderProtocol;
  duration: number;
  status: "complete" | "stopped" | "error";
  errorStatus?: number;
  emptyResponse: boolean;
  consentId: string;
}): void {
  const { surface, protocol, duration, status, errorStatus, emptyResponse } = input;
  let category: Extract<TelemetryEvent, { kind: "request_finished" }>["error_category"];
  if (status === "error") {
    if (errorStatus === 401 || errorStatus === 403) category = "authentication";
    else if (errorStatus === 429) category = "rate_limit";
    else if (errorStatus !== undefined && errorStatus >= 500) category = "upstream";
    else category = emptyResponse ? "empty_response" : "other";
  }
  void trackTelemetry({
    kind: "request_finished", surface, protocol,
    duration_ms: Math.min(86_400_000, Math.max(0, Math.round(duration))),
    outcome: status === "complete" ? "success" : status,
    ...(category ? { error_category: category } : {}),
  }, input.consentId);
}
