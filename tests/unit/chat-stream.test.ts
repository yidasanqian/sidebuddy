import { describe, expect, it, vi } from "vitest";
import { simulateReadableStream } from "ai";
import type { LanguageModelV4StreamPart } from "@ai-sdk/provider";
import { MockLanguageModelV4 } from "ai/test";
import { streamChat } from "../../src/lib/ai/chat";
import type {
  ChatMessage,
  ProviderProfile,
  ReasoningEffort,
  StreamEvent,
} from "../../src/types/chat";

const profile: ProviderProfile = {
  id: "p1",
  name: "Mock",
  protocol: "openai",
  baseUrl: "https://api.example.com/v1",
  model: "mock-model",
  keyStorage: "local",
  createdAt: 1,
  updatedAt: 1,
};

const userMessage: ChatMessage = {
  id: "u1",
  conversationId: "c1",
  role: "user",
  content: "hello",
  status: "complete",
  createdAt: 1,
};

async function collectModelEvents(
  model: MockLanguageModelV4,
  reasoning?: ReasoningEffort,
): Promise<StreamEvent[]> {
  const events: StreamEvent[] = [];
  for await (const event of streamChat({
    profile,
    apiKey: "",
    history: [],
    userMessage,
    model,
    reasoning,
  })) {
    events.push(event);
  }
  return events;
}

describe("AI SDK stream adapter", () => {
  it("marks actual provider fetches, excluding local setup failures", async () => {
    const onRequestStart = vi.fn();
    const fetcher = vi.fn(async () => {
      expect(onRequestStart).toHaveBeenCalledTimes(1);
      return new Response(JSON.stringify({ error: { message: "limited", type: "rate_limit_error" } }), {
        status: 429, headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetcher);
    try {
      const events: StreamEvent[] = [];
      for await (const event of streamChat({ profile, apiKey: "test", history: [], userMessage, onRequestStart })) {
        events.push(event);
      }
      expect(events.at(-1)).toMatchObject({ type: "error", status: 429 });
      expect(fetcher).toHaveBeenCalledTimes(1);
      onRequestStart.mockClear();
      const invalid = streamChat({
        profile: { ...profile, baseUrl: "invalid" }, apiKey: "test", history: [], userMessage, onRequestStart,
      });
      await expect(invalid.next()).rejects.toThrow();
      expect(onRequestStart).not.toHaveBeenCalled();
      expect(fetcher).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("maps text, reasoning, usage and finish parts", async () => {
    const model = new MockLanguageModelV4({
      doStream: async () => ({
        stream: simulateReadableStream<LanguageModelV4StreamPart>({
          chunks: [
            { type: "stream-start" as const, warnings: [] },
            { type: "reasoning-start" as const, id: "r1" },
            { type: "reasoning-delta" as const, id: "r1", delta: "thinking" },
            { type: "reasoning-end" as const, id: "r1" },
            { type: "text-start" as const, id: "t1" },
            { type: "text-delta" as const, id: "t1", delta: "Hello" },
            { type: "text-delta" as const, id: "t1", delta: " world" },
            { type: "text-end" as const, id: "t1" },
            {
              type: "finish" as const,
              finishReason: { unified: "stop" as const, raw: "stop" },
              usage: {
                inputTokens: { total: 3, noCache: 3, cacheRead: 0, cacheWrite: 0 },
                outputTokens: { total: 2, text: 2, reasoning: 0 },
              },
            },
          ],
          chunkDelayInMs: 0,
        }),
      }),
    });

    const events = await collectModelEvents(model);
    expect(events.filter((event) => event.type === "text")).toEqual([
      { type: "text", delta: "Hello" },
      { type: "text", delta: " world" },
    ]);
    expect(events.find((event) => event.type === "reasoning")).toEqual({
      type: "reasoning",
      delta: "thinking",
    });
    expect(events.find((event) => event.type === "usage")).toEqual({
      type: "usage",
      promptTokens: 3,
      completionTokens: 2,
    });
    expect(events.at(-1)).toEqual({ type: "done", finishReason: "stop" });
  });

  it("surfaces error parts as stream errors", async () => {
    const model = new MockLanguageModelV4({
      doStream: async () => ({
        stream: simulateReadableStream<LanguageModelV4StreamPart>({
          chunks: [
            { type: "stream-start" as const, warnings: [] },
            { type: "error" as const, error: new Error("boom") },
          ],
          chunkDelayInMs: 0,
        }),
      }),
    });

    const events = await collectModelEvents(model);
    expect(events.at(-1)).toMatchObject({ type: "error", message: "boom" });
  });

  it("forwards the reasoning level to the model call", async () => {
    let receivedReasoning: unknown;
    const model = new MockLanguageModelV4({
      doStream: async (options) => {
        receivedReasoning = options.reasoning;
        return {
          stream: simulateReadableStream<LanguageModelV4StreamPart>({
            chunks: [
              { type: "stream-start" as const, warnings: [] },
              {
                type: "text-start" as const,
                id: "t1",
              },
              { type: "text-delta" as const, id: "t1", delta: "OK" },
              { type: "text-end" as const, id: "t1" },
              {
                type: "finish" as const,
                finishReason: { unified: "stop" as const, raw: "stop" },
                usage: {
                  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
                  outputTokens: { total: 1, text: 1, reasoning: 0 },
                },
              },
            ],
            chunkDelayInMs: 0,
          }),
        };
      },
    });

    await collectModelEvents(model, "max");
    expect(receivedReasoning).toBe("max");
  });
});

