import { readFile } from "node:fs/promises";
import path from "node:path";
import { LAUNCH_DATE, QUESTIONS_PER_DAY } from "../src/lib/config";
import {
  ContentValidationError,
  buildContent,
  formatIssue,
  serializeGeneratedContent,
} from "./content-lib";

const ROOT = process.cwd();
const QUESTIONS_CSV = path.join(ROOT, "content", "questions.csv");
const OVERRIDES_CSV = path.join(ROOT, "content", "overrides.csv");
const GENERATED_DIR = path.join(ROOT, "src", "generated");

// The files are written with LF. Normalise on read so a Windows checkout with
// CRLF does not report a false drift.
function normalizeLineEndings(value: string): string {
  return value.replace(/\r\n/g, "\n");
}

async function readGenerated(name: string): Promise<string | null> {
  try {
    return normalizeLineEndings(
      await readFile(path.join(GENERATED_DIR, name), "utf8"),
    );
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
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

  const expected = serializeGeneratedContent(result);
  const files = [
    { name: "questions.json", expected: expected.questions },
    { name: "schedule.json", expected: expected.schedule },
  ];

  let drift = false;
  for (const file of files) {
    const actual = await readGenerated(file.name);
    if (actual === null) {
      console.error(`error: src/generated/${file.name} is missing.`);
      drift = true;
      continue;
    }
    if (actual !== file.expected) {
      console.error(
        `error: src/generated/${file.name} is out of date with content/*.csv.`,
      );
      drift = true;
    }
  }

  if (drift) {
    console.error("\nRun `npm run content:build` and commit the result.");
    process.exitCode = 1;
    return;
  }

  console.log("Generated content matches content/*.csv.");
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
