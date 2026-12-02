import { describe, expect, it } from "vitest";
import {
  getDayNumber,
  getDayNumberForDateKey,
  localDateKey,
  msUntilNextLocalMidnight,
} from "./dates";

describe("localDateKey", () => {
  it("formats a local date as YYYY-MM-DD", () => {
    expect(localDateKey(new Date(2026, 10, 25))).toBe("2026-11-25");
    expect(localDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});

describe("getDayNumber", () => {
  it("starts at 1 on the launch date", () => {
    expect(getDayNumber(new Date(2026, 10, 25))).toBe(1);
  });

  it("increments by one per calendar day", () => {
    expect(getDayNumber(new Date(2026, 10, 26))).toBe(2);
    expect(getDayNumber(new Date(2026, 11, 25))).toBe(31);
  });

  it("never goes below 1", () => {
    expect(getDayNumber(new Date(2020, 0, 1))).toBe(1);
  });
});

describe("getDayNumberForDateKey", () => {
  it("matches getDayNumber for local date keys", () => {
    expect(getDayNumberForDateKey("2026-11-25")).toBe(1);
    expect(getDayNumberForDateKey("2026-11-26")).toBe(2);
    expect(getDayNumberForDateKey("2026-12-25")).toBe(31);
  });

  it("clamps dates before launch to day 1", () => {
    expect(getDayNumberForDateKey("2020-01-01")).toBe(1);
  });
});

describe("msUntilNextLocalMidnight", () => {
  it("counts down to the next local midnight", () => {
    const now = new Date(2026, 11, 2, 23, 59, 0);
    expect(msUntilNextLocalMidnight(now)).toBe(60_250);
  });

  it("handles the start of a day", () => {
    const now = new Date(2026, 11, 2, 0, 0, 0);
    expect(msUntilNextLocalMidnight(now)).toBe(86_400_250);
  });
});
