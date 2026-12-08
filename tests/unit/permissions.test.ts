import { describe, expect, it } from "vitest";
import { deriveOriginPattern } from "../../src/lib/permissions";

describe("deriveOriginPattern", () => {
  it("builds an origin pattern", () => {
    expect(deriveOriginPattern("https://api.openai.com/v1")).toBe("https://api.openai.com/*");
    expect(deriveOriginPattern("http://localhost:11434/v1")).toBe("http://localhost:11434/*");
  });

  it("rejects unsafe protocols", () => {
    expect(() => deriveOriginPattern("http://example.com/v1")).toThrow(/HTTPS/);
    expect(() => deriveOriginPattern("file:///tmp/api")).toThrow(/HTTPS/);
  });
});

