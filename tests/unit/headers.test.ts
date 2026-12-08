import { describe, expect, it } from "vitest";
import type { ProviderProfile } from "../../src/types/chat";
import { buildRequestHeaders } from "../../src/lib/ai/headers";

const profile: ProviderProfile = {
  id: "p1",
  name: "Test",
  baseUrl: "https://api.example.com/v1",
  model: "test-model",
  keyStorage: "local",
  createdAt: 1,
  updatedAt: 1,
};

describe("buildRequestHeaders", () => {
  it("adds bearer auth by default", () => {
    const headers = buildRequestHeaders(profile, "sk-test");
    expect(headers.get("Authorization")).toBe("Bearer sk-test");
    expect(headers.get("Content-Type")).toBe("application/json");
  });

  it("does not overwrite a custom authorization header", () => {
    const headers = buildRequestHeaders(
      { ...profile, customHeaders: { authorization: "Token custom" } },
      "sk-test",
    );
    expect(headers.get("authorization")).toBe("Token custom");
    expect(headers.get("Authorization")).toBe("Token custom");
  });

  it("supports api-key style gateways", () => {
    const headers = buildRequestHeaders(
      { ...profile, customHeaders: { "api-key": "gateway-key" } },
      "sk-test",
    );
    expect(headers.get("api-key")).toBe("gateway-key");
    expect(headers.get("Authorization")).toBeNull();
  });

  it("does not add auth when the key is empty", () => {
    const headers = buildRequestHeaders(profile, "");
    expect(headers.get("Authorization")).toBeNull();
  });
});

