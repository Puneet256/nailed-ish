# Content pipeline

The CSV files in this folder are the authoring source. The browser never reads them.

```
content/questions.csv  +  content/overrides.csv
              │
              ▼  npm run content:build
src/generated/questions.json
src/generated/schedule.json
              │
              ▼  next build
out/ (static site)
```

`npm run content:build` validates both CSVs and fails on any error. The generated JSON is committed so `npm run dev` works without running the script, and `prebuild` regenerates it on every production build.

## Files

- `questions.csv` — the full question bank, in schedule order.
- `overrides.csv` — optional date → five question IDs replacements.

## `questions.csv`

| Column | Notes |
|---|---|
| `id` | Stable and unique. Lowercase letters, numbers and hyphens. Never reuse or reorder. |
| `answerType` | `quantity`, `year` or `percent`. |
| `inputKind` | `log`, `linear` or `discrete`. |
| `prompt` | Include the population, geography and year when they matter. |
| `unit` | Shown next to the answer, e.g. `metres`, `year`, `%`. |
| `min`, `max`, `step` | Slider configuration. `min < max`, `step > 0`. |
| `answer` | Must be inside `[min, max]`. |
| `scale` | Year questions only. Accuracy tolerance in years. Defaults to `30`; use a larger value (e.g. `200`) for questions set centuries ago. |
| `sourceName` | Short citation, e.g. `Pew Research Center`. |
| `sourceUrl` | Absolute `http(s)` URL with no spaces or non-ASCII characters. |
| `asOf` | Year (`2024`) or full date (`2026-11-28`) the figure refers to. |
| `category` | Lowercase slug, e.g. `science`, `history`, `survey`. |
| `difficulty` | Whole number 1–5. |
| `fact` | One or two sentences shown on the reveal screen. |
| `status` | `draft` or `reviewed`. Only reviewed rows enter the schedule. |
| `reviewedBy` | Required when `status = reviewed`. |
| `reviewedAt` | Required when `status = reviewed`; `YYYY-MM-DD`. |
| `notes` | Optional internal note. Never shipped. |

Validation also rejects duplicate IDs, duplicate prompts, answers outside the range, invalid percent/year configuration, and malformed source URLs.

### Input kinds

- `log` — wide positive ranges: height, population, distance. `min` must be greater than 0.
- `linear` — years and bounded ranges.
- `discrete` — fixed increments of `step`; answers must align with `min + N × step`.

### Percent questions

Percent questions must use `linear` or `discrete`, `min = 0`, `max = 100`, `step = 1`, and a whole-number answer.

### Seed content

The current 25 rows are placeholders marked `reviewed` only so the pipeline can be exercised. Re-verify every answer and source before launch.

## `overrides.csv`

One row per date, with exactly five reviewed question IDs:

```csv
date,q1,q2,q3,q4,q5
2026-12-25,xmas-2026-1,xmas-2026-2,xmas-2026-3,xmas-2026-4,xmas-2026-5
```

Overrides use **Model A**:

- Every date in the schedule has a bank set.
- An override replaces that date's set.
- The replaced bank set is skipped forever.
- The next day continues with the next bank set.

An override date must fall inside the generated schedule window, which runs from `LAUNCH_DATE` for `floor(reviewed questions / 5)` days. With only five days of content, a Christmas override cannot be scheduled yet. Add enough reviewed questions first.

## Commands

```bash
npm run content:validate                          # validate only
npm run content:build                             # validate + write src/generated/
npm run content:check                             # fail if src/generated/ is stale
npm run content:preview -- --date=2026-12-25      # print one day's questions
```

`content:build` prints warnings for leftover questions, a day with four or more questions in one category, and a day with no difficulty spread. Warnings do not fail the build.
