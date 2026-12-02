export type AnswerType = "quantity" | "year" | "percent";
export type InputKind = "log" | "linear" | "discrete";
export type NumberFormat = "integer" | "decimal" | "year" | "percent" | "compact";

export interface QuestionInput {
  kind: InputKind;
  min: number;
  max: number;
  step: number;
  unit: string;
  format: NumberFormat;
}

export interface QuestionSource {
  name: string;
  url: string;
  /** Year or full date the statistic refers to, e.g. "2024" or "2026-11-28". */
  asOf: string;
}

export interface ContentQuestion {
  id: string;
  answerType: AnswerType;
  input: QuestionInput;
  prompt: string;
  answer: number;
  /** Scoring tolerance used by year questions. */
  scale?: number;
  source: QuestionSource;
  category: string;
  difficulty: number;
  fact: string;
}

export interface QuestionBankFile {
  version: number;
  questions: ContentQuestion[];
}

export interface ScheduleFile {
  version: number;
  launchDate: string;
  days: Record<string, string[]>;
}
