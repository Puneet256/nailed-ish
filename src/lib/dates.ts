import { LAUNCH_DATE } from "./config";

export function localDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDayNumber(date = new Date()): number {
  const start = new Date(`${LAUNCH_DATE}T00:00:00`);
  const today = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = Math.floor((today.getTime() - start.getTime()) / 86400000);
  return Math.max(1, diff + 1);
}

export function getDayNumberForDateKey(dateKey: string): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  return getDayNumber(new Date(year, month - 1, day));
}

/**
 * Milliseconds until the next local midnight. A small buffer makes sure the
 * timer fires after the calendar day has actually changed.
 */
export function msUntilNextLocalMidnight(now = new Date()): number {
  const next = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    250,
  );
  return Math.max(0, next.getTime() - now.getTime());
}
