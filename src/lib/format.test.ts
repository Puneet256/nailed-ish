import { describe, expect, it } from "vitest";
import type { Question } from "@/types/game";
import {
  formatFold,
  formatQuestionAnswer,
  formatQuestionNumber,
  formatQuestionValue,
  unitLabel,
} from "./format";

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
  ...quantity,
  id: "q-year",
  answerType: "year",
  input: { ...quantity.input, kind: "linear", min: 1980, max: 2035, format: "year" },
  answer: 2007,
  scale: 10,
};

const percent: Question = {
  ...quantity,
  id: "q-percent",
  answerType: "percent",
  input: { ...quantity.input, kind: "linear", min: 0, max: 100, format: "percent" },
  answer: 42,
  category: "survey",
};

const decimal: Question = {
  ...quantity,
  id: "q-decimal",
  input: { ...quantity.input, min: 1, max: 1000, step: 0.001, format: "decimal" },
  answer: 42.195,
};

describe("formatQuestionValue", () => {
  it("formats years and percentages without a separate unit", () => {
    expect(formatQuestionValue(2007, "year")).toBe("2007");
    expect(formatQuestionValue(42, "percent")).toBe("42%");
  });

  it("formats integers and decimals", () => {
    expect(formatQuestionValue(8849, "integer")).toBe("8,849");
    expect(formatQuestionValue(42.195, "decimal", 3)).toBe("42.195");
  });
});

describe("formatQuestionNumber", () => {
  it("uses the question's step precision", () => {
    expect(formatQuestionNumber(42.195, decimal)).toBe("42.195");
  });
});

describe("unitLabel", () => {
  it("hides units that the format already includes", () => {
    expect(unitLabel(quantity)).toBe("metres");
    expect(unitLabel(year)).toBe("");
    expect(unitLabel(percent)).toBe("");
  });
});

describe("formatQuestionAnswer", () => {
  it("formats each answer type", () => {
    expect(formatQuestionAnswer(quantity)).toBe("100 metres");
    expect(formatQuestionAnswer(year)).toBe("2007");
    expect(formatQuestionAnswer(percent)).toBe("42%");
  });
});

describe("formatFold", () => {
  it("formats a fold error with two decimals", () => {
    expect(formatFold(2.5)).toBe("2.50×");
  });
});
