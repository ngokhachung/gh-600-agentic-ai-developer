---
title: "Lab 06 — Observability: Artifact for Every Agent Action"
type: lab
week: 2
lab_number: 6
skill_cluster: "Architecture & SDLC"
difficulty: "Medium"
effort_minutes: "75-90"
tags:
  - "#lab"
  - "#week-02"
  - "#observability"
  - "#artifacts"
  - "#traceability"
  - "#audit"
prev: "[[Lab-05-Branch-Protection-CODEOWNERS]]"
next: "[[Lab-07-GitHub-MCP-VSCode]]"
theory_ref: "[[Week-02-Agent-Architecture-SDLC]]"
---

# LAB 06 — OBSERVABILITY: ARTIFACT FOR EVERY AGENT ACTION

> **Lab objective:** Set up a pipeline so that every time the agent performs an action, a complete artifact bundle is uploaded (plan, log, decisions, output). This satisfies the exam's traceability requirement.

**Effort:** 75–90 minutes
**Week:** 2
**Skill:** Architecture & SDLC — Observability & Inspectable artifacts

---

## 1. Prerequisites

- [ ] Labs 01–05 completed
- [ ] CI workflow has executed
- [ ] Branch protection is configured

---

## 2. Step 1: Folder layout for agent artifacts

### 2.1. Convention

```
.agent/
├── plans/           # YAML plans
├── decisions/       # Decision log per session
├── tool-calls/      # JSONL tool call log
├── outputs/         # Final outputs
└── README.md        # How to interpret
```

### 2.2. Create folders & README

```bash
cd ~/gh600-lab-test
mkdir -p .agent/{plans,decisions,tool-calls,outputs}
```

File `.agent/README.md`:

```markdown
# Agent Artifacts

This directory contains artifacts produced by agent sessions.

## Structure

- `plans/` — YAML plans before execution (committed for traceability)
- `decisions/` — Markdown logs of agent decisions per session
- `tool-calls/` — JSONL log of every tool call (session-id.jsonl)
- `outputs/` — Final outputs (PR refs, generated files manifest)

## Retention
- Plans & decisions: kept forever (audit)
- Tool-calls: 90 days
- Outputs: kept forever (referenced from PR descriptions)

## How to read

For each agent session, look for files matching the session ID across folders.
```

Commit:
```bash
git checkout -b feat/agent-observability
git add .agent/
git commit -m "Setup agent artifact directory"
git push -u origin feat/agent-observability
```

Open the PR and merge.

---

## 3. Step 2: Update the agent profile to require artifacts

### 3.1. Edit `feature-implementer.agent.md`

Append to the prompt:

```markdown
## Artifact Production (MANDATORY)

For every session, produce these artifacts:

1. **Plan file:** `.agent/plans/YYYY-MM-DD-<task-slug>.yaml`
   - Output your initial plan here
   - Commit as part of the PR

2. **Decision log:** `.agent/decisions/YYYY-MM-DD-<task-slug>.md`
   - For each significant decision, write:
     ```markdown
     ## Decision N: <title>
     - **Step:** <step id>
     - **Options considered:**
       - Option A: <description>
       - Option B: <description>
     - **Chosen:** <which one>
     - **Rationale:** <why>
     - **Trade-offs accepted:** <what we gave up>
     ```

3. **Tool-call log:** `.agent/tool-calls/<session-id>.jsonl`
   - One JSON line per tool call:
     ```json
     {"timestamp": "ISO8601", "tool": "name", "args": {...}, "result_summary": "..."}
     ```

4. **Output manifest:** `.agent/outputs/<session-id>.json`
   - Final summary:
     ```json
     {
       "session_id": "...",
       "files_created": [],
       "files_modified": [],
       "tests_added": 0,
       "duration_minutes": 0,
       "status": "completed"
     }
     ```

ALL artifacts must be committed in the same PR. Plan should be committed FIRST (before code changes).
```

Commit:
```bash
git checkout -b feat/agent-with-artifacts
# edit .github/agents/feature-implementer.agent.md
git add .github/agents/feature-implementer.agent.md
git commit -m "Require agent to produce inspectable artifacts"
git push -u origin feat/agent-with-artifacts
```

Open the PR and merge.

---

## 4. Step 3: Workflow that automatically uploads artifacts

### 4.1. Create the workflow

File `.github/workflows/agent-artifacts.yml`:

```yaml
name: Agent Artifact Upload

on:
  pull_request:
    types: [opened, synchronize]

jobs:
  validate-and-upload:
    runs-on: ubuntu-latest
    if: contains(github.event.pull_request.user.login, 'copilot') || github.event.pull_request.user.type == 'Bot'
    permissions:
      contents: read
      pull-requests: write
    
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.pull_request.head.sha }}
      
      - name: Validate agent artifacts present
        run: |
          set -e
          
          echo "🔍 Checking for required agent artifacts..."
          
          # Check plan exists
          PLAN_COUNT=$(find .agent/plans -name "*.yaml" -newer .agent/README.md 2>/dev/null | wc -l)
          if [ "$PLAN_COUNT" -eq "0" ]; then
            echo "❌ No plan file found in .agent/plans/"
            echo "Agent PRs must include a plan."
            exit 1
          fi
          echo "✅ Plan: $PLAN_COUNT file(s)"
          
          # Check decision log
          DECISION_COUNT=$(find .agent/decisions -name "*.md" -newer .agent/README.md 2>/dev/null | wc -l)
          if [ "$DECISION_COUNT" -eq "0" ]; then
            echo "⚠️ No decision log found (warning, not fatal)"
          else
            echo "✅ Decisions: $DECISION_COUNT file(s)"
          fi
      
      - name: Validate plan schema
        run: |
          # Install yamllint
          pip install yamllint
          
          # Validate all plan files
          for plan in .agent/plans/*.yaml; do
            if [ -f "$plan" ]; then
              echo "Validating $plan..."
              yamllint -d '{extends: default, rules: {line-length: disable, document-start: disable}}' "$plan" || true
            fi
          done
      
      - name: Upload artifacts to workflow
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: agent-artifacts-pr-${{ github.event.pull_request.number }}
          path: .agent/
          retention-days: 90
      
      - name: Comment summary on PR
        if: success()
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            const path = require('path');
            
            // Find plan files
            const plansDir = '.agent/plans';
            const plans = fs.existsSync(plansDir) 
              ? fs.readdirSync(plansDir).filter(f => f.endsWith('.yaml'))
              : [];
            
            const decisionsDir = '.agent/decisions';
            const decisions = fs.existsSync(decisionsDir)
              ? fs.readdirSync(decisionsDir).filter(f => f.endsWith('.md'))
              : [];
            
            const body = `## 🤖 Agent Artifact Summary
            
            - **Plans:** ${plans.length} (${plans.join(', ') || 'none'})
            - **Decisions:** ${decisions.length}
            
            Artifacts uploaded for 90-day retention.
            View workflow run for download links.`;
            
            github.rest.issues.createComment({
              owner: context.repo.owner,
              repo: context.repo.repo,
              issue_number: context.issue.number,
              body
            });
```

### 4.2. Commit

```bash
git checkout -b feat/artifact-workflow
git add .github/workflows/agent-artifacts.yml
git commit -m "Add agent artifact validation workflow"
git push -u origin feat/artifact-workflow
```

Open the PR and merge.

---

## 5. Step 4: Test on an agent session

### 5.1. Assign a task with artifact requirements

In VS Code, select agent `feature-implementer`. Prompt:

```
Add a function calculateTax(amount, rate) to src/calculator.js that:
- Validates inputs are numbers
- Returns amount * rate
- Handles edge cases (negative rate, zero amount)
- Has Jest tests for happy path + edge cases

Produce all required artifacts per your protocol (plan, decisions, tool-calls, outputs).
```

### 5.2. Observe

The agent SHOULD:
1. Output a Phase 1 plan
2. After approval, create the files:
   - `.agent/plans/2026-05-15-calculate-tax.yaml`
   - `.agent/decisions/2026-05-15-calculate-tax.md`
   - `.agent/tool-calls/<session-id>.jsonl`
   - `.agent/outputs/<session-id>.json`
3. Modify production code (`src/calculator.js`)
4. Add tests
5. Commit everything

### 5.3. Inspect the artifacts

After the agent finishes, open `.agent/decisions/...md`:

```markdown
## Decision 1: Validation strategy

- **Step:** 1 (Add validation to calculateTax)
- **Options considered:**
  - Option A: typeof check at start
  - Option B: Use a validator library (e.g., joi)
  - Option C: TypeScript types (would require migration)
- **Chosen:** A
- **Rationale:** Simplest, no new deps, consistent with other functions in the file
- **Trade-offs accepted:** Less expressive than schema-based validation
```

This is **traceable reasoning** — 6 months later during audit, the reasoning is still clear.

---

## 6. Step 5: View artifacts within a PR

### 6.1. Open a PR from the agent's branch

```bash
git push origin <agent-branch>
```

Open the PR on GitHub.

### 6.2. The workflow runs

Workflow `agent-artifacts.yml` will:
- Validate that the plan exists
- Upload the entire `.agent/` directory as an artifact
- Comment a summary on the PR

### 6.3. Download & verify

On the PR page → click "Checks" → workflow run → bottom of page → "Artifacts" section → download the zip.

---

## 7. Step 6: Lifecycle - retention check

### 7.1. Understand retention

Workflow `upload-artifact` defaults:
- Public repo: 90 days
- Private repo: 90 days (configurable up to 400)
- Set explicitly via `retention-days: 90`

### 7.2. Permanent storage for critical artifacts

Some artifacts must be kept **forever** (audit):
- Plans for production changes
- Decision logs for security actions
- Outputs for compliance-required actions

→ Commit them into the repo (`.agent/` is committed) instead of relying on workflow artifacts.

### 7.3. Cleanup policy

For non-critical artifacts:

```yaml
# Periodically delete old artifacts
on:
  schedule:
    - cron: '0 0 * * 0'  # weekly

jobs:
  cleanup:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/github-script@v7
        with:
          script: |
            // Delete artifacts older than 90 days
            // (already auto-handled by retention-days, but you can force more)
```

---

## 8. Step 7: Attribution in commits

### 8.1. Convention

Agent commits SHOULD include:

```
Add calculateTax function

Implements per plan in .agent/plans/2026-05-15-calculate-tax.yaml

Co-authored-by: copilot-swe-agent[bot] <198982749+Copilot@users.noreply.github.com>
Agent-Profile: feature-implementer
Agent-Session: abc123def456
Plan-Reference: .agent/plans/2026-05-15-calculate-tax.yaml
```

### 8.2. Verify

```bash
git log --format=fuller -1
```

Author and Co-authored-by must both appear.

### 8.3. Search by attribution

```bash
# Find every agent commit
git log --grep="copilot-swe-agent" --all

# Find by session
git log --grep="Agent-Session: abc123" --all
```

---

## 9. Step 8: Dashboard for observability

### 9.1. Build a simple dashboard

File `scripts/agent-stats.sh`:

```bash
#!/bin/bash
echo "=== Agent Activity Stats ==="
echo ""
echo "Total plans:"
find .agent/plans -name "*.yaml" | wc -l

echo "Total decision logs:"
find .agent/decisions -name "*.md" | wc -l

echo "Total tool-call logs:"
find .agent/tool-calls -name "*.jsonl" | wc -l

echo ""
echo "Most recent agent sessions:"
ls -lt .agent/plans/*.yaml 2>/dev/null | head -5

echo ""
echo "Agent commits last 30 days:"
git log --since="30 days ago" --author="copilot" --oneline | wc -l
```

Run:
```bash
chmod +x scripts/agent-stats.sh
./scripts/agent-stats.sh
```

---

## 10. Validation Checklist

- [ ] Folder `.agent/` with subfolders created
- [ ] Agent profile requires artifact production
- [ ] Workflow `agent-artifacts.yml` created and executing
- [ ] Test agent session: produces all 4 artifact types
- [ ] PR comment summary is auto-generated
- [ ] Workflow artifact upload succeeds (downloadable)
- [ ] Commits include `Co-authored-by` attribution
- [ ] Decision log captures "options considered + rationale"
- [ ] Plan committed before code changes (verify via timestamps)
- [ ] Dashboard script runs successfully

---

## 11. Troubleshooting

### Workflow fails with "No plan file found"

- The agent may not have created the plan file. Remind the agent via prompt.
- Verify the path: `.agent/plans/*.yaml`
- Do file names contain spaces or special characters?

### Artifact upload fails "No files"

- `path: .agent/` must exist
- Add `if-no-files-found: warn` so the workflow does not fail:
```yaml
- uses: actions/upload-artifact@v4
  with:
    name: agent-artifacts
    path: .agent/
    if-no-files-found: warn
```

### YAML validation fails

- yamllint is too strict. Disable some rules in `.yamllint.yml`:
```yaml
extends: default
rules:
  line-length: disable
  document-start: disable
  trailing-spaces: enable
```

### Agent ignores the artifact requirement

- The prompt must be emphatic: "Failure to produce all 4 artifacts will be treated as task failure."
- Or add a validation step immediately after the agent action, failing the workflow if any are missing.

---

## 12. Reflection questions

1. Among the 4 artifact types (plan/decision/tool-call/output), which is most important for audit?
2. Retention: are 90 days sufficient? When should you keep forever?
3. How does `Co-authored-by` help compared with the Author field alone?
4. In an audit 6 months later, is the agent's "decision log" sufficiently clear?
5. Trade-off: very detailed logs (more storage) vs sparse (lost context)?

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** Name the 4 artifact types an agent session should produce.
**A:** Plan (YAML), Decision log (Markdown), Tool-call log (JSONL), Output manifest (JSON).

#flashcard
**Q:** What is the default retention period for workflow artifacts on GitHub?
**A:** 90 days for both public and private repos (configurable up to ~400 days).


## 13. Resources

- [GitHub Actions artifacts](https://docs.github.com/en/actions/using-workflows/storing-workflow-data-as-artifacts)
- [Workflow artifacts retention](https://docs.github.com/en/actions/learn-github-actions/usage-limits-billing-and-administration)
- [GitHub Commit attribution](https://docs.github.com/en/pull-requests/committing-changes-to-your-project/creating-and-editing-commits/creating-a-commit-with-multiple-authors)

---

**Next:** Week 3, Lab 07 — Configure GitHub MCP server in VS Code.

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-05-Branch-Protection-CODEOWNERS|← Lab 05 Branch Protection CODEOWNERS]] |
| → Next lab | [[Lab-07-GitHub-MCP-VSCode|Lab 07 GitHub MCP VSCode →]] |
| 📖 Theory | [[Week-02-Agent-Architecture-SDLC]] |
| 🏠 Index | [[_INDEX]] |
