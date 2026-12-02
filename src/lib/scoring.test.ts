import { describe, expect, it } from "vitest";
import type { Question } from "@/types/game";
import {
  defaultGuess,
  getAccuracy,
  getAverageAccuracy,
  getDailyScore,
  getError,
  getFoldError,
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

const defaultYear: Question = { ...year, id: "q-year-default", scale: undefined };

const ancientYear: Question = {
  ...year,
  id: "q-year-ancient",
  answer: 500,
  scale: 200,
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
    expect(getError(year, 2017)).toBeCloseTo(1);
    expect(getError(year, 1997)).toBeCloseTo(1);
  });

  it("defaults year tolerance to 30 years", () => {
    expect(getError(defaultYear, 2017)).toBeCloseTo(10 / 30);
    expect(getError(defaultYear, 2037)).toBeCloseTo(1);
  });

  it("lets a year question override the tolerance", () => {
    expect(getError(ancientYear, 520)).toBeCloseTo(20 / 200);
  });

  it("uses percentage-point error for percent questions", () => {
    expect(getError(percent, 50)).toBe(0);
    expect(getError(percent, 55)).toBeCloseTo(5 / 15);
    expect(getError(percent, 60)).toBeCloseTo(10 / 15);
  });

  it("falls back to span-normalised error for non-positive quantities", () => {
    const linear: Question = {
      ...quantity,
      answer: 0,
      input: { ...quantity.input, kind: "linear", min: -100, max: 100 },
    };
    expect(getError(linear, 0)).toBe(0);
    expect(getError(linear, 50)).toBeCloseTo(0.5);
    expect(getError(linear, 100)).toBeCloseTo(1);
  });
});

describe("getAccuracy", () => {
  it("falls from 100 at an exact answer to 0 at the tolerance", () => {
    expect(getAccuracy(quantity, 100)).toBe(100);
    expect(getAccuracy(quantity, 10)).toBe(0);
    expect(getAccuracy(percent, 50)).toBe(100);
    expect(getAccuracy(percent, 65)).toBe(0);
    expect(getAccuracy(defaultYear, 2037)).toBe(0);
  });

  it("gives the same accuracy for equal over- and under-estimates", () => {
    expect(getAccuracy(quantity, 200)).toBeCloseTo(getAccuracy(quantity, 50));
  });

  it("treats 1, 5, 10, 20 and 30 year misses on the same curve", () => {
    expect(getAccuracy(defaultYear, 2008)).toBeCloseTo(96.67);
    expect(getAccuracy(defaultYear, 2012)).toBeCloseTo(83.33);
    expect(getAccuracy(defaultYear, 2017)).toBeCloseTo(66.67);
    expect(getAccuracy(defaultYear, 2027)).toBeCloseTo(33.33);
    expect(getAccuracy(defaultYear, 2037)).toBe(0);
  });
});

describe("getFoldError", () => {
  it("reports a symmetric fold error for log quantities", () => {
    expect(getFoldError(200, 100)).toBeCloseTo(2);
    expect(getFoldError(50, 100)).toBeCloseTo(2);
  });
});

describe("getTier", () => {
  it("maps accuracy bands to tiers", () => {
    expect(getTier(100)).toBe("🎯");
    expect(getTier(95)).toBe("🎯");
    expect(getTier(94.99)).toBe("🟢");
    expect(getTier(80)).toBe("🟢");
    expect(getTier(79.99)).toBe("🟡");
    expect(getTier(60)).toBe("🟡");
    expect(getTier(59.99)).toBe("🟠");
    expect(getTier(30)).toBe("🟠");
    expect(getTier(29.99)).toBe("🔴");
  });
});

describe("scoreGuess", () => {
  it("awards 100 for an exact answer", () => {
    const result = scoreGuess(quantity, 100);
    expect(result.accuracy).toBe(100);
    expect(result.score).toBe(100);
    expect(result.tier).toBe("🎯");
  });

  it("never returns a negative score", () => {
    expect(scoreGuess(quantity, 0.001).score).toBe(0);
  });

  it("scores a 10x miss at zero", () => {
    const result = scoreGuess(quantity, 10);
    expect(result.accuracy).toBe(0);
    expect(result.score).toBe(0);
    expect(result.tier).toBe("🔴");
  });

  it("scores a 2x quantity miss just under 70", () => {
    const result = scoreGuess(quantity, 200);
    expect(result.accuracy).toBeCloseTo(69.9, 1);
    expect(result.score).toBe(70);
    expect(result.tier).toBe("🟡");
  });

  it("scores percent questions by percentage-point miss", () => {
    expect(scoreGuess(percent, 50).score).toBe(100);
    expect(scoreGuess(percent, 55).score).toBe(67);
    expect(scoreGuess(percent, 60).score).toBe(33);
    expect(scoreGuess(percent, 65).score).toBe(0);
  });

  it("scores year questions on the default 30-year tolerance", () => {
    expect(scoreGuess(defaultYear, 2007).score).toBe(100);
    expect(scoreGuess(defaultYear, 2008).score).toBe(97);
    expect(scoreGuess(defaultYear, 2012).score).toBe(83);
    expect(scoreGuess(defaultYear, 2017).score).toBe(67);
    expect(scoreGuess(defaultYear, 2027).score).toBe(33);
    expect(scoreGuess(defaultYear, 2037).score).toBe(0);
  });

  it("honours a year question's custom scale", () => {
    const result = scoreGuess(ancientYear, 520);
    expect(result.accuracy).toBeCloseTo(90);
    expect(result.score).toBe(90);
    expect(result.tier).toBe("🟢");
  });

  it("uses the same tier bands for every answer type", () => {
    expect(scoreGuess(quantity, 100).tier).toBe("🎯");
    expect(scoreGuess(defaultYear, 2007).tier).toBe("🎯");
    expect(scoreGuess(percent, 50).tier).toBe("🎯");

    // A 10x quantity miss, a 30-year miss and a 15-point percent miss all
    // score zero.
    expect(scoreGuess(quantity, 10).tier).toBe("🔴");
    expect(scoreGuess(defaultYear, 2037).tier).toBe("🔴");
    expect(scoreGuess(percent, 65).tier).toBe("🔴");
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
  it("sums daily scores out of 500", () => {
    const a = scoreGuess(quantity, 100);
    const b = scoreGuess(quantity, 10);
    expect(getDailyScore([a, b])).toBe(100);
  });

  it("returns zero average for an empty result set", () => {
    expect(getAverageAccuracy([])).toBe(0);
  });

  it("averages the comparable 0-100 accuracies", () => {
    const a = scoreGuess(quantity, 100);
    const b = scoreGuess(quantity, 10);
    expect(getAverageAccuracy([a, b])).toBe(50);
  });
});
