import bank from "@/generated/questions.json";
import { QUESTIONS_PER_DAY } from "@/lib/config";
import type { Question } from "@/types/game";

// Temporary bridge until the generated schedule is wired into the game.
// The bank is grouped into fixed-size daily sets so the existing flow keeps
// working. Only complete sets are exposed.
const questions = bank.questions as unknown as Question[];

export const questionSets: Question[][] = [];
for (
  let index = 0;
  index + QUESTIONS_PER_DAY <= questions.length;
  index += QUESTIONS_PER_DAY
) {
  questionSets.push(questions.slice(index, index + QUESTIONS_PER_DAY));
}
