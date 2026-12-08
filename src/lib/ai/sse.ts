import type { StreamEvent } from "../../types/chat";
import { extractErrorMessage } from "./errors";

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return value && typeof value === "object" ? (value as UnknownRecord) : null;
}

function numberOrUndefined(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

export function parseOpenAIStreamData(data: string): StreamEvent[] {
  if (data === "[DONE]") return [{ type: "done" }];

  let payload: unknown;
  try {
    payload = JSON.parse(data);
  } catch {
    return [{ type: "error", message: "The model provider returned malformed stream data" }];
  }

  const object = asRecord(payload);
  if (!object) {
    return [{ type: "error", message: "The model provider returned an empty event" }];
  }

  if (object.error) {
    return [
      {
        type: "error",
        message: extractErrorMessage(object.error) || "The model provider returned an error",
      },
    ];
  }

  const events: StreamEvent[] = [];
  const choices = Array.isArray(object.choices) ? object.choices : [];
  const firstChoice = asRecord(choices[0]);
  const delta = asRecord(firstChoice?.delta);

  const reasoning = delta?.reasoning_content ?? delta?.reasoning;
  if (typeof reasoning === "string" && reasoning) {
    events.push({ type: "reasoning", delta: reasoning });
  }

  if (typeof delta?.content === "string" && delta.content) {
    events.push({ type: "text", delta: delta.content });
  }

  const usage = asRecord(object.usage);
  if (usage) {
    events.push({
      type: "usage",
      promptTokens: numberOrUndefined(usage.prompt_tokens),
      completionTokens: numberOrUndefined(usage.completion_tokens),
    });
  }

  if (firstChoice?.finish_reason) {
    events.push({ type: "done", finishReason: String(firstChoice.finish_reason) });
  }

  return events;
}

export function parseOpenAIJsonResponse(payload: unknown): StreamEvent[] {
  const object = asRecord(payload);
  if (!object) {
    return [{ type: "error", message: "The model provider returned an empty response" }];
  }
  if (object.error) {
    return [
      {
        type: "error",
        message: extractErrorMessage(object.error) || "The model provider returned an error",
      },
    ];
  }

  const choices = Array.isArray(object.choices) ? object.choices : [];
  const firstChoice = asRecord(choices[0]);
  const message = asRecord(firstChoice?.message);
  const events: StreamEvent[] = [];

  const reasoning = message?.reasoning_content ?? message?.reasoning;
  if (typeof reasoning === "string" && reasoning) {
    events.push({ type: "reasoning", delta: reasoning });
  }
  if (typeof message?.content === "string" && message.content) {
    events.push({ type: "text", delta: message.content });
  }

  const usage = asRecord(object.usage);
  if (usage) {
    events.push({
      type: "usage",
      promptTokens: numberOrUndefined(usage.prompt_tokens),
      completionTokens: numberOrUndefined(usage.completion_tokens),
    });
  }

  if (events.length === 0) {
    return [{ type: "error", message: "The model returned no content" }];
  }
  events.push({ type: "done", finishReason: firstChoice?.finish_reason as string | undefined });
  return events;
}

