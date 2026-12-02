import type { ContentQuestion, ScheduleFile } from "@/types/content";

/**
 * Resolve the five questions for a calendar date.
 *
 * The generated schedule is authoritative. Dates outside the generated window
 * (for example after the reviewed bank runs out) fall back to cycling through
 * the bank so the game keeps working until more content is added.
 */
export function resolveDailyQuestions(
  schedule: ScheduleFile,
  bank: ContentQuestion[],
  dateKey: string,
  dayNumber: number,
  questionsPerDay: number,
): ContentQuestion[] {
  const scheduledIds = schedule.days[dateKey];

  if (scheduledIds) {
    const byId = new Map(bank.map((question) => [question.id, question]));
    const scheduled = scheduledIds
      .map((id) => byId.get(id))
      .filter((question): question is ContentQuestion => Boolean(question));

    if (scheduled.length === questionsPerDay) {
      return scheduled;
    }
  }

  return bankSetForDay(bank, dayNumber, questionsPerDay);
}

export function bankSetForDay(
  bank: ContentQuestion[],
  dayNumber: number,
  questionsPerDay: number,
): ContentQuestion[] {
  const sets: ContentQuestion[][] = [];

  for (let index = 0; index + questionsPerDay <= bank.length; index += questionsPerDay) {
    sets.push(bank.slice(index, index + questionsPerDay));
  }

  if (!sets.length) return [];

  const safeDay = Math.max(1, dayNumber);
  return sets[(safeDay - 1) % sets.length];
}
