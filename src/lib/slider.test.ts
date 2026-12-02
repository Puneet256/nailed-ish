import { describe, expect, it } from "vitest";
import {
  fromSliderPosition,
  snapToStep,
  stepDecimals,
  toSliderPosition,
} from "./slider";

describe("stepDecimals", () => {
  it("counts the decimal places needed for a step", () => {
    expect(stepDecimals(1)).toBe(0);
    expect(stepDecimals(0.1)).toBe(1);
    expect(stepDecimals(0.25)).toBe(2);
    expect(stepDecimals(0.001)).toBe(3);
  });
});

describe("snapToStep", () => {
  it("rounds to the nearest step", () => {
    expect(snapToStep(42.6, { min: 0, max: 100, step: 1 })).toBe(43);
    expect(snapToStep(42.195, { min: 1, max: 1000, step: 0.001 })).toBe(42.195);
  });

  it("clamps to the slider range", () => {
    expect(snapToStep(2000, { min: 1, max: 1000, step: 1 })).toBe(1000);
    expect(snapToStep(-10, { min: 0, max: 100, step: 1 })).toBe(0);
  });
});

describe("toSliderPosition", () => {
  it("maps a log scale by magnitude", () => {
    const input = { min: 1, max: 1000, kind: "log" as const };
    expect(toSliderPosition(1, input)).toBe(0);
    expect(toSliderPosition(1000, input)).toBe(1);
    expect(toSliderPosition(100, input)).toBeCloseTo(2 / 3);
  });

  it("maps a linear scale by distance", () => {
    const input = { min: 0, max: 100, kind: "linear" as const };
    expect(toSliderPosition(0, input)).toBe(0);
    expect(toSliderPosition(50, input)).toBe(0.5);
    expect(toSliderPosition(100, input)).toBe(1);
  });

  it("clamps values outside the range", () => {
    const input = { min: 1, max: 1000, kind: "log" as const };
    expect(toSliderPosition(2000, input)).toBe(1);
  });
});

describe("fromSliderPosition", () => {
  it("maps a log position back to a snapped value", () => {
    expect(
      fromSliderPosition(0.5, { min: 1, max: 1000, step: 1, kind: "log" }),
    ).toBe(32);
  });

  it("maps a linear position back to a snapped value", () => {
    expect(
      fromSliderPosition(0.5, { min: 0, max: 100, step: 1, kind: "linear" }),
    ).toBe(50);
  });

  it("snaps a discrete position to its step", () => {
    expect(
      fromSliderPosition(0.42, { min: 0, max: 100, step: 1, kind: "discrete" }),
    ).toBe(42);
  });

  it("returns the maximum at the end of the track", () => {
    expect(
      fromSliderPosition(1, { min: 0, max: 100, step: 1, kind: "linear" }),
    ).toBe(100);
  });
});
