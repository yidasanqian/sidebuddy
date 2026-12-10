import type { ProviderProtocol } from "../../types/chat";
import { normalizeProviderBaseUrl } from "./url";

type FetchProviderModelsOptions = {
  protocol: ProviderProtocol;
  baseUrl: string;
  apiKey: string;
  customHeaders?: Record<string, string>;
};

type JsonRecord = Record<string, unknown>;

export type ProviderModel = {
  id: string;
  label: string;
};

function buildHeaders(options: FetchProviderModelsOptions): Record<string, string> {
  const headers: Record<string, string> = {};
  const { protocol, apiKey } = options;

  if (protocol === "openai" || protocol === "openai-chat") {
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  } else if (protocol === "anthropic") {
    if (apiKey) headers["x-api-key"] = apiKey;
    headers["anthropic-version"] = "2023-06-01";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
  } else if (apiKey) {
    headers["x-goog-api-key"] = apiKey;
  }

  return { ...headers, ...options.customHeaders };
}

function toRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

function readLabel(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function extractModels(payload: unknown): ProviderModel[] {
  const body = toRecord(payload);
  if (!body) return [];

  const entries = [
    ...(Array.isArray(body.data) ? body.data : []),
    ...(Array.isArray(body.models) ? body.models : []),
  ];
  const unique = new Map<string, ProviderModel>();
  for (const entry of entries) {
    const record = toRecord(entry);
    if (!record) continue;
    const rawId = typeof record.id === "string" ? record.id : record.name;
    if (typeof rawId !== "string" || !rawId.trim()) continue;
    const id = rawId.replace(/^models\//, "");
    if (!id || unique.has(id)) continue;
    const label = readLabel(record.name) || readLabel(record.display_name) || id;
    unique.set(id, { id, label });
  }
  return [...unique.values()].sort((left, right) => left.id.localeCompare(right.id));
}

function errorMessageFromPayload(payload: unknown): string | null {
  const body = toRecord(payload);
  if (!body) return null;

  const error = body.error;
  if (typeof error === "string") return error;

  const errorRecord = toRecord(error);
  if (errorRecord && typeof errorRecord.message === "string") return errorRecord.message;
  if (typeof body.message === "string") return body.message;
  return null;
}

async function responseErrorMessage(response: Response): Promise<string> {
  const text = await response.text();
  if (text) {
    try {
      const message = errorMessageFromPayload(JSON.parse(text) as unknown);
      if (message) return `${response.status}: ${message}`;
    } catch {
      return `${response.status}: ${text.slice(0, 200)}`;
    }
  }
  return `${response.status} ${response.statusText}`.trim();
}

export async function fetchProviderModels(
  options: FetchProviderModelsOptions,
): Promise<ProviderModel[]> {
  const baseUrl = normalizeProviderBaseUrl(options.baseUrl);
  const response = await fetch(`${baseUrl}/models`, {
    method: "GET",
    headers: buildHeaders(options),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) throw new Error(await responseErrorMessage(response));

  return extractModels(await response.json());
}
