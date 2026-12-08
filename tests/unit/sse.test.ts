import { describe, expect, it } from "vitest";
import { parseOpenAIJsonResponse, parseOpenAIStreamData } from "../../src/lib/ai/sse";

describe("parseOpenAIStreamData", () => {
  it("parses text, reasoning and usage", () => {
    expect(
      parseOpenAIStreamData(
        JSON.stringify({
          choices: [{ delta: { content: "hello", reasoning_content: "thinking" } }],
          usage: { prompt_tokens: 10, completion_tokens: 2 },
        }),
      ),
    ).toEqual([
      { type: "reasoning", delta: "thinking" },
      { type: "text", delta: "hello" },
      { type: "usage", promptTokens: 10, completionTokens: 2 },
    ]);
  });

  it("parses finish reasons and DONE", () => {
    expect(
      parseOpenAIStreamData(JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] })),
    ).toEqual([{ type: "done", finishReason: "stop" }]);
    expect(parseOpenAIStreamData("[DONE]")).toEqual([{ type: "done" }]);
  });

  it("surfaces provider errors and malformed data", () => {
    expect(
      parseOpenAIStreamData(JSON.stringify({ error: { message: "rate limited" } })),
    ).toEqual([{ type: "error", message: "rate limited" }]);
    expect(parseOpenAIStreamData("not-json")[0]).toMatchObject({ type: "error" });
  });
});

describe("parseOpenAIJsonResponse", () => {
  it("parses a non-streaming response", () => {
    const events = parseOpenAIJsonResponse({
      choices: [{ message: { content: "hello" }, finish_reason: "stop" }],
      usage: { prompt_tokens: 3, completion_tokens: 1 },
    });
    expect(events).toEqual([
      { type: "text", delta: "hello" },
      { type: "usage", promptTokens: 3, completionTokens: 1 },
      { type: "done", finishReason: "stop" },
    ]);
  });

  it("reports empty content", () => {
    expect(parseOpenAIJsonResponse({ choices: [{ message: {} }] })[0]).toMatchObject({
      type: "error",
    });
  });
});

