import { describe, expect, it } from "vitest";
import type { ContentQuestion, ScheduleFile } from "@/types/content";
import { bankSetForDay, resolveDailyQuestions } from "./schedule";

function question(id: string): ContentQuestion {
  return {
    id,
    answerType: "quantity",
    input: {
      kind: "log",
      min: 1,
      max: 1000,
      step: 1,
      unit: "metres",
      format: "integer",
    },
    prompt: `Question ${id}`,
    answer: 100,
    source: { name: "Test", url: "https://example.com", asOf: "2026-11-28" },
    category: "test",
    difficulty: 2,
    fact: "",
  };
}

const bank = ["a", "b", "c", "d", "e", "f"].map(question);

const schedule: ScheduleFile = {
  version: 1,
  launchDate: "2026-11-25",
  days: {
    "2026-11-25": ["e", "a"],
    "2026-11-26": ["b", "c"],
  },
};

describe("resolveDailyQuestions", () => {
  it("uses the scheduled set for a scheduled date", () => {
    expect(
      resolveDailyQuestions(schedule, bank, "2026-11-25", 1, 2).map((item) => item.id),
    ).toEqual(["e", "a"]);
  });

  it("preserves the schedule order even when it differs from bank order", () => {
    expect(
      resolveDailyQuestions(schedule, bank, "2026-11-26", 2, 2).map((item) => item.id),
    ).toEqual(["b", "c"]);
  });

  it("falls back to the bank cycle for dates outside the schedule", () => {
    expect(
      resolveDailyQuestions(schedule, bank, "2026-11-30", 3, 2).map((item) => item.id),
    ).toEqual(["e", "f"]);
  });

  it("falls back when a scheduled ID is missing from the bank", () => {
    const incomplete: ScheduleFile = {
      ...schedule,
      days: { ...schedule.days, "2026-11-27": ["a", "missing"] },
    };
    expect(
      resolveDailyQuestions(incomplete, bank, "2026-11-27", 3, 2).map((item) => item.id),
    ).toEqual(["e", "f"]);
  });

  it("returns an empty set when the bank is too small", () => {
    expect(resolveDailyQuestions(schedule, [question("a")], "2026-11-25", 1, 2)).toEqual([]);
  });
});

describe("bankSetForDay", () => {
  it("cycles through complete sets", () => {
    expect(bankSetForDay(bank, 1, 2).map((item) => item.id)).toEqual(["a", "b"]);
    expect(bankSetForDay(bank, 2, 2).map((item) => item.id)).toEqual(["c", "d"]);
    expect(bankSetForDay(bank, 3, 2).map((item) => item.id)).toEqual(["e", "f"]);
    expect(bankSetForDay(bank, 4, 2).map((item) => item.id)).toEqual(["a", "b"]);
  });

  it("ignores incomplete trailing questions", () => {
    expect(bankSetForDay(bank.slice(0, 5), 3, 2).map((item) => item.id)).toEqual(["a", "b"]);
  });

  it("clamps non-positive day numbers", () => {
    expect(bankSetForDay(bank, 0, 2).map((item) => item.id)).toEqual(["a", "b"]);
  });
});
