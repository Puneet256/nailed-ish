import { describe, expect, it } from "vitest";
import { bucketDaysSinceFirstSeen, getAudience } from "./analytics";

describe("bucketDaysSinceFirstSeen", () => {
  it("groups days into coarse adoption buckets", () => {
    expect(bucketDaysSinceFirstSeen(null)).toBe("new");
    expect(bucketDaysSinceFirstSeen(0)).toBe("0");
    expect(bucketDaysSinceFirstSeen(1)).toBe("1");
    expect(bucketDaysSinceFirstSeen(2)).toBe("2-3");
    expect(bucketDaysSinceFirstSeen(3)).toBe("2-3");
    expect(bucketDaysSinceFirstSeen(4)).toBe("4-7");
    expect(bucketDaysSinceFirstSeen(7)).toBe("4-7");
    expect(bucketDaysSinceFirstSeen(8)).toBe("8-14");
    expect(bucketDaysSinceFirstSeen(14)).toBe("8-14");
    expect(bucketDaysSinceFirstSeen(15)).toBe("15-30");
    expect(bucketDaysSinceFirstSeen(30)).toBe("15-30");
    expect(bucketDaysSinceFirstSeen(31)).toBe("31+");
  });
});

describe("getAudience", () => {
  const now = Date.parse("2026-12-02T12:00:00Z");

  it("marks a visitor with no first-seen timestamp as new", () => {
    expect(getAudience(null, now)).toEqual({
      isReturning: false,
      daysSinceFirstSeen: 0,
      bucket: "new",
    });
  });

  it("marks a visitor with a timestamp as returning", () => {
    expect(getAudience(now - 3 * 86_400_000, now)).toEqual({
      isReturning: true,
      daysSinceFirstSeen: 3,
      bucket: "2-3",
    });
  });

  it("counts a same-day return as bucket 0", () => {
    expect(getAudience(now - 60_000, now)).toEqual({
      isReturning: true,
      daysSinceFirstSeen: 0,
      bucket: "0",
    });
  });
});
