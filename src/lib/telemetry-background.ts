import { z } from "zod";
import {
  TELEMETRY_ENDPOINT, TELEMETRY_ORIGIN, TELEMETRY_STORAGE_KEY,
  telemetryEventSchema, telemetryStateSchema, telemetryWebsiteId, type TelemetryStatus,
} from "./telemetry";

const messageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("TELEMETRY_STATUS") }).strict(),
  z.object({ type: z.literal("TELEMETRY_CONSENT"), enabled: z.boolean() }).strict(),
  z.object({ type: z.literal("TELEMETRY_EVENT"), event: telemetryEventSchema, consentId: z.uuid().optional() }).strict(),
]);
let controlQueue: Promise<unknown> = Promise.resolve();
const requests = new Set<AbortController>();
let generation = 0;

function serialize<T>(action: () => Promise<T>): Promise<T> {
  const task = controlQueue.then(action);
  controlQueue = task.catch(() => undefined);
  return task;
}

function cancelRequests(): void {
  generation++;
  for (const controller of requests) controller.abort();
  requests.clear();
}

async function readState() {
  const stored = await chrome.storage.local.get(TELEMETRY_STORAGE_KEY);
  const result = telemetryStateSchema.safeParse(stored[TELEMETRY_STORAGE_KEY]);
  return result.success ? result.data : { decided: false, enabled: false };
}

async function hasPermission(): Promise<boolean> {
  return chrome.permissions.contains({ origins: [TELEMETRY_ORIGIN] });
}

export async function handleTelemetryMessage(
  value: unknown,
  sender: chrome.runtime.MessageSender,
): Promise<TelemetryStatus | { accepted: boolean }> {
  const rejected = { accepted: false };
  if (!telemetryWebsiteId || sender.id !== chrome.runtime.id || !sender.url) return rejected;
  const allowed = ["options.html", "sidepanel.html", "chat.html"];
  const pageUrl = sender.url.split(/[?#]/, 1)[0];
  const trustedPage = allowed.find((path) => pageUrl === chrome.runtime.getURL(path));
  if (!trustedPage) return rejected;
  const parsed = messageSchema.safeParse(value);
  if (!parsed.success) return rejected;
  const message = parsed.data;
  if (message.type !== "TELEMETRY_EVENT" && trustedPage !== "options.html") return rejected;
  if (message.type === "TELEMETRY_EVENT" && trustedPage !== `${message.event.surface}.html`) return rejected;

  if (message.type === "TELEMETRY_CONSENT") {
    if (!message.enabled) cancelRequests();
    return serialize(async () => {
      const current = await readState();
      const enabled = message.enabled && await hasPermission();
      const next = enabled
        ? { decided: true, enabled: true, id: current.enabled && current.id ? current.id : crypto.randomUUID() }
        : { decided: true, enabled: false };
      await chrome.storage.local.set({ [TELEMETRY_STORAGE_KEY]: next });
      return { decided: true, enabled: next.enabled };
    });
  }
  if (message.type === "TELEMETRY_STATUS") {
    return serialize(async () => {
      const current = await readState();
      return { decided: current.decided, enabled: Boolean(current.enabled && current.id && await hasPermission()) };
    });
  }

  const startedGeneration = generation;
  const state = await serialize(readState);
  if (!state.enabled || !state.id) return rejected;
  if (message.event.kind === "request_finished" && message.consentId !== state.id) return rejected;
  if (!(await hasPermission()) || generation !== startedGeneration) return rejected;
  const controller = new AbortController();
  requests.add(controller);
  const timer = setTimeout(() => controller.abort(), 5_000);
  const event = message.event;
  const { kind, surface, ...properties } = event;
  try {
    await fetch(TELEMETRY_ENDPOINT, {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", signal: controller.signal,
      body: JSON.stringify({ type: "event", payload: {
        website: telemetryWebsiteId, id: state.id,
        hostname: "sidebuddy", url: `/${surface}`,
        ...(kind === "request_finished" ? { name: "chat_request_finished" } : {}),
        data: { ...properties, surface, extension_version: chrome.runtime.getManifest().version },
      } }),
    });
  } catch {
    // Telemetry is best effort; it must never affect a model request or user action.
  } finally {
    clearTimeout(timer);
    requests.delete(controller);
  }
  return { accepted: true };
}

export function registerTelemetry(): void {
  if (!telemetryWebsiteId) return;
  chrome.runtime.onMessage.addListener((value: unknown, sender, respond) => {
    if (!value || typeof value !== "object" || !("type" in value) ||
        typeof value.type !== "string" || !value.type.startsWith("TELEMETRY_")) return;
    void handleTelemetryMessage(value, sender).then(respond).catch(() => respond({ accepted: false }));
    return true;
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[TELEMETRY_STORAGE_KEY]) return;
    const next = telemetryStateSchema.safeParse(changes[TELEMETRY_STORAGE_KEY].newValue);
    if (!next.success || !next.data.enabled) cancelRequests();
  });
  chrome.permissions.onRemoved.addListener(() => {
    void serialize(async () => {
      if (await hasPermission()) return;
      cancelRequests();
      const state = await readState();
      if (state.enabled) await chrome.storage.local.set({ [TELEMETRY_STORAGE_KEY]: { decided: true, enabled: false } });
    }).catch(() => undefined);
  });
}
