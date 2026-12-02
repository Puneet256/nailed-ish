import { describe, expect, it } from "vitest";
import type { Question } from "@/types/game";
import {
  defaultGuess,
  getAverageFoldError,
  getDailyScore,
  getError,
  getTier,
  scoreGuess,
} from "./scoring";

const quantity: Question = {
  id: "q-quantity",
  answerType: "quantity",
  input: {
    kind: "log",
    min: 1,
    max: 1000,
    step: 1,
    unit: "metres",
    format: "integer",
  },
  prompt: "A quantity question",
  answer: 100,
  source: { name: "Test", url: "https://example.com", asOf: "2026-11-28" },
  category: "test",
  difficulty: 2,
  fact: "",
};

const year: Question = {
  id: "q-year",
  answerType: "year",
  input: {
    kind: "linear",
    min: 1980,
    max: 2035,
    step: 1,
    unit: "year",
    format: "year",
  },
  prompt: "A year question",
  answer: 2007,
  scale: 10,
  source: { name: "Test", url: "https://example.com", asOf: "2026-11-28" },
  category: "test",
  difficulty: 2,
  fact: "",
};

const percent: Question = {
  id: "q-percent",
  answerType: "percent",
  input: {
    kind: "linear",
    min: 0,
    max: 100,
    step: 1,
    unit: "%",
    format: "percent",
  },
  prompt: "A percent question",
  answer: 50,
  source: { name: "Test", url: "https://example.com", asOf: "2024" },
  category: "survey",
  difficulty: 2,
  fact: "",
};

describe("getError", () => {
  it("uses a base-10 log ratio for quantity questions", () => {
    expect(getError(quantity, 100)).toBe(0);
    expect(getError(quantity, 10)).toBeCloseTo(1);
    expect(getError(quantity, 1000)).toBeCloseTo(1);
  });

  it("uses scaled absolute error for year questions", () => {
    expect(getError(year, 2007)).toBe(0);
    expect(getError(year, 2017)).toBeCloseTo(Math.log10(2));
    expect(getError(year, 1997)).toBeCloseTo(Math.log10(2));
  });

  it("uses percentage-point error for percent questions", () => {
    expect(getError(percent, 50)).toBe(0);
    expect(getError(percent, 55)).toBeCloseTo(0.5);
    expect(getError(percent, 60)).toBeCloseTo(1);
  });

  it("falls back to span-normalised error for non-positive quantities", () => {
    const linear: Question = {
      ...quantity,
      answer: 0,
      input: { ...quantity.input, kind: "linear", min: -100, max: 100 },
    };
    expect(getError(linear, 0)).toBe(0);
    expect(getError(linear, 100)).toBeCloseTo(1.5);
  });
});

describe("getTier", () => {
  it("maps fold-error thresholds to tiers", () => {
    expect(getTier(1)).toBe("🎯");
    expect(getTier(1.2)).toBe("🟢");
    expect(getTier(1.8)).toBe("🟡");
    expect(getTier(8)).toBe("🟠");
    expect(getTier(11)).toBe("🔴");
  });
});

describe("scoreGuess", () => {
  it("awards 100 for an exact answer", () => {
    const result = scoreGuess(quantity, 100);
    expect(result.score).toBe(100);
    expect(result.tier).toBe("🎯");
    expect(result.foldError).toBeCloseTo(1);
  });

  it("never returns a negative score", () => {
    expect(scoreGuess(quantity, 0.001).score).toBe(0);
  });

  it("scores a 10x miss at roughly one third", () => {
    // error = 1.0, so score = 100 * (1 - 1 / 1.5) ≈ 33.
    expect(scoreGuess(quantity, 10).score).toBe(33);
  });

  it("scores percent questions by percentage-point miss", () => {
    expect(scoreGuess(percent, 50).score).toBe(100);
    expect(scoreGuess(percent, 55).score).toBe(67);
    expect(scoreGuess(percent, 65).score).toBe(0);
  });
});

describe("defaultGuess", () => {
  it("uses the geometric mean for quantity questions", () => {
    expect(defaultGuess({ ...quantity, input: { ...quantity.input, min: 10, max: 1000 } })).toBeCloseTo(100);
  });

  it("uses the midpoint for year questions", () => {
    expect(defaultGuess(year)).toBe(2008);
  });

  it("uses 50 for percent questions", () => {
    expect(defaultGuess(percent)).toBe(50);
  });

  it("uses the midpoint for linear quantities with a zero minimum", () => {
    const linear: Question = {
      ...quantity,
      answer: 50,
      input: { ...quantity.input, kind: "linear", min: 0, max: 100 },
    };
    expect(defaultGuess(linear)).toBe(50);
  });
});

describe("aggregate scoring", () => {
  it("sums daily scores", () => {
    const a = scoreGuess(quantity, 100);
    const b = scoreGuess(quantity, 10);
    expect(getDailyScore([a, b])).toBe(133);
  });

  it("returns zero average for an empty result set", () => {
    expect(getAverageFoldError([])).toBe(0);
  });
});
