import type { ContentQuestion } from "./content";

export type Question = ContentQuestion;

export type AccuracyTier = "🎯" | "🟢" | "🟡" | "🟠" | "🔴";

export interface GuessResult {
  questionId: string;
  guess: number;
  /** The single 0-100 metric shown for every answer type. */
  accuracy: number;
  /** Rounded accuracy, so a day's five questions add up to 500. */
  score: number;
  /** Normalised miss; 0 is exact and 1 is a full miss. */
  error: number;
  tier: AccuracyTier;
}

export interface SavedGame {
  dayNumber: number;
  date: string;
  /** Question IDs for that day, used to detect content changes between deploys. */
  questionIds?: string[];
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
