import { describe, expect, it } from "vitest";
import { getDailySet, getDayNumber, localDateKey } from "./dates";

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

describe("getDailySet", () => {
  it("cycles through the available sets", () => {
    const sets = [["a"], ["b"]];
    expect(getDailySet(sets, 1)).toEqual(["a"]);
    expect(getDailySet(sets, 2)).toEqual(["b"]);
    expect(getDailySet(sets, 3)).toEqual(["a"]);
  });

  it("falls back safely when there are no sets", () => {
    expect(getDailySet<string>([], 5)).toEqual([]);
  });
});
