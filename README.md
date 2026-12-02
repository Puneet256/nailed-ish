# nailed...ish

A static, browser-only daily estimation game built with Next.js, React and TypeScript.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Build

```bash
npm run build
npm run preview   # build, then serve out/ on http://localhost:3000
```

The project uses Next.js static export (`out/`). `npm start` serves the exported site with `serve`; `next start` does not work with `output: "export"`.

## Hosting

The beta is deployed on Vercel. `next.config.ts` owns the static export, and `vercel.json` only adds security headers plus immutable caching for `/_next/static`; Vercel's Next.js integration serves `out/` automatically.

Node 22 is pinned in `.nvmrc` and `package.json`. Set these Vercel environment variables, or leave the key empty to disable analytics:

- `NEXT_PUBLIC_POSTHOG_KEY` — scope this to the **Production** environment so preview and branch deploys stay silent
- `NEXT_PUBLIC_POSTHOG_HOST` (defaults to PostHog US Cloud)

`.env.example` documents both. `.env*.local` is gitignored.

## Analytics

PostHog is loaded only in production builds that provide `NEXT_PUBLIC_POSTHOG_KEY`. Autocapture, automatic pageviews, pageleave, session recording, surveys, external dependency loading, person profiles and cookies are all disabled, and Do Not Track is respected. No prompt, answer, guess, URL or user identifier is sent.

Events:

- `app_opened` — day number, returning flag, first-seen bucket
- `game_started` — day number
- `question_answered` — question id, answer type, category, difficulty, score, accuracy
- `game_completed` — day number, score, average accuracy, question count, tiers
- `share_clicked` — day number, score

Every event carries `is_returning`, `days_since_first_seen_bucket` (`new`, `0`, `1`, `2-3`, `4-7`, `8-14`, `15-30`, `31+`) and `$geoip_disable: true`. First-seen is stored only in the visitor's localStorage. For full IP removal, also enable "Discard IP data" in the PostHog project settings.

## Checks

```bash
npm run typecheck     # TypeScript
npm run lint          # ESLint
npm test              # Vitest
npm run content:check # generated JSON matches content/*.csv
npm run check         # typecheck + lint + tests + content drift + production build
```

CI runs these checks on every push and pull request, including the content drift check.

## Content

Question content is authored in CSV and compiled to JSON at build time:

```bash
npm run content:validate
npm run content:build
npm run content:check
npm run content:preview -- --date=2026-12-25
```

- `content/questions.csv` — the question bank, in schedule order.
- `content/overrides.csv` — date-specific themed sets (Model A: the replaced bank set is skipped).
- `scripts/build-content.ts` — validator, schedule generator and preview CLI.
- `src/generated/questions.json` / `src/generated/schedule.json` — generated runtime data.

See `content/README.md` for the column reference and authoring rules. `prebuild` regenerates the JSON before every production build.

At runtime, `src/data/questions.ts` looks up the user's local calendar date in `schedule.json` and resolves the five question IDs against `questions.json`. Dates outside the generated window fall back to cycling through complete bank sets, so the game stays playable while the reviewed bank grows. Overrides are already baked into `schedule.json` at build time.

## Where to edit

- `content/questions.csv`: reviewed question content and sources.
- `content/overrides.csv`: festival/theme day overrides.
- `src/lib/config.ts`: set the launch date and timer length.
- `src/lib/scoring.ts`: scoring formulas and accuracy tiers.
- `src/lib/schedule.ts`: schedule lookup and bank fallback.
- `src/data/questions.ts`: resolves a date to its five runtime questions.
- `src/hooks/useLocalDate.ts`: local-date tracking and midnight rollover.
- `src/lib/analytics.ts`: production-gated PostHog events and audience buckets.
- `src/components/`: all game UI components.
- `src/app/globals.css`: visual styling.

## How daily questions work

The content script assigns five reviewed questions to every date from `LAUNCH_DATE` onward, producing `src/generated/schedule.json`. An override date replaces that day's bank set, and the replaced set is skipped forever.

The game selects a day by the user's local calendar date, so every timezone gets a new set at local midnight. `useLocalDate` also rolls the session over when a tab regains focus, which handles laptops that were asleep across midnight. A saved game is only restored when its date, day number and question IDs all match the current schedule; otherwise the day starts fresh.

If today is outside the generated schedule (for example, after the reviewed bank runs out), the runtime falls back to cycling through complete bank sets. Add reviewed questions to extend the real schedule.

## Browser-only limitations

Progress, results and streaks live in localStorage on the current browser/device. Clearing browser data or switching devices loses that data. There are no accounts, server-side scores, global percentile or anti-cheat guarantees.

## Debugging

A debug panel appears when the URL includes `?debug=1`. The panel can:

- reset the game while keeping your streak
- reset the streak or all local data
- pause and resume the question timer (the frozen time survives reloads)
- skip the current question or finish the whole game
- force the timer to 10, 5 or 2 seconds remaining (useful for testing reload/resume)
- copy the current localStorage state

## Scoring

Every question gets one comparable 0-100 accuracy number, computed with a type-specific tolerance:

- **Quantity (log):** base-10 log-ratio error; 10× off is a full miss.
- **Quantity (linear/discrete):** absolute error over half the slider span.
- **Percent:** percentage-point error; 15 points off is a full miss.
- **Year:** absolute-year error; 30 years off is a full miss by default, or the question's `scale` when set (e.g. `200` for ancient history).

Accuracy falls linearly from 100 at an exact answer to 0 at the tolerance. A question's score is the rounded accuracy, and the daily score is the sum of the five scores, out of 500.

Accuracy tiers come from the same number: 🎯 95+, 🟢 80+, 🟡 60+, 🟠 30+, 🔴 below 30. The results screen reports average accuracy as the mean question accuracy, shown with two decimal places.
