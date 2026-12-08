import { describe, expect, it } from "vitest";
import type { ChatMessage, PageContext } from "../../src/types/chat";
import {
  buildPrompt,
  resolvePrompt,
  selectionPrompt,
  trimMessages,
} from "../../src/lib/ai/prompt";

const page: PageContext = {
  title: "Test page",
  url: "https://example.com",
  markdown: "Page content",
  truncated: false,
  capturedAt: 1,
};

const history: ChatMessage[] = [
  {
    id: "u1",
    conversationId: "c1",
    role: "user",
    content: "Earlier question",
    status: "complete",
    createdAt: 1,
  },
  {
    id: "a1",
    conversationId: "c1",
    role: "assistant",
    content: "Earlier answer",
    status: "complete",
    createdAt: 2,
  },
  {
    id: "bad",
    conversationId: "c1",
    role: "assistant",
    content: "failed",
    status: "error",
    createdAt: 3,
  },
];

describe("buildRequestMessages", () => {
  it("adds system, history, page and selection blocks", () => {
    const prompt = buildPrompt({
      history,
      userText: "What is this?",
      pageContext: page,
      selection: "selected",
    });
    const messages = prompt.messages;
    expect(prompt.system).toContain("SideBuddy");
    expect(messages[0]?.role).toBe("user");
    expect(messages.some((message) => message.content === "failed")).toBe(false);
    const last = messages.at(-1);
    expect(last?.content).toContain("What is this?");
    expect(last?.content).toContain("<page_context>");
    expect(last?.content).toContain("<selection>");
  });
});

describe("resolvePrompt", () => {
  it("replaces variables and reports missing values", () => {
    const result = resolvePrompt("Page {{title}} at {{url}}\n{{selection}}", {
      page,
      selection: "",
    });
    expect(result.text).toContain("Test page");
    expect(result.missing).toContain("selection");
  });
});

describe("trimMessages", () => {
  it("keeps newest messages within the budget", () => {
    const messages = [
      { role: "user" as const, content: "old".repeat(100) },
      { role: "assistant" as const, content: "answer" },
      { role: "user" as const, content: "newest" },
    ];
    const result = trimMessages(messages, 40);
    expect(result.at(-1)?.content).toBe("newest");
    expect(
      result.some(
        (message) => typeof message.content === "string" && message.content.startsWith("old"),
      ),
    ).toBe(false);
  });
});

describe("selectionPrompt", () => {
  it("returns localized action prompts", () => {
    expect(selectionPrompt("translate", "zh-CN")).toContain("翻译");
    expect(selectionPrompt("translate", "en")).toContain("Translate");
  });
});

