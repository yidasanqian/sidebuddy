// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProviderForm } from "../../src/components/settings/ProviderForm";
import "../../src/lib/i18n";

beforeEach(() => {
  vi.stubGlobal("chrome", {
    permissions: {
      request: vi.fn().mockResolvedValue(true),
    },
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ProviderForm models", () => {
  it("loads models flat and still allows a custom model ID", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [
        { id: "gamma-model", name: "Gamma Friendly" },
        { id: "alpha-model", display_name: "Alpha Display" },
      ] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(<ProviderForm onSaved={() => {}} onCancel={() => {}} />);

    await user.selectOptions(screen.getByLabelText("API protocol"), "openai-chat");
    await user.type(screen.getByLabelText("Display name"), "Local provider");
    const baseUrlInput = screen.getByLabelText("Base URL");
    await user.clear(baseUrlInput);
    await user.type(baseUrlInput, "http://127.0.0.1:12345/v1");
    await user.type(screen.getByLabelText("API key"), "sk-test");
    await user.click(screen.getByRole("button", { name: "Load models" }));

    const alphaModel = await screen.findByRole("button", { name: "Alpha Display" });
    const gammaModel = screen.getByRole("button", { name: "Gamma Friendly" });
    expect(alphaModel.getAttribute("title")).toBe("alpha-model");
    expect(gammaModel.getAttribute("title")).toBe("gamma-model");
    await user.click(alphaModel);
    await user.click(gammaModel);
    expect(alphaModel.getAttribute("aria-pressed")).toBe("true");
    expect(gammaModel.getAttribute("aria-pressed")).toBe("true");

    const modelInput = screen.getByLabelText("Model ID") as HTMLInputElement;
    await waitFor(() => expect(modelInput.value).toBe("alpha-model"));

    await user.clear(modelInput);
    await user.type(modelInput, "custom-model");
    expect(modelInput.value).toBe("custom-model");

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("http://127.0.0.1:12345/v1/models");
    expect(init.headers).toMatchObject({ Authorization: "Bearer sk-test" });
  });
});
