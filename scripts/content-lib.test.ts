import { describe, expect, it } from "vitest";
import {
  ContentValidationError,
  QUESTION_HEADERS,
  addDays,
  buildContent,
  dayNumberForDate,
  formatIssue,
  isValidDateKey,
} from "./content-lib";

const CATEGORIES = ["science", "history", "sport", "culture", "everyday"];

function makeRow(
  index: number,
  overrides: Record<string, string> = {},
): Record<string, string> {
  return {
    id: `q-${String(index).padStart(4, "0")}`,
    answerType: "quantity",
    inputKind: "log",
    prompt: `Test question number ${index} about a measurable thing?`,
    unit: "metres",
    min: "1",
    max: "1000",
    step: "1",
    answer: "100",
    scale: "",
    sourceName: "Test Source",
    sourceUrl: "https://example.com/source",
    asOf: "2026-11-28",
    category: CATEGORIES[(index - 1) % CATEGORIES.length],
    difficulty: String(((index - 1) % 5) + 1),
    fact: "A test fact for validation.",
    status: "reviewed",
    reviewedBy: "test",
    reviewedAt: "2026-11-28",
    notes: "",
    ...overrides,
  };
}

function toCsv(
  rows: Record<string, string>[],
  headers: readonly string[],
): string {
  const escape = (value: string) =>
    /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  return [
    headers.join(","),
    ...rows.map((row) => headers.map((header) => escape(row[header] ?? "")).join(",")),
  ].join("\n");
}

function build(
  rows: Record<string, string>[],
  overrideRows: Record<string, string>[] = [],
  questionsPerDay = 5,
) {
  const overrideHeaders = [
    "date",
    ...Array.from({ length: questionsPerDay }, (_, index) => `q${index + 1}`),
  ];

  return buildContent({
    questionsCsv: toCsv(rows, QUESTION_HEADERS),
    overridesCsv:
      overrideRows.length > 0
        ? toCsv(overrideRows, overrideHeaders)
        : overrideHeaders.join(","),
    launchDate: "2026-11-25",
    questionsPerDay,
  });
}

function expectIssue(action: () => unknown, pattern: RegExp): void {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(ContentValidationError);
    const issues = (error as ContentValidationError).issues;
    const matches = issues.some((issue) =>
      pattern.test(`${issue.field ?? ""} ${issue.message}`),
    );
    if (!matches) {
      throw new Error(
        `Expected an issue matching ${pattern}, got:\n${issues.map(formatIssue).join("\n")}`,
      );
    }
    return;
  }

  throw new Error("Expected content validation to fail.");
}

describe("buildContent", () => {
  it("builds a chronological schedule from reviewed questions", () => {
    const rows = Array.from({ length: 10 }, (_, index) => makeRow(index + 1));
    const result = build(rows);

    expect(result.questions).toHaveLength(10);
    expect(Object.keys(result.schedule.days)).toEqual([
      "2026-11-25",
      "2026-11-26",
    ]);
    expect(result.schedule.days["2026-11-25"]).toEqual([
      "q-0001",
      "q-0002",
      "q-0003",
      "q-0004",
      "q-0005",
    ]);
    expect(result.schedule.days["2026-11-26"]).toEqual([
      "q-0006",
      "q-0007",
      "q-0008",
      "q-0009",
      "q-0010",
    ]);
    expect(result.warnings).toHaveLength(0);
  });

  it("replaces an override day and skips the bank set it replaced (Model A)", () => {
    const rows = Array.from({ length: 15 }, (_, index) => makeRow(index + 1));
    const result = build(rows, [
      {
        date: "2026-11-26",
        q1: "q-0011",
        q2: "q-0012",
        q3: "q-0013",
        q4: "q-0014",
        q5: "q-0015",
      },
    ]);

    expect(result.schedule.days["2026-11-26"]).toEqual([
      "q-0011",
      "q-0012",
      "q-0013",
      "q-0014",
      "q-0015",
    ]);
    // Day three uses the third bank set; the second set was skipped forever.
    expect(result.schedule.days["2026-11-27"]).toEqual([
      "q-0011",
      "q-0012",
      "q-0013",
      "q-0014",
      "q-0015",
    ]);
    expect(Object.values(result.schedule.days).flat()).not.toContain("q-0006");
    expect(result.stats.overrides).toBe(1);
  });

  it("rejects an override outside the generated schedule window", () => {
    const rows = Array.from({ length: 5 }, (_, index) => makeRow(index + 1));
    expectIssue(
      () =>
        build(rows, [
          {
            date: "2026-11-26",
            q1: "q-0001",
            q2: "q-0002",
            q3: "q-0003",
            q4: "q-0004",
            q5: "q-0005",
          },
        ]),
      /outside the generated schedule window/,
    );
  });

  it("rejects an override that references an unknown question", () => {
    const rows = Array.from({ length: 5 }, (_, index) => makeRow(index + 1));
    expectIssue(
      () =>
        build(rows, [
          {
            date: "2026-11-25",
            q1: "q-0001",
            q2: "q-0002",
            q3: "q-0003",
            q4: "q-0004",
            q5: "q-9999",
          },
        ]),
      /not a reviewed question/,
    );
  });

  it("rejects duplicate IDs and prompts", () => {
    const duplicateId = [makeRow(1), makeRow(1)];
    expectIssue(() => build(duplicateId), /duplicates the id/);

    const duplicatePrompt = Array.from({ length: 5 }, (_, index) => makeRow(index + 1));
    duplicatePrompt[1].prompt = duplicatePrompt[0].prompt;
    expectIssue(() => build(duplicatePrompt), /duplicates the prompt/);
  });

  it("rejects an answer outside the slider range", () => {
    const rows = Array.from({ length: 5 }, (_, index) => makeRow(index + 1));
    rows[0].answer = "9999";
    expectIssue(() => build(rows), /within the slider range/);
  });

  it("accepts a valid percent question and rejects a log percent question", () => {
    const valid = Array.from({ length: 5 }, (_, index) => makeRow(index + 1));
    valid[0] = makeRow(1, {
      answerType: "percent",
      inputKind: "linear",
      min: "0",
      max: "100",
      step: "1",
      answer: "42",
      unit: "%",
      category: "survey",
    });
    const result = build(valid);
    expect(result.questions[0].input.format).toBe("percent");
    expect(result.questions[0].input.kind).toBe("linear");

    const invalid = Array.from({ length: 5 }, (_, index) => makeRow(index + 1));
    invalid[0] = makeRow(1, {
      answerType: "percent",
      inputKind: "log",
      min: "0",
      max: "100",
      step: "1",
      answer: "42",
      unit: "%",
      category: "survey",
    });
    expectIssue(() => build(invalid), /percent questions must use linear or discrete input/);
  });

  it("rejects a source URL containing non-ASCII text", () => {
    const rows = Array.from({ length: 5 }, (_, index) => makeRow(index + 1));
    rows[0].sourceUrl = "https://example.com/251 ಎಲ್ಲಾ";
    expectIssue(() => build(rows), /non-ASCII/);
  });

  it("excludes draft questions from the bank", () => {
    const rows = Array.from({ length: 10 }, (_, index) => makeRow(index + 1));
    rows[0].status = "draft";
    rows[0].reviewedBy = "";
    rows[0].reviewedAt = "";

    const result = build(rows);
    expect(result.stats.drafts).toBe(1);
    expect(result.questions).toHaveLength(9);
    expect(result.questions[0].id).toBe("q-0002");
    expect(result.schedule.days["2026-11-25"]).toEqual([
      "q-0002",
      "q-0003",
      "q-0004",
      "q-0005",
      "q-0006",
    ]);
  });

  it("warns when reviewed questions are left over", () => {
    const rows = Array.from({ length: 7 }, (_, index) => makeRow(index + 1));
    const result = build(rows);
    expect(
      result.warnings.some((warning) => /left over/.test(warning.message)),
    ).toBe(true);
  });

  it("preserves the year scale and derives the year format", () => {
    const rows = Array.from({ length: 5 }, (_, index) => makeRow(index + 1));
    rows[0] = makeRow(1, {
      answerType: "year",
      inputKind: "linear",
      min: "1980",
      max: "2035",
      step: "1",
      answer: "2007",
      scale: "10",
      unit: "year",
    });

    const result = build(rows);
    expect(result.questions[0].scale).toBe(10);
    expect(result.questions[0].input.format).toBe("year");
  });
});

describe("date helpers", () => {
  it("adds days across month, year and leap-day boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2024-02-29", 1)).toBe("2024-03-01");
  });

  it("validates calendar dates", () => {
    expect(isValidDateKey("2024-02-29")).toBe(true);
    expect(isValidDateKey("2023-02-29")).toBe(false);
    expect(isValidDateKey("2026-13-01")).toBe(false);
  });

  it("computes the day number from the launch date", () => {
    expect(dayNumberForDate("2026-11-25", "2026-11-25")).toBe(1);
    expect(dayNumberForDate("2026-11-25", "2026-12-25")).toBe(31);
  });
});
