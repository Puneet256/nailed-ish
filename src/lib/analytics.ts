import type { PostHog } from "posthog-js";
import type { GuessResult, Question } from "@/types/game";
import { getAverageAccuracy } from "./scoring";

const FIRST_SEEN_KEY = "nailedish-first-seen-v1";
const DAY_MS = 86_400_000;
const MAX_QUEUED_EVENTS = 50;

type AnalyticsProperties = Record<
  string,
  string | number | boolean | null | undefined
>;

export interface Audience {
  isReturning: boolean;
  daysSinceFirstSeen: number;
  bucket: string;
}

/**
 * Coarse buckets keep adoption reporting useful without shipping an exact
 * timestamp or a per-user identifier.
 */
export function bucketDaysSinceFirstSeen(days: number | null): string {
  if (days === null) return "new";
  if (days <= 0) return "0";
  if (days === 1) return "1";
  if (days <= 3) return "2-3";
  if (days <= 7) return "4-7";
  if (days <= 14) return "8-14";
  if (days <= 30) return "15-30";
  return "31+";
}

export function getAudience(
  firstSeen: number | null,
  now = Date.now(),
): Audience {
  if (firstSeen === null) {
    return { isReturning: false, daysSinceFirstSeen: 0, bucket: "new" };
  }

  const days = Math.max(0, Math.floor((now - firstSeen) / DAY_MS));
  return {
    isReturning: true,
    daysSinceFirstSeen: days,
    bucket: bucketDaysSinceFirstSeen(days),
  };
}

let started = false;
let enabled = false;
let client: PostHog | null = null;
let queued: Array<{ event: string; properties: AnalyticsProperties }> = [];
let audience: Audience | null = null;

function readFirstSeen(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(FIRST_SEEN_KEY);
    if (!raw) return null;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function writeFirstSeen(value: number): void {
  try {
    window.localStorage.setItem(FIRST_SEEN_KEY, String(value));
  } catch {
    // Storage may be unavailable (private mode, quota); analytics still works
    // for this session, it just cannot tell whether the visitor is returning.
  }
}

function resolveAudience(): Audience {
  if (audience) return audience;
  audience = getAudience(readFirstSeen());
  return audience;
}

/**
 * Initialises PostHog once, and only in production builds that provide a key.
 * Development and preview builds stay silent and never write first-seen data.
 */
export function initAnalytics(): void {
  if (started || typeof window === "undefined") return;
  started = true;

  // Resolve the audience before recording this visit, so a first-time visitor
  // is reported as new rather than returning.
  resolveAudience();

  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (process.env.NODE_ENV !== "production" || !key) return;

  enabled = true;
  if (readFirstSeen() === null) writeFirstSeen(Date.now());

  void import("posthog-js")
    .then(({ default: posthog }) => {
      posthog.init(key, {
        api_host:
          process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
        // No PII: no autocapture, no pageviews, no replay, no surveys, no
        // person profiles and no cookies.
        autocapture: false,
        capture_pageview: false,
        capture_pageleave: false,
        disable_session_recording: true,
        disable_surveys: true,
        disable_external_dependency_loading: true,
        person_profiles: "never",
        persistence: "localStorage",
        disable_cookie: true,
        cross_subdomain_cookie: false,
        secure_cookie: true,
        respect_dnt: true,
        // PostHog adds the current URL/referrer to every event by default.
        // Strip them so query strings can never leak into analytics.
        before_send: (event) => {
          if (!event) return event;
          for (const key of [
            "$current_url",
            "$pathname",
            "$host",
            "$referrer",
            "$referring_domain",
            "$initial_current_url",
            "$initial_referrer",
            "$initial_referring_domain",
          ]) {
            delete event.properties[key];
          }
          return event;
        },
      });
      client = posthog;

      const pending = queued;
      queued = [];
      for (const item of pending) {
        posthog.capture(item.event, item.properties);
      }
    })
    .catch(() => {
      // Analytics must never break the game.
    });
}

function track(event: string, properties: AnalyticsProperties = {}): void {
  if (!started) initAnalytics();
  if (!enabled) return;

  const current = resolveAudience();
  const payload: AnalyticsProperties = {
    ...properties,
    is_returning: current.isReturning,
    days_since_first_seen_bucket: current.bucket,
    // Ask PostHog not to enrich events with GeoIP location.
    $geoip_disable: true,
  };

  if (client) {
    client.capture(event, payload);
    return;
  }

  queued.push({ event, properties: payload });
  if (queued.length > MAX_QUEUED_EVENTS) queued.shift();
}

export function trackAppOpened(dayNumber: number): void {
  track("app_opened", { day_number: dayNumber });
}

export function trackGameStarted(dayNumber: number): void {
  track("game_started", { day_number: dayNumber });
}

export function trackQuestionAnswered(
  dayNumber: number,
  question: Question,
  result: GuessResult,
): void {
  track("question_answered", {
    day_number: dayNumber,
    question_id: question.id,
    answer_type: question.answerType,
    category: question.category,
    difficulty: question.difficulty,
    score: result.score,
    accuracy: Number(result.accuracy.toFixed(2)),
  });
}

export function trackGameCompleted(
  dayNumber: number,
  results: GuessResult[],
): void {
  track("game_completed", {
    day_number: dayNumber,
    score: results.reduce((sum, result) => sum + result.score, 0),
    average_accuracy: Number(getAverageAccuracy(results).toFixed(2)),
    question_count: results.length,
    tiers: results.map((result) => result.tier).join(""),
  });
}

export function trackShareClicked(dayNumber: number, score: number): void {
  track("share_clicked", { day_number: dayNumber, score });
}
