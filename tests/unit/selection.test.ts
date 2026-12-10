import { describe, expect, it } from "vitest";
import { getModelLabel, getProfileModels, resolveActiveSelection } from "../../src/lib/ai/selection";
import type { ProviderProfile } from "../../src/types/chat";

function profile(patch: Partial<ProviderProfile> = {}): ProviderProfile {
  return {
    id: "p1",
    name: "Provider",
    protocol: "openai-chat",
    baseUrl: "https://api.example.com/v1",
    model: "default-model",
    models: ["default-model", "second-model"],
    keyStorage: "local",
    createdAt: 1,
    updatedAt: 1,
    ...patch,
  };
}

describe("model selection", () => {
  it("deduplicates the default and selected models", () => {
    expect(getProfileModels(profile({ models: ["default-model", "second-model"] }))).toEqual([
      "default-model",
      "second-model",
    ]);
  });

  it("uses a saved label for a model and falls back to its ID", () => {
    expect(getModelLabel("second-model", { "second-model": "Friendly model" })).toBe(
      "Friendly model",
    );
    expect(getModelLabel("unknown-model", { "second-model": "Friendly model" })).toBe(
      "unknown-model",
    );
    expect(getModelLabel("second-model", { "second-model": " " })).toBe("second-model");
  });

  it("uses the active model when it belongs to the active profile", () => {
    const activeProfile = profile();
    const profiles = [activeProfile];
    expect(resolveActiveSelection(profiles, "p1", "second-model")).toEqual({
      profile: activeProfile,
      model: "second-model",
    });
  });

  it("falls back to the first profile and its default model", () => {
    const activeProfile = profile({ id: "p2" });
    const profiles = [activeProfile];
    expect(resolveActiveSelection(profiles, null, "missing-model")).toEqual({
      profile: activeProfile,
      model: "default-model",
    });
  });
});
