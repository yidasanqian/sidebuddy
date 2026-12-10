import { streamText, type LanguageModel, type ModelMessage } from "ai";
import type {
  ChatMessage,
  PageContext,
  ProviderProfile,
  ReasoningEffort,
  StreamEvent,
} from "../../types/chat";
import { isAbortError, toChatApiError } from "./errors";
import { createLanguageModel } from "./provider";
import { buildPrompt } from "./prompt";

export type StreamChatOptions = {
  profile: ProviderProfile;
  apiKey: string;
  history: ChatMessage[];
  userMessage: ChatMessage;
  pageContext?: PageContext | null;
  selection?: string;
  signal?: AbortSignal;
  model?: LanguageModel;
  modelId?: string;
  reasoning?: ReasoningEffort;
  onRequestStart?: () => void;
};

export async function* streamChat(options: StreamChatOptions): AsyncGenerator<StreamEvent> {
  const { profile, apiKey, history, userMessage, pageContext, selection, signal } = options;
  const fetcher: typeof fetch | undefined = options.onRequestStart && ((input, init) => {
    if (!init?.signal?.aborted) options.onRequestStart?.();
    return fetch(input, init);
  });
  const model = options.model ?? createLanguageModel(profile, apiKey, options.modelId, fetcher);
  const prompt = buildPrompt({
    history,
    userText: userMessage.content,
    pageContext,
    selection,
  });

  try {
    const result = streamText({
      model,
      system: prompt.system,
      messages: prompt.messages as ModelMessage[],
      temperature: profile.temperature,
      maxOutputTokens: profile.maxTokens,
      reasoning:
        options.reasoning === "provider-default" ? undefined : options.reasoning,
      abortSignal: signal,
      maxRetries: 0,
    });

    for await (const part of result.stream) {
      if (part.type === "text-delta") {
        yield { type: "text", delta: part.text };
      } else if (part.type === "reasoning-delta") {
        yield { type: "reasoning", delta: part.text };
      } else if (part.type === "finish") {
        yield {
          type: "usage",
          promptTokens: part.totalUsage.inputTokens ?? undefined,
          completionTokens: part.totalUsage.outputTokens ?? undefined,
        };
        yield { type: "done", finishReason: part.finishReason };
        return;
      } else if (part.type === "abort") {
        yield { type: "done", finishReason: "aborted" };
        return;
      } else if (part.type === "error") {
        const error = toChatApiError(part.error);
        yield { type: "error", message: error.message, status: error.status };
        return;
      }
    }
    yield { type: "done" };
  } catch (error) {
    if (isAbortError(error)) {
      yield { type: "done", finishReason: "aborted" };
      return;
    }
    throw toChatApiError(error);
  }
}

