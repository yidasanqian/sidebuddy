import { describe, expect, it } from "vitest";
import {
  DEFAULT_LAUNCHER_GEOMETRY,
  clampLauncherTop,
  defaultLauncherPosition,
  launcherRect,
  normalizeLauncherPosition,
  sideForClientX,
} from "../../src/lib/launcher";

describe("edge-docked launcher", () => {
  it("defaults to the lower right edge", () => {
    expect(defaultLauncherPosition(800)).toEqual({
      side: "right",
      top: 800 - DEFAULT_LAUNCHER_GEOMETRY.height - 48,
    });
  });

  it("places the tab flush with either edge", () => {
    expect(launcherRect({ side: "right", top: 200 }, 1_000, 800).left).toBe(
      1_000 - DEFAULT_LAUNCHER_GEOMETRY.width,
    );
    expect(launcherRect({ side: "left", top: 200 }, 1_000, 800).left).toBe(0);
  });

  it("clamps the tab inside the viewport with an edge margin", () => {
    expect(clampLauncherTop(-20, 800)).toBe(DEFAULT_LAUNCHER_GEOMETRY.margin);
    expect(clampLauncherTop(10_000, 800)).toBe(
      800 - DEFAULT_LAUNCHER_GEOMETRY.height - DEFAULT_LAUNCHER_GEOMETRY.margin,
    );
    expect(clampLauncherTop(Number.NaN, 800)).toBe(800 - DEFAULT_LAUNCHER_GEOMETRY.height - 48);
  });

  it("normalizes the new side/top format", () => {
    expect(normalizeLauncherPosition({ side: "left", top: 120 }, 1_000, 800)).toEqual({
      side: "left",
      top: 120,
    });
  });

  it("migrates legacy left/top/dock values", () => {
    expect(normalizeLauncherPosition({ left: 990, top: 210, dock: "right" }, 1_000, 800)).toEqual({
      side: "right",
      top: 210,
    });
    expect(normalizeLauncherPosition({ left: 60, top: 80, dock: null }, 1_000, 800)).toEqual({
      side: "left",
      top: 80,
    });
  });

  it("chooses the nearest edge from the pointer position", () => {
    expect(sideForClientX(200, 1_000)).toBe("left");
    expect(sideForClientX(800, 1_000)).toBe("right");
  });
});
