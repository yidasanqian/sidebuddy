import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { streamChat } from "../../src/lib/ai/client";
import { ChatApiError } from "../../src/lib/ai/errors";
import type { ProviderProfile, StreamEvent } from "../../src/types/chat";
import { startMockOpenAIServer } from "../fixtures/mock-openai-server";

let server: Awaited<ReturnType<typeof startMockOpenAIServer>>;

function profile(model: string): ProviderProfile {
  return {
    id: "test",
    name: "Mock",
    baseUrl: server.baseUrl,
    model,
    keyStorage: "local",
    createdAt: 1,
    updatedAt: 1,
  };
}

async function collect(model: string, signal?: AbortSignal): Promise<StreamEvent[]> {
  const events: StreamEvent[] = [];
  for await (const event of streamChat({
    profile: profile(model),
    apiKey: "sk-test-sidebuddy",
    messages: [{ role: "user", content: "hi" }],
    signal,
  })) {
    events.push(event);
  }
  return events;
}

describe("OpenAI-compatible client", () => {
  beforeAll(async () => {
    server = await startMockOpenAIServer();
  });

  afterAll(async () => {
    await server.close();
  });

  it("streams text, reasoning and usage", async () => {
    const events = await collect("mock-model");
    expect(events.filter((event) => event.type === "text").map((event) => event.delta).join("")).toBe(
      "Hello world",
    );
    expect(events.some((event) => event.type === "reasoning")).toBe(true);
    expect(events.some((event) => event.type === "usage")).toBe(true);
    expect(events.at(-1)?.type).toBe("done");
  });

  it("parses a non-streaming JSON response", async () => {
    const events = await collect("mock-json");
    expect(events.find((event) => event.type === "text")).toEqual({
      type: "text",
      delta: "json answer",
    });
    expect(events.at(-1)?.type).toBe("done");
  });

  it("maps HTTP errors to ChatApiError", async () => {
    await expect(collect("mock-401")).rejects.toMatchObject({
      name: "ChatApiError",
      status: 401,
      message: "invalid api key",
    } satisfies Partial<ChatApiError>);
  });

  it("does not call the provider when already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const events = await collect("mock-model", controller.signal);
    expect(events).toEqual([{ type: "done", finishReason: "aborted" }]);
  });
});

