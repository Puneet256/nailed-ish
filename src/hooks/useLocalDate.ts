"use client";

import { useEffect, useState } from "react";
import { localDateKey, msUntilNextLocalMidnight } from "@/lib/dates";

/**
 * The user's local calendar date. Starts as `null` so server-rendered HTML
 * never disagrees with the browser's timezone, then rolls over at local
 * midnight (and when the tab regains focus or visibility).
 */
export function useLocalDate(): string | null {
  const [dateKey, setDateKey] = useState<string | null>(null);

  useEffect(() => {
    let timeout = 0;

    const sync = () => setDateKey(localDateKey());

    const scheduleNext = () => {
      timeout = window.setTimeout(() => {
        sync();
        scheduleNext();
      }, msUntilNextLocalMidnight());
    };

    sync();
    scheduleNext();
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);

    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return dateKey;
}
