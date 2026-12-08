import { describe, expect, it } from "vitest";
import { truncateAtBoundary } from "../../src/lib/page/truncate";

describe("truncateAtBoundary", () => {
  it("leaves short text unchanged", () => {
    expect(truncateAtBoundary("short text", 100)).toEqual({
      text: "short text",
      truncated: false,
    });
  });

  it("truncates at a paragraph boundary", () => {
    const text = `${"a".repeat(60)}\n\n${"b".repeat(60)}`;
    const result = truncateAtBoundary(text, 80);
    expect(result.truncated).toBe(true);
    expect(result.text.endsWith("[truncated]")).toBe(true);
    expect(result.text.length).toBeLessThan(text.length);
  });

  it("does not split an emoji surrogate pair", () => {
    const result = truncateAtBoundary(`${"a".repeat(9)}😀`, 10);
    expect(result.text).not.toContain("\ud83d\n");
  });
});

