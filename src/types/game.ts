import type { ContentQuestion } from "./content";

export type Question = ContentQuestion;

export type AccuracyTier = "🎯" | "🟢" | "🟡" | "🟠" | "🔴";

export interface GuessResult {
  questionId: string;
  guess: number;
  score: number;
  error: number;
  foldError: number;
  tier: AccuracyTier;
}

export interface SavedGame {
  dayNumber: number;
  date: string;
  guesses: GuessResult[];
  completed: boolean;
  /** Index of the question currently being played, if any. */
  activeIndex?: number;
  /** Absolute timestamp (ms) when the active question's timer expires. */
  deadline?: number;
  /** Debug: the timer is paused and holds `remaining` seconds. */
  paused?: boolean;
  remaining?: number;
}

export interface StreakData {
  current: number;
  lastPlayedDate: string | null;
}
