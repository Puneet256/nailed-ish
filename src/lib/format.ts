import type { NumberFormat } from "@/types/content";
import type { Question } from "@/types/game";
import { stepDecimals } from "./slider";

// Keep a fixed locale for now so server and client render identical numbers.
// Phase 7 will decide the public locale/units strategy.
const NUMBER_LOCALE = "en-IN";

export function formatNumber(value: number, maximumFractionDigits = 2): string {
  return new Intl.NumberFormat(NUMBER_LOCALE, {
    maximumFractionDigits,
  }).format(value);
}

export function formatCompact(value: number): string {
  return new Intl.NumberFormat(NUMBER_LOCALE, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatFold(value: number): string {
  return `${value.toFixed(2)}×`;
}

export function formatQuestionValue(
  value: number,
  format: NumberFormat,
  maximumFractionDigits = 3,
): string {
  switch (format) {
    case "year":
      return String(Math.round(value));
    case "percent":
      return `${Math.round(value)}%`;
    case "compact":
      return formatCompact(value);
    case "decimal":
      return formatNumber(value, maximumFractionDigits);
    case "integer":
    default:
      return formatNumber(Math.round(value));
  }
}

export function questionDecimals(question: Question): number {
  return Math.max(2, stepDecimals(question.input.step));
}

export function formatQuestionNumber(value: number, question: Question): string {
  return formatQuestionValue(
    value,
    question.input.format,
    questionDecimals(question),
  );
}

export function unitLabel(question: Question): string {
  if (question.input.format === "percent" || question.input.format === "year") {
    return "";
  }
  return question.input.unit;
}

export function formatQuestionAnswer(question: Question): string {
  const value = formatQuestionNumber(question.answer, question);
  const unit = unitLabel(question);
  return unit ? `${value} ${unit}` : value;
}
