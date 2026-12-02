import { parse } from "csv-parse/sync";
import type {
  AnswerType,
  ContentQuestion,
  InputKind,
  NumberFormat,
  QuestionBankFile,
  ScheduleFile,
} from "../src/types/content";

export const QUESTION_HEADERS = [
  "id",
  "answerType",
  "inputKind",
  "prompt",
  "unit",
  "min",
  "max",
  "step",
  "answer",
  "scale",
  "sourceName",
  "sourceUrl",
  "asOf",
  "category",
  "difficulty",
  "fact",
  "status",
  "reviewedBy",
  "reviewedAt",
  "notes",
] as const;

export type ContentFile = "questions" | "overrides";

export interface ValidationIssue {
  file: ContentFile;
  /** 1-based CSV row number, counting the header as row 1. */
  row?: number;
  id?: string;
  field?: string;
  message: string;
}

export class ContentValidationError extends Error {
  readonly issues: ValidationIssue[];

  constructor(issues: ValidationIssue[]) {
    super(`Content validation failed with ${issues.length} issue(s).`);
    this.name = "ContentValidationError";
    this.issues = issues;
  }
}

export interface BuildContentInput {
  questionsCsv: string;
  overridesCsv?: string;
  launchDate: string;
  questionsPerDay?: number;
}

export interface BuildContentResult {
  questions: ContentQuestion[];
  schedule: ScheduleFile;
  overrides: Record<string, string[]>;
  warnings: ValidationIssue[];
  stats: {
    totalRows: number;
    reviewed: number;
    drafts: number;
    bankDays: number;
    overrides: number;
  };
}

/** The exact text written to `src/generated/`, shared by build and drift check. */
export function serializeGeneratedContent(result: BuildContentResult): {
  questions: string;
  schedule: string;
} {
  const bank: QuestionBankFile = { version: 1, questions: result.questions };
  return {
    questions: `${JSON.stringify(bank, null, 2)}\n`,
    schedule: `${JSON.stringify(result.schedule, null, 2)}\n`,
  };
}

interface RowContext {
  file: ContentFile;
  row: number;
  id?: string;
}

interface ParsedRow {
  id: string;
  status: string;
  question?: ContentQuestion;
}

interface CsvTable {
  headers: string[];
  rows: string[][];
}

export function formatIssue(issue: ValidationIssue): string {
  const file = issue.file === "questions" ? "questions.csv" : "overrides.csv";
  const row = issue.row ? ` row ${issue.row}` : "";
  const id = issue.id ? ` (${issue.id})` : "";
  const fieldName = issue.field ? ` [${issue.field}]` : "";
  return `${file}${row}${id}${fieldName}: ${issue.message}`;
}

export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function addDays(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

export function dayNumberForDate(launchDate: string, dateKey: string): number {
  const launch = Date.parse(`${launchDate}T00:00:00Z`);
  const date = Date.parse(`${dateKey}T00:00:00Z`);
  return Math.floor((date - launch) / 86_400_000) + 1;
}

export function deriveFormat(
  answerType: AnswerType,
  step: number,
  max: number,
): NumberFormat {
  if (answerType === "percent") return "percent";
  if (answerType === "year") return "year";
  if (step < 1) return "decimal";
  if (max >= 1_000_000) return "compact";
  return "integer";
}

function readCsv(csv: string, file: ContentFile): CsvTable {
  let records: string[][];
  try {
    records = parse(csv, {
      bom: true,
      columns: false,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }) as string[][];
  } catch (error) {
    throw new ContentValidationError([
      { file, message: `could not parse CSV: ${(error as Error).message}` },
    ]);
  }

  if (records.length === 0) {
    return { headers: [], rows: [] };
  }

  return {
    headers: records[0].map((header) => header.trim()),
    rows: records.slice(1),
  };
}

function requireHeaders(
  table: CsvTable,
  required: readonly string[],
  file: ContentFile,
): void {
  const missing = required.filter((header) => !table.headers.includes(header));
  if (missing.length > 0) {
    throw new ContentValidationError([
      {
        file,
        message: `missing required column(s): ${missing.join(", ")}.`,
      },
    ]);
  }
}

function rowToRecord(table: CsvTable, values: string[]): Record<string, string> {
  const record: Record<string, string> = {};
  table.headers.forEach((header, index) => {
    record[header] = (values[index] ?? "").trim();
  });
  return record;
}

function field(row: Record<string, string>, key: string): string {
  return (row[key] ?? "").trim();
}

function requiredField(
  row: Record<string, string>,
  key: string,
  issues: ValidationIssue[],
  context: RowContext,
): string {
  const value = field(row, key);
  if (value === "") {
    issues.push({ ...context, field: key, message: "is required." });
  }
  return value;
}

function numberField(
  row: Record<string, string>,
  key: string,
  issues: ValidationIssue[],
  context: RowContext,
): number | undefined {
  const raw = field(row, key);
  if (raw === "") {
    issues.push({ ...context, field: key, message: "is required." });
    return undefined;
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    issues.push({
      ...context,
      field: key,
      message: `must be a number (received "${raw}").`,
    });
    return undefined;
  }
  return value;
}

function isValidAsOf(value: string): boolean {
  if (/^\d{4}$/.test(value)) {
    const year = Number(value);
    return year >= 1800 && year <= 2100;
  }
  return isValidDateKey(value);
}

function validateSourceUrl(value: string): string | null {
  if (/[\s\u0000-\u001F\u0080-\uFFFF]/.test(value)) {
    return "must not contain spaces or non-ASCII characters.";
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return "must start with http:// or https://.";
    }
  } catch {
    return "is not a valid URL.";
  }
  return null;
}

function normalizePrompt(prompt: string): string {
  return prompt.toLowerCase().replace(/\s+/g, " ").trim();
}

function parseQuestionRow(
  row: Record<string, string>,
  rowNumber: number,
  issues: ValidationIssue[],
  warnings: ValidationIssue[],
): ParsedRow {
  const rowIssues: ValidationIssue[] = [];
  const id = field(row, "id");
  const context: RowContext = {
    file: "questions",
    row: rowNumber,
    id: id || undefined,
  };

  if (!id) {
    rowIssues.push({ ...context, field: "id", message: "is required." });
  }

  const answerType = requiredField(row, "answerType", rowIssues, context);
  const inputKind = requiredField(row, "inputKind", rowIssues, context);
  const prompt = requiredField(row, "prompt", rowIssues, context);
  const unit = requiredField(row, "unit", rowIssues, context);
  const sourceName = requiredField(row, "sourceName", rowIssues, context);
  const sourceUrl = requiredField(row, "sourceUrl", rowIssues, context);
  const asOf = requiredField(row, "asOf", rowIssues, context);
  const category = requiredField(row, "category", rowIssues, context);
  const fact = requiredField(row, "fact", rowIssues, context);
  const status = requiredField(row, "status", rowIssues, context);

  const min = numberField(row, "min", rowIssues, context);
  const max = numberField(row, "max", rowIssues, context);
  const step = numberField(row, "step", rowIssues, context);
  const answer = numberField(row, "answer", rowIssues, context);
  const difficulty = numberField(row, "difficulty", rowIssues, context);

  const scaleRaw = field(row, "scale");
  let scale: number | undefined;
  if (scaleRaw !== "") {
    const parsed = Number(scaleRaw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      rowIssues.push({
        ...context,
        field: "scale",
        message: "must be a positive number when provided.",
      });
    } else {
      scale = parsed;
    }
  }

  if (id && !/^[a-z0-9][a-z0-9-]*$/.test(id)) {
    rowIssues.push({
      ...context,
      field: "id",
      message: "must use lowercase letters, numbers and hyphens only.",
    });
  }

  if (answerType && !["quantity", "year", "percent"].includes(answerType)) {
    rowIssues.push({
      ...context,
      field: "answerType",
      message: `must be one of quantity, year or percent (received "${answerType}").`,
    });
  }

  if (inputKind && !["log", "linear", "discrete"].includes(inputKind)) {
    rowIssues.push({
      ...context,
      field: "inputKind",
      message: `must be one of log, linear or discrete (received "${inputKind}").`,
    });
  }

  if (status && !["draft", "reviewed"].includes(status)) {
    rowIssues.push({
      ...context,
      field: "status",
      message: `must be draft or reviewed (received "${status}").`,
    });
  }

  if (prompt && prompt.length < 10) {
    rowIssues.push({
      ...context,
      field: "prompt",
      message: "must be at least 10 characters long.",
    });
  }

  if (category && !/^[a-z][a-z0-9-]*$/.test(category)) {
    rowIssues.push({
      ...context,
      field: "category",
      message: "must use lowercase letters, numbers and hyphens only.",
    });
  }

  if (
    difficulty !== undefined &&
    (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 5)
  ) {
    rowIssues.push({
      ...context,
      field: "difficulty",
      message: "must be a whole number from 1 to 5.",
    });
  }

  if (asOf && !isValidAsOf(asOf)) {
    rowIssues.push({
      ...context,
      field: "asOf",
      message: 'must be a year (YYYY) or a valid date (YYYY-MM-DD).',
    });
  }

  if (sourceUrl) {
    const urlError = validateSourceUrl(sourceUrl);
    if (urlError) {
      rowIssues.push({ ...context, field: "sourceUrl", message: urlError });
    }
  }

  if (status === "reviewed") {
    requiredField(row, "reviewedBy", rowIssues, context);
    const reviewedAt = requiredField(row, "reviewedAt", rowIssues, context);
    if (reviewedAt && !isValidDateKey(reviewedAt)) {
      rowIssues.push({
        ...context,
        field: "reviewedAt",
        message: "must be a valid YYYY-MM-DD date.",
      });
    }
  } else {
    const reviewedAt = field(row, "reviewedAt");
    if (reviewedAt && !isValidDateKey(reviewedAt)) {
      rowIssues.push({
        ...context,
        field: "reviewedAt",
        message: "must be a valid YYYY-MM-DD date.",
      });
    }
  }

  if (min !== undefined && max !== undefined && min >= max) {
    rowIssues.push({
      ...context,
      field: "min",
      message: "must be smaller than max.",
    });
  }

  if (step !== undefined && step <= 0) {
    rowIssues.push({
      ...context,
      field: "step",
      message: "must be greater than 0.",
    });
  }

  if (
    answer !== undefined &&
    min !== undefined &&
    max !== undefined &&
    (answer < min || answer > max)
  ) {
    rowIssues.push({
      ...context,
      field: "answer",
      message: `must be within the slider range (${min} to ${max}).`,
    });
  }

  if (answerType === "percent") {
    if (inputKind === "log") {
      rowIssues.push({
        ...context,
        field: "inputKind",
        message: "percent questions must use linear or discrete input.",
      });
    }
    if (min !== undefined && min !== 0) {
      rowIssues.push({ ...context, field: "min", message: "percent questions must have min 0." });
    }
    if (max !== undefined && max !== 100) {
      rowIssues.push({ ...context, field: "max", message: "percent questions must have max 100." });
    }
    if (step !== undefined && step !== 1) {
      rowIssues.push({ ...context, field: "step", message: "percent questions must have step 1." });
    }
    if (answer !== undefined && !Number.isInteger(answer)) {
      rowIssues.push({
        ...context,
        field: "answer",
        message: "percent answers must be whole numbers.",
      });
    }
  }

  if (answerType === "year") {
    if (inputKind === "log") {
      rowIssues.push({
        ...context,
        field: "inputKind",
        message: "year questions must use linear or discrete input.",
      });
    }
    if (step !== undefined && step !== 1) {
      rowIssues.push({ ...context, field: "step", message: "year questions must have step 1." });
    }
    if (min !== undefined && !Number.isInteger(min)) {
      rowIssues.push({ ...context, field: "min", message: "year min must be a whole number." });
    }
    if (max !== undefined && !Number.isInteger(max)) {
      rowIssues.push({ ...context, field: "max", message: "year max must be a whole number." });
    }
    if (answer !== undefined && !Number.isInteger(answer)) {
      rowIssues.push({
        ...context,
        field: "answer",
        message: "year answers must be whole numbers.",
      });
    }
    if (min !== undefined && min < 1) {
      rowIssues.push({ ...context, field: "min", message: "year min must be at least 1." });
    }
    if (max !== undefined && max > 2100) {
      rowIssues.push({ ...context, field: "max", message: "year max must be 2100 or earlier." });
    }
  }

  if (answerType === "quantity" && inputKind === "log") {
    if (min !== undefined && min <= 0) {
      rowIssues.push({
        ...context,
        field: "min",
        message: "log-scale quantity questions must have min greater than 0.",
      });
    }
    if (answer !== undefined && answer <= 0) {
      rowIssues.push({
        ...context,
        field: "answer",
        message: "log-scale quantity answers must be greater than 0.",
      });
    }
  }

  if (
    answerType === "quantity" &&
    inputKind === "discrete" &&
    min !== undefined &&
    step !== undefined &&
    answer !== undefined
  ) {
    const steps = (answer - min) / step;
    if (Math.abs(steps - Math.round(steps)) > 1e-9) {
      rowIssues.push({
        ...context,
        field: "answer",
        message: "discrete answers must align with min + N × step.",
      });
    }
  }

  if (scale !== undefined && answerType !== "year") {
    warnings.push({
      ...context,
      field: "scale",
      message: "is only used by year questions and will be ignored.",
    });
  }

  issues.push(...rowIssues);

  if (rowIssues.length > 0) {
    return { id, status, question: undefined };
  }

  const question: ContentQuestion = {
    id,
    answerType: answerType as AnswerType,
    input: {
      kind: inputKind as InputKind,
      min: min as number,
      max: max as number,
      step: step as number,
      unit,
      format: deriveFormat(answerType as AnswerType, step as number, max as number),
    },
    prompt,
    answer: answer as number,
    ...(scale !== undefined ? { scale } : {}),
    source: { name: sourceName, url: sourceUrl, asOf },
    category,
    difficulty: difficulty as number,
    fact,
  };

  return { id, status, question };
}

interface ParseOverridesInput {
  launchDate: string;
  lastDate: string;
  questionsPerDay: number;
  reviewedIds: Set<string>;
}

function parseOverrides(
  csv: string,
  input: ParseOverridesInput,
): { overrides: Record<string, string[]>; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  const overrides: Record<string, string[]> = {};

  if (csv.trim() === "") {
    return { overrides, issues };
  }

  const table = readCsv(csv, "overrides");
  const idColumns = Array.from(
    { length: input.questionsPerDay },
    (_, index) => `q${index + 1}`,
  );
  requireHeaders(table, ["date", ...idColumns], "overrides");

  table.rows.forEach((values, index) => {
    const rowNumber = index + 2;
    if (values.length !== table.headers.length) {
      issues.push({
        file: "overrides",
        row: rowNumber,
        message: `has ${values.length} column(s), expected ${table.headers.length}.`,
      });
    }

    const row = rowToRecord(table, values);
    const date = field(row, "date");
    const context: RowContext = { file: "overrides", row: rowNumber };

    if (!date) {
      issues.push({ ...context, field: "date", message: "is required." });
      return;
    }
    if (!isValidDateKey(date)) {
      issues.push({
        ...context,
        field: "date",
        message: "must be a valid YYYY-MM-DD date.",
      });
      return;
    }
    if (overrides[date]) {
      issues.push({
        ...context,
        field: "date",
        message: `duplicates the override for ${date}.`,
      });
      return;
    }
    if (date < input.launchDate) {
      issues.push({
        ...context,
        field: "date",
        message: `is before the launch date ${input.launchDate}.`,
      });
      return;
    }
    if (date > input.lastDate) {
      issues.push({
        ...context,
        field: "date",
        message: `is outside the generated schedule window (${input.launchDate} to ${input.lastDate}). Add more reviewed questions before scheduling this date.`,
      });
      return;
    }

    const ids = idColumns.map((column) => field(row, column));
    const rowIssues: ValidationIssue[] = [];

    ids.forEach((id, idIndex) => {
      const column = idColumns[idIndex];
      if (!id) {
        rowIssues.push({ ...context, field: column, message: "is required." });
        return;
      }
      if (!input.reviewedIds.has(id)) {
        rowIssues.push({
          ...context,
          field: column,
          message: `references "${id}", which is not a reviewed question.`,
        });
      }
    });

    const presentIds = ids.filter(Boolean);
    if (new Set(presentIds).size !== presentIds.length) {
      rowIssues.push({ ...context, message: "contains duplicate question IDs." });
    }

    if (rowIssues.length > 0) {
      issues.push(...rowIssues);
      return;
    }

    overrides[date] = ids;
  });

  return { overrides, issues };
}

export function buildContent(input: BuildContentInput): BuildContentResult {
  const questionsPerDay = input.questionsPerDay ?? 5;

  if (!Number.isInteger(questionsPerDay) || questionsPerDay < 1) {
    throw new ContentValidationError([
      { file: "questions", message: "questionsPerDay must be a positive integer." },
    ]);
  }

  if (!isValidDateKey(input.launchDate)) {
    throw new ContentValidationError([
      {
        file: "questions",
        message: `launchDate "${input.launchDate}" is not a valid YYYY-MM-DD date.`,
      },
    ]);
  }

  const issues: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  const questionsTable = readCsv(input.questionsCsv, "questions");
  requireHeaders(questionsTable, QUESTION_HEADERS, "questions");

  const parsed: ParsedRow[] = [];
  const idRows = new Map<string, number>();
  const promptRows = new Map<string, { id: string; row: number }>();

  questionsTable.rows.forEach((values, index) => {
    const rowNumber = index + 2;

    if (values.length !== questionsTable.headers.length) {
      issues.push({
        file: "questions",
        row: rowNumber,
        message: `has ${values.length} column(s), expected ${questionsTable.headers.length}.`,
      });
    }

    const row = rowToRecord(questionsTable, values);
    const parsedRow = parseQuestionRow(row, rowNumber, issues, warnings);
    parsed.push(parsedRow);

    if (parsedRow.id) {
      if (idRows.has(parsedRow.id)) {
        issues.push({
          file: "questions",
          row: rowNumber,
          id: parsedRow.id,
          field: "id",
          message: `duplicates the id first used on row ${idRows.get(parsedRow.id)}.`,
        });
      } else {
        idRows.set(parsedRow.id, rowNumber);
      }
    }

    const prompt = field(row, "prompt");
    if (prompt) {
      const normalized = normalizePrompt(prompt);
      const existing = promptRows.get(normalized);
      if (existing) {
        issues.push({
          file: "questions",
          row: rowNumber,
          id: parsedRow.id || undefined,
          field: "prompt",
          message: `duplicates the prompt used by ${existing.id || `row ${existing.row}`}.`,
        });
      } else {
        promptRows.set(normalized, { id: parsedRow.id, row: rowNumber });
      }
    }
  });

  if (questionsTable.rows.length === 0) {
    issues.push({ file: "questions", message: "has no data rows." });
  }

  if (issues.length > 0) {
    throw new ContentValidationError(issues);
  }

  const reviewed = parsed
    .filter((row) => row.status === "reviewed" && row.question)
    .map((row) => row.question as ContentQuestion);
  const drafts = parsed.filter((row) => row.status === "draft").length;

  if (reviewed.length < questionsPerDay) {
    throw new ContentValidationError([
      {
        file: "questions",
        message: `needs at least ${questionsPerDay} reviewed questions to build a schedule, but found ${reviewed.length}.`,
      },
    ]);
  }

  const leftover = reviewed.length % questionsPerDay;
  if (leftover > 0) {
    warnings.push({
      file: "questions",
      message: `${leftover} reviewed question(s) are left over and will not appear in the schedule until more are added.`,
    });
  }

  const bankDays = Math.floor(reviewed.length / questionsPerDay);
  const lastDate = addDays(input.launchDate, bankDays - 1);

  const overrideResult = parseOverrides(input.overridesCsv ?? "", {
    launchDate: input.launchDate,
    lastDate,
    questionsPerDay,
    reviewedIds: new Set(reviewed.map((question) => question.id)),
  });

  if (overrideResult.issues.length > 0) {
    throw new ContentValidationError(overrideResult.issues);
  }

  const days: Record<string, string[]> = {};
  for (let index = 0; index < bankDays; index += 1) {
    const date = addDays(input.launchDate, index);
    const bankSet = reviewed
      .slice(index * questionsPerDay, (index + 1) * questionsPerDay)
      .map((question) => question.id);
    days[date] = overrideResult.overrides[date] ?? bankSet;
  }

  const questionById = new Map(reviewed.map((question) => [question.id, question]));
  for (const [date, ids] of Object.entries(days)) {
    const dayQuestions = ids
      .map((id) => questionById.get(id))
      .filter((question): question is ContentQuestion => Boolean(question));

    const categoryCounts = new Map<string, number>();
    for (const question of dayQuestions) {
      categoryCounts.set(
        question.category,
        (categoryCounts.get(question.category) ?? 0) + 1,
      );
    }
    const dominant = [...categoryCounts.entries()].find(
      ([, count]) => count >= Math.max(4, questionsPerDay - 1),
    );
    if (dominant) {
      warnings.push({
        file: "questions",
        message: `${date} has ${dominant[1]} questions in category "${dominant[0]}". Consider mixing categories.`,
      });
    }

    const difficulties = new Set(dayQuestions.map((question) => question.difficulty));
    if (dayQuestions.length > 1 && difficulties.size === 1) {
      warnings.push({
        file: "questions",
        message: `${date} has no difficulty spread (all difficulty ${dayQuestions[0].difficulty}).`,
      });
    }
  }

  const schedule: ScheduleFile = {
    version: 1,
    launchDate: input.launchDate,
    days,
  };

  return {
    questions: reviewed,
    schedule,
    overrides: overrideResult.overrides,
    warnings,
    stats: {
      totalRows: questionsTable.rows.length,
      reviewed: reviewed.length,
      drafts,
      bankDays,
      overrides: Object.keys(overrideResult.overrides).length,
    },
  };
}

export type { QuestionBankFile };
