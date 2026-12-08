import { EventSourceParserStream } from "eventsource-parser/stream";
import type { ChatRequestMessage, ProviderProfile, StreamEvent } from "../../types/chat";
import { SESSION_TIMEOUT_MS } from "../constants";
import { ChatApiError, createApiError, isAbortError, isTimeoutError } from "./errors";
import { buildRequestHeaders } from "./headers";
import { parseOpenAIJsonResponse, parseOpenAIStreamData } from "./sse";
import { normalizeBaseUrl } from "./url";

export type StreamChatOptions = {
  profile: ProviderProfile;
  apiKey: string;
  messages: ChatRequestMessage[];
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
};

function buildBody(profile: ProviderProfile, messages: ChatRequestMessage[]) {
  return {
    model: profile.model,
    messages,
    stream: true,
    ...(profile.temperature !== undefined ? { temperature: profile.temperature } : {}),
    ...(profile.maxTokens !== undefined ? { max_tokens: profile.maxTokens } : {}),
  };
}

export async function* streamChat(options: StreamChatOptions): AsyncGenerator<StreamEvent> {
  const { profile, apiKey, messages, signal, fetchImpl = fetch } = options;
  const endpoints = normalizeBaseUrl(profile.baseUrl);
  const headers = buildRequestHeaders(profile, apiKey);

  const controller = new AbortController();
  const abortFromCaller = () => controller.abort(signal?.reason);
  if (signal?.aborted) {
    yield { type: "done", finishReason: "aborted" };
    return;
  }
  signal?.addEventListener("abort", abortFromCaller, { once: true });
  const timeout = setTimeout(() => {
    controller.abort(new DOMException("Request timed out", "TimeoutError"));
  }, SESSION_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetchImpl(endpoints.chatUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(buildBody(profile, messages)),
      signal: controller.signal,
    });
  } catch (error) {
    if (isAbortError(error)) {
      if (isTimeoutError(error) || isTimeoutError(controller.signal.reason)) {
        throw new ChatApiError("The request timed out");
      }
      yield { type: "done", finishReason: "aborted" };
      return;
    }
    throw new ChatApiError(
      error instanceof Error ? error.message : "Unable to reach the model provider",
    );
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abortFromCaller);
  }

  if (!response.ok) {
    const raw = await response.text();
    let payload: unknown = raw;
    try {
      payload = JSON.parse(raw);
    } catch {
      // Keep the raw body; some gateways return plain text errors.
    }
    throw createApiError(response.status, payload, `The model provider returned HTTP ${response.status}`);
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");

  if (isJson) {
    const payload = await response.json();
    for (const event of parseOpenAIJsonResponse(payload)) {
      yield event;
      if (event.type === "error" || event.type === "done") return;
    }
    return;
  }

  if (!response.body) {
    throw new ChatApiError("The model provider returned an empty response body");
  }

  const eventStream = response.body
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(new EventSourceParserStream({ onError: "terminate" }));

  try {
    for await (const message of eventStream) {
      const events = parseOpenAIStreamData(message.data);
      for (const event of events) {
        yield event;
        if (event.type === "error" || event.type === "done") return;
      }
    }
    yield { type: "done" };
  } catch (error) {
    if (isAbortError(error)) {
      yield { type: "done", finishReason: "aborted" };
      return;
    }
    throw new ChatApiError(
      error instanceof Error ? error.message : "The model stream ended unexpectedly",
    );
  }
}

