import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { LAUNCH_DATE, QUESTIONS_PER_DAY } from "../src/lib/config";
import { localDateKey } from "../src/lib/dates";
import type { QuestionBankFile } from "../src/types/content";
import {
  ContentValidationError,
  buildContent,
  dayNumberForDate,
  formatIssue,
} from "./content-lib";

const ROOT = process.cwd();
const QUESTIONS_CSV = path.join(ROOT, "content", "questions.csv");
const OVERRIDES_CSV = path.join(ROOT, "content", "overrides.csv");
const GENERATED_DIR = path.join(ROOT, "src", "generated");

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const validateOnly = args.includes("--validate");
  const preview = args.includes("--preview");
  const dateArg = args.find((arg) => arg.startsWith("--date="));
  const date = dateArg?.slice("--date=".length) ?? localDateKey();

  if (args.includes("--help")) {
    console.log("Usage:");
    console.log("  npm run content:build");
    console.log("  npm run content:validate");
    console.log("  npm run content:preview -- --date=YYYY-MM-DD");
    return;
  }

  const questionsCsv = await readFile(QUESTIONS_CSV, "utf8");
  const overridesCsv = await readFile(OVERRIDES_CSV, "utf8");

  const result = buildContent({
    questionsCsv,
    overridesCsv,
    launchDate: LAUNCH_DATE,
    questionsPerDay: QUESTIONS_PER_DAY,
  });

  for (const warning of result.warnings) {
    console.warn(`warning: ${formatIssue(warning)}`);
  }

  if (validateOnly) {
    console.log(
      `Validated ${result.stats.reviewed} reviewed question(s) across ${result.stats.bankDays} day(s) (${result.stats.drafts} draft(s) ignored).`,
    );
    console.log(`${result.stats.overrides} override day(s).`);
    return;
  }

  if (preview) {
    const ids = result.schedule.days[date];
    if (!ids) {
      const dates = Object.keys(result.schedule.days);
      const first = dates[0];
      const last = dates[dates.length - 1];
      console.error(`No questions scheduled for ${date}. Available: ${first} to ${last}.`);
      process.exitCode = 1;
      return;
    }

    const dayNumber = dayNumberForDate(result.schedule.launchDate, date);
    const override = result.overrides[date] ? " (override)" : "";
    console.log(`\n${date} — Day ${dayNumber}${override}\n`);

    const byId = new Map(result.questions.map((question) => [question.id, question]));
    ids.forEach((id, index) => {
      const question = byId.get(id);
      if (!question) return;
      const answer =
        question.input.format === "percent"
          ? `Answer: ${question.answer}%`
          : question.input.format === "year"
            ? `Answer: year ${question.answer}`
            : `Answer: ${question.answer} ${question.input.unit}`;
      console.log(`${index + 1}. ${question.prompt}`);
      console.log(
        `   ${answer} | ${question.category} | difficulty ${question.difficulty}`,
      );
      console.log(
        `   Source: ${question.source.name} — ${question.source.url} (${question.source.asOf})`,
      );
      console.log(`   Fact: ${question.fact}\n`);
    });
    return;
  }

  await mkdir(GENERATED_DIR, { recursive: true });
  const bank: QuestionBankFile = { version: 1, questions: result.questions };
  await writeFile(
    path.join(GENERATED_DIR, "questions.json"),
    `${JSON.stringify(bank, null, 2)}\n`,
    "utf8",
  );
  await writeFile(
    path.join(GENERATED_DIR, "schedule.json"),
    `${JSON.stringify(result.schedule, null, 2)}\n`,
    "utf8",
  );

  console.log(
    `Wrote ${result.questions.length} question(s) and ${result.stats.bankDays} scheduled day(s) to src/generated/.`,
  );
}

main().catch((error: unknown) => {
  if (error instanceof ContentValidationError) {
    for (const issue of error.issues) {
      console.error(`error: ${formatIssue(issue)}`);
    }
    console.error(`\nContent validation failed with ${error.issues.length} issue(s).`);
    process.exitCode = 1;
    return;
  }

  console.error(error);
  process.exitCode = 1;
});
