# GH-600 Study Dashboard — Design Spec

**Date:** 2026-07-27
**Status:** Approved by user (mockups + technical design)
**Mockups:** `.superpowers/brainstorm/1745-1785158281/content/` (`pages.html`, `quiz-page.html`)

## Goal

A local, interactive web dashboard for the GH-600 certification study system. It answers two questions daily:

1. **Progress** — am I on track for the exam?
2. **Understanding** — does my actual understanding (quiz results) match what I *think* I understand (self-rating) and what the plan *expects* by now?

It also serves as the daily logging tool (study log, Feynman reflection) and an AI quiz generator, all writing back into the existing Obsidian markdown files.

## Decisions log

| Decision | Choice |
|---|---|
| Platform | Local web dashboard (not Obsidian-native, not hybrid) |
| Understanding metric | Self-rating (1–5) **and** quiz scores, both vs an expected curve |
| Data entry | Interactive — dashboard writes back to markdown daily notes |
| Tech stack | Minimal Node server (Express) + vanilla JS + Chart.js; no build step |
| Layout | 6 pages behind a top nav (single-page mode was rejected as cramped) |
| Landing page | 📈 Progress |
| Quiz engine | Claude Code CLI (`claude -p`), no API key |

## Architecture

```
gh600-dashboard/            ← new folder at repo root
├── package.json            (express, gray-matter, chart.js; scripts: start, test)
├── server.js               (HTTP server, 127.0.0.1:3600 only)
├── config.json             (dates, domains, targets, paths, parser patterns)
├── lib/
│   ├── vault.js            (markdown read/parse/write-back)
│   ├── metrics.js          (expected curve, readiness, gaps, streak)
│   └── quiz.js             (prompt assembly, claude -p job runner, grading)
├── public/                 (index.html, app.js, styles.css, chart.js copy)
└── test/                   (node:test — vault round-trip, metrics)
```

- Markdown files remain the single source of truth. The dashboard re-parses on each `GET /api/dashboard`; it holds no database.
- Server binds `127.0.0.1` only.
- `npm start` launches the server and opens the browser on the Progress page.

## Pages (6)

Top nav on every page: `✍️ Today · 📈 Progress · 🎯 Domains · 🧠 Quiz · 📝 Reflections · 🪨 Weak Spots` + always-visible exam countdown and streak.

1. **✍️ Today** — daily log form: study minutes, domain (dropdown of the 6 clusters), self-rating (1–5 stars), quiz score (auto-filled if today's quiz was taken on the Quiz page), flashcards created/reviewed, Feynman reflection (textarea), "hardest thing today", "adjust tomorrow". Save writes to `01-Daily/YYYY-MM-DD.md` (created from `Templates/Daily-Template.md` if missing). Side panel: derived checklist (read-only — SRS done if `flashcards-reviewed > 0`, quiz done if quiz fields set, Feynman done if text non-empty) and "suggested focus" (worst-gap domain).
2. **📈 Progress** (landing) — KPI tiles (hours 30d, study days, readiness vs expected, quiz avg 7d, best mock), readiness curve chart (expected dashed vs actual line, start → exam day), 12-week study heatmap, mock exam list/trend.
3. **🎯 Domains** — one card per exam cluster: exam-weight chip, three horizontal bars (expected-now / self-rated / quiz avg), gap badge, ⚠ overconfidence flag, open weak-spot count, last-studied date. Sorted worst gap first.
4. **🧠 Quiz** — three states: (a) setup: lesson picker (tree of `gh600-training-en/Theory` + `Labs`, optional "include related labs"; suggested lesson = worst gap), quiz type (Prompt 1 daily / Prompt 3 mock-20 / Prompt 9 self-test-10 / Bonus EN drill), language EN/VN, Generate; (b) taking: interactive MCQ (explanation reveals after answering), cloze inputs, open-ended with "reveal key points → self-mark"; (c) results: score, per-wrong-answer "+ create weak spot" button, auto-save (see Quiz flow).
5. **📝 Reflections** — timeline of daily Feynman + journal entries with date, domain, stars, quiz score; filters: domain, date range, "low-rated only"; "open in Obsidian" link (`obsidian://` URI).
6. **🪨 Weak Spots** — table (concept, domain, severity, age, review count), resolve button, quick-add field.

## Data model

### Sources (read)

| Files | Fields used |
|---|---|
| `gh600-study-system/01-Daily/*.md` | frontmatter: `date`, `study-minutes`, `domain-focus`, `flashcards-created`, `flashcards-reviewed`, `weak-spots-found`, `mood`, **new:** `self-rating`, `quiz-correct`, `quiz-total`; body: Feynman block, end-of-day journal |
| `gh600-study-system/04-Weak-Spots/*.md` | `severity`, `domain`, `created`, `review-count`, `resolved` |
| `gh600-study-system/05-Mock-Exam/*.md` | `date`, `score`, `weakest-domain`, `mock-number` |
| `gh600-training-en/Theory/*.md`, `Labs/*.md` | full text, for quiz generation only |
| `gh600-study-system/00-System/Prompt-Library.md` | prompt templates 1, 3, 9, Bonus EN (extracted by heading) |

### New frontmatter fields (added to `Templates/Daily-Template.md` and written by the dashboard)

- `self-rating:` integer 1–5 or empty — understanding of today's `domain-focus` (3 ≈ "can explain with notes")
- `quiz-correct:` / `quiz-total:` integers — displayed as "7/10"

Old notes without these fields simply contribute no data (no migration).

### `domain-focus` canonical values

`architecture` · `mcp` · `memory` · `evaluation` · `multi-agent` · `guardrails`. Unknown/legacy values (e.g., the existing `"Ag"`) are surfaced in the data-warnings panel and counted as uncategorized, never crash.

### `config.json` (seed values; user-editable)

```json
{
  "startDate": "2026-07-27",
  "examDate": "2026-09-27",
  "domains": [
    { "id": "architecture", "name": "Agent Architecture & SDLC", "weight": 0.175, "target": 85 },
    { "id": "mcp",          "name": "Tool Use & MCP",            "weight": 0.225, "target": 90 },
    { "id": "memory",       "name": "Memory & State",            "weight": 0.125, "target": 80 },
    { "id": "evaluation",   "name": "Evaluation & Tuning",       "weight": 0.175, "target": 80 },
    { "id": "multi-agent",  "name": "Multi-Agent Orchestration", "weight": 0.175, "target": 80 },
    { "id": "guardrails",   "name": "Guardrails, Security & RAI","weight": 0.125, "target": 75 }
  ],
  "blend": { "quiz": 0.6, "selfRating": 0.4 },
  "overconfidenceThreshold": 15,
  "paths": { "studySystem": "../gh600-study-system", "lessons": "../gh600-training-en" },
  "parser": { "feynmanHeading": "Feynman", "journalHeading": "Nhật ký cuối ngày" }
}
```

Weights are the midpoints of the official exam ranges, normalized to sum to 1. Targets seeded from the existing Progress-Tracker. Exam date is a placeholder the user edits (also editable from a small settings gear in the UI, which PATCHes `config.json`).

## Computed metrics

- **Per-domain expected(t)** — linear ramp from 0 at `startDate` to `target` at `examDate`.
- **Per-domain actual** — `blend.quiz × quizAvg + blend.selfRating × (selfRatingAvg / 5 × 100)`, using the last 14 days of entries for that domain (falls back to all-time if <2 entries in window). If only one of the two signals exists, that signal takes the full weight instead of the blend.
- **Gap** — `actual − expected(today)`, shown as ±%.
- **Overconfidence flag** — `(selfRatingAvg/5×100) − quizAvg ≥ overconfidenceThreshold`, only when both signals exist.
- **Readiness** — Σ (domain actual × weight); expected readiness analogous. KPI shows both and the delta.
- **Streak** — consecutive days ending today or yesterday with `study-minutes > 0`.
- **Quiz avg 7d** — mean of `quiz-correct/quiz-total` over last 7 days, all domains.

## API

| Endpoint | Purpose |
|---|---|
| `GET /api/dashboard` | Everything computed: KPIs, curve series, domain cards, heatmap, reflections, weak spots, mocks, warnings |
| `POST /api/daily/:date` | Upsert daily note (frontmatter keys + Feynman/journal sections) |
| `GET /api/lessons` | Tree of Theory/Lab files with title + related-labs mapping |
| `POST /api/quiz/generate` | `{files[], type, language}` → `{jobId}` (async) |
| `GET /api/quiz/job/:id` | `{status: pending\|done\|error, quiz?, message?}` |
| `POST /api/quiz/submit` | Answers → grading, saves quiz file, updates today's note |
| `POST /api/weak-spots` | Create weak-spot file from template |
| `PATCH /api/weak-spots/:slug` | `{resolved}` or `{reviewCountDelta}` |
| `PATCH /api/config` | Update editable settings (exam date, targets) |

## Write-back safety rules

1. Never rewrite whole files: update only known frontmatter keys (gray-matter round-trip) and replace text only between recognized section headings (configurable patterns in `config.json`). Everything else is preserved byte-for-byte — verified by round-trip tests.
2. Missing daily note → instantiate from `Templates/Daily-Template.md` with Templater variables (`<% date %>` etc.) substituted server-side.
3. First modification of any file per day → copy the original to the OS temp scratch dir as `.bak`.
4. New files (quizzes, weak spots) are append-only creations, never overwrite; name collisions get a `-2` suffix.
5. Flashcard/SR content (`<!--SR:...-->` comments, `Q::A` lines) is never touched — SRS scheduling stays in Obsidian.

## Quiz generation flow

1. Server reads selected lesson file(s), extracts the chosen prompt template from `Prompt-Library.md`, replaces the `[PASTE ...]` placeholder with lesson content, and appends: (a) answer-language instruction (EN/VN), (b) an instruction to output **only JSON** matching:
   ```json
   { "mcq": [{ "q", "options": ["A","B","C","D"], "correct": 1, "explanations": [..], "difficulty" }],
     "open": [{ "q", "keyPoints": [..] }],
     "cloze": [{ "text": "… {{c1::answer}} …" }] }
   ```
2. Runs `claude -p <prompt>` as a child process; 3-minute timeout; one job at a time (409 if busy). JSON extracted from the output (tolerant of surrounding text); parse failure → one automatic retry, then error state with copy-paste fallback (full prompt shown in a modal, textarea to paste the AI response back for parsing).
3. On submit: MCQ + cloze graded automatically (cloze: case-insensitive trimmed match), open-ended self-marked. Saved to `03-Quiz/Quiz-YYYY-MM-DD-<topic>.md` (rendered markdown: questions, user answers, correct answers, score). Today's daily note gets `quiz-correct`/`quiz-total` and, if empty, `domain-focus`.
4. Startup check: `claude --version`; if missing, Quiz page shows setup hint + copy-paste mode remains usable.

## Error handling

- Unparseable frontmatter / unknown domains / date-less files → collected into a "data warnings" list shown collapsed on Progress; charts skip bad rows.
- All write endpoints validate payloads (rating 1–5, minutes 0–600, date format) and return field-level errors.
- If `config.json` dates are invalid or exam date passed → banner prompting to update settings; expected curve hidden rather than misleading.

## Testing

- `node:test` units for: vault round-trip (edit one field → rest of file identical), template instantiation, section replacement, metrics (expected curve, blend, overconfidence, streak — fixed fixtures), quiz JSON extraction from noisy CLI output.
- Manual smoke: `npm start`, log a day, generate one quiz end-to-end.

## Out of scope (explicit)

- Mobile layout (desktop browser only), multi-user/auth, cloud sync
- SRS scheduling/review (stays in the Obsidian Spaced Repetition plugin; dashboard only reads the count fields)
- Editing lesson/theory content from the dashboard
- Automatic Obsidian Progress-Tracker.md updates (it remains, untouched, as the in-Obsidian fallback)
- Auto-start on boot / background service
