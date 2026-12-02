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
```

The project uses Next.js static export (`out/`). Deploy that directory to any static host that supports static files, such as Cloudflare Pages, Netlify or Vercel.

## Checks

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm test            # Vitest
npm run check       # typecheck + lint + tests + production build
```

CI runs these checks on every push and pull request.

## Content

Question content is authored in CSV and compiled to JSON at build time:

```bash
npm run content:validate
npm run content:build
npm run content:preview -- --date=2026-12-25
```

- `content/questions.csv` — the question bank, in schedule order.
- `content/overrides.csv` — date-specific themed sets (Model A: the replaced bank set is skipped).
- `scripts/build-content.ts` — validator, schedule generator and preview CLI.
- `src/generated/questions.json` / `src/generated/schedule.json` — generated runtime data.

See `content/README.md` for the column reference and authoring rules. `prebuild` regenerates the JSON before every production build.

The runtime still reads the seed sets in `src/data/questions.ts`; wiring the generated schedule into the game is the next phase.

## Where to edit

- `content/questions.csv`: reviewed question content and sources.
- `content/overrides.csv`: festival/theme day overrides.
- `src/lib/config.ts`: set the launch date and timer length.
- `src/lib/scoring.ts`: scoring formulas and accuracy tiers.
- `src/components/`: all game UI components.
- `src/app/globals.css`: visual styling.

## How daily questions work

The content script assigns five reviewed questions to every date from `LAUNCH_DATE` onward, producing `src/generated/schedule.json`. An override date replaces that day's bank set, and the replaced set is skipped forever. Once the generated schedule is wired into the game, a day will be selected by the user's local calendar date, so every timezone gets a new set at local midnight.

Until then, the game calculates a day number from the local calendar date and `LAUNCH_DATE`, then cycles through the illustrative sets in `src/data/questions.ts`.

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

Quantity questions use absolute base-10 log ratio error. Year questions use the PRD's scaled absolute-year error. Each question scores from 100 down to zero over an error range of 1.5. Daily score is out of 500. Average fold-error is the geometric mean of each question's fold-error.
