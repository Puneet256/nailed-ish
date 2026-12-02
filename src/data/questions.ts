import bank from "@/generated/questions.json";
import schedule from "@/generated/schedule.json";
import { QUESTIONS_PER_DAY } from "@/lib/config";
import { resolveDailyQuestions } from "@/lib/schedule";
import type { QuestionBankFile, ScheduleFile } from "@/types/content";
import type { Question } from "@/types/game";

const bankFile = bank as QuestionBankFile;
const scheduleFile = schedule as ScheduleFile;

export function getQuestionsForDate(dateKey: string, dayNumber: number): Question[] {
  return resolveDailyQuestions(
    scheduleFile,
    bankFile.questions,
    dateKey,
    dayNumber,
    QUESTIONS_PER_DAY,
  );
}

export function isScheduledDate(dateKey: string): boolean {
  return Boolean(scheduleFile.days[dateKey]);
}
