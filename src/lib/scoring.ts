import type { AccuracyTier, GuessResult, Question } from "@/types/game";
import { snapToStep } from "./slider";

export function getError(question: Question, guess: number): number {
  if (question.answerType === "percent") {
    // Ten percentage points is one error unit; a 15-point miss scores zero.
    return Math.abs(guess - question.answer) / 10;
  }

  if (question.answerType === "year") {
    const scale = question.scale ?? 10;
    return Math.log10(1 + Math.abs(guess - question.answer) / scale);
  }

  if (question.answer > 0 && guess > 0) {
    return Math.abs(Math.log10(guess / question.answer));
  }

  // Linear quantities can include zero or negative answers, where a log ratio
  // is undefined. Fall back to a span-normalised absolute error.
  const span = Math.max(question.input.max - question.input.min, 1);
  return (Math.abs(guess - question.answer) / span) * 3;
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

export function getTier(foldError: number): AccuracyTier {
  if (foldError <= 1.05) return "🎯";
  if (foldError <= 1.25) return "🟢";
  if (foldError <= 2) return "🟡";
  if (foldError <= 10) return "🟠";
  return "🔴";
}

export function scoreGuess(question: Question, guess: number): GuessResult {
  const error = getError(question, guess);
  const foldError = Math.pow(10, error);
  const score = Math.round(100 * Math.max(0, 1 - error / 1.5));
  return {
    questionId: question.id,
    guess,
    score,
    error,
    foldError,
    tier: getTier(foldError),
  };
}

export function getDailyScore(results: GuessResult[]): number {
  return results.reduce((sum, result) => sum + result.score, 0);
}

export function getAverageFoldError(results: GuessResult[]): number {
  if (!results.length) return 0;
  const meanError =
    results.reduce((sum, result) => sum + result.error, 0) / results.length;
  return Math.pow(10, meanError);
}
