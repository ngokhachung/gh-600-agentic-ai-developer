# GH-600 Study Dashboard

Local dashboard for the GH-600 certification study system. Reads/writes the markdown files in `../gh600-study-system` — Obsidian stays the source of truth.

## Quick start

    cd gh600-dashboard
    npm install
    npm start          # opens http://127.0.0.1:3600 on the Progress page

## Requirements

- Node.js 20+
- Claude Code CLI on PATH (for quiz generation; all other features work without it)

## Configuration

Edit `config.json` — most importantly `examDate` (also editable from the Progress page settings card) and `startDate`. Domain targets, exam weights, and parser heading patterns live there too.

## Pages

| Page | What it does |
|---|---|
| **📈 Progress** (landing) | KPIs, expected-vs-actual readiness curve, study heatmap, mock exam scores |
| **✍️ Today** | Daily log form with star rating, Feynman reflection, checklist, suggested focus |
| **🎯 Domains** | Per-domain cards showing expected-now vs self-rated vs quiz average, gaps and overconfidence flags |
| **🧠 Quiz** | Pick a lesson, Claude generates a scenario quiz; take it, get graded; wrong answers become weak spots |
| **📝 Reflections** | Timeline of daily Feynman entries, filterable by domain and rating |
| **🪨 Weak Spots** | Open knowledge gaps, sorted by severity; one-click resolve, quick-add |

## How it works

The dashboard parses your Obsidian daily notes (`01-Daily/YYYY-MM-DD.md`), weak-spot files, and mock exams on every request. It never owns a database — your markdown files are the single source of truth. The Today page and Quiz page write back into those same files (only the fields they know about; everything else is preserved).

## Tests

    npm test    # uses Node --test (built-in). Use PowerShell:
                # node --test test/config.test.js test/vault.test.js test/metrics.test.js test/quiz.test.js test/api.test.js

## Tech

Node/Express backend, vanilla JS frontend with Chart.js, no build step. Data written to the same `gh600-study-system/` folder your Obsidian vault uses.
