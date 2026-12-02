import type { AccuracyTier, GuessResult, Question } from "@/types/game";
import { snapToStep } from "./slider";

/**
 * Each answer type has its own idea of a "full miss". Accuracy falls from 100
 * at an exact answer to 0 at the tolerance, so the player sees one comparable
 * number no matter what kind of question they answered.
 *
 * - quantity (log): one order of magnitude (10x) off.
 * - quantity (linear/discrete): half the slider span.
 * - percent: 15 percentage points off.
 * - year: 30 years off, unless the question sets its own `scale` (for example
 *   200 for a question about ancient history).
 */
export const QUANTITY_TOLERANCE = 1;
export const LINEAR_TOLERANCE = 0.5;
export const PERCENT_TOLERANCE = 15;
export const YEAR_TOLERANCE = 30;

/**
 * Normalised miss: 0 is exact and 1 is the point where the question scores
 * zero. Values above 1 are clamped to 0 accuracy by `getAccuracy`.
 */
export function getError(question: Question, guess: number): number {
  if (question.answerType === "percent") {
    return Math.abs(guess - question.answer) / PERCENT_TOLERANCE;
  }

  if (question.answerType === "year") {
    return (
      Math.abs(guess - question.answer) / (question.scale ?? YEAR_TOLERANCE)
    );
  }

  if (question.answer > 0 && guess > 0) {
    return Math.abs(Math.log10(guess / question.answer)) / QUANTITY_TOLERANCE;
  }

  // Linear quantities can include zero or negative answers, where a log ratio
  // is undefined. Fall back to a span-normalised absolute error.
  const span = Math.max(question.input.max - question.input.min, 1);
  return Math.abs(guess - question.answer) / span / LINEAR_TOLERANCE;
}

/** The single 0-100 metric shown for every answer type. */
export function getAccuracy(question: Question, guess: number): number {
  return 100 * Math.max(0, 1 - getError(question, guess));
}

/** How far off a log-scale quantity guess is, as a symmetric fold. */
export function getFoldError(guess: number, answer: number): number {
  if (guess <= 0 || answer <= 0) return 1;
  return guess >= answer ? guess / answer : answer / guess;
}

export function defaultGuess(question: Question): number {
  if (question.answerType === "percent") {
    return snapToStep(50, question.input);
  }

  if (question.answerType === "year") {
    return snapToStep(
      (question.input.min + question.input.max) / 2,
      question.input,
    );
  }

  const { min, max } = question.input;
  const raw = min > 0 ? Math.sqrt(min * max) : (min + max) / 2;
  return snapToStep(raw, question.input);
}

/**
 * Tiers come from the same accuracy number, so a 90% year guess and a 90%
 * quantity guess earn the same mark.
 */
export function getTier(accuracy: number): AccuracyTier {
  if (accuracy >= 95) return "🎯";
  if (accuracy >= 80) return "🟢";
  if (accuracy >= 60) return "🟡";
  if (accuracy >= 30) return "🟠";
  return "🔴";
}

export function scoreGuess(question: Question, guess: number): GuessResult {
  const error = getError(question, guess);
  const accuracy = 100 * Math.max(0, 1 - error);
  return {
    questionId: question.id,
    guess,
    accuracy,
    score: Math.round(accuracy),
    error,
    tier: getTier(accuracy),
  };
}

export function getDailyScore(results: GuessResult[]): number {
  return results.reduce((sum, result) => sum + result.score, 0);
}

/**
 * Mean accuracy across the day's questions. This is the single headline
 * metric, shown with two decimal places.
 */
export function getAverageAccuracy(results: GuessResult[]): number {
  if (!results.length) return 0;
  return (
    results.reduce((sum, result) => sum + result.accuracy, 0) / results.length
  );
}
