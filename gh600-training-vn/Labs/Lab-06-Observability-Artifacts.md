# LAB 06 — OBSERVABILITY: ARTIFACT CHO MỖI AGENT ACTION

> **Mục tiêu lab:** Setup pipeline để mỗi lần agent thực hiện action, một bộ artifact đầy đủ được upload (plan, log, decisions, output). Đáp ứng requirement traceability của kỳ thi.

**Thời lượng:** 75–90 phút
**Tuần:** 2
**Skill:** Architecture & SDLC — Observability & Inspectable artifacts

---

## 1. Prerequisites

- [ ] Labs 01–05 hoàn thành
- [ ] CI workflow đã chạy
- [ ] Branch protection đã setup

---

## 2. Bước 1: Cấu trúc folder cho agent artifacts

### 2.1. Quy ước

```
.agent/
├── plans/           # YAML plans
├── decisions/       # Decision log per session
├── tool-calls/      # JSONL tool call log
├── outputs/         # Final outputs
└── README.md        # How to interpret
```

### 2.2. Tạo folder & README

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

Tạo PR, merge.

---

## 3. Bước 2: Update agent profile yêu cầu artifact

### 3.1. Sửa `feature-implementer.agent.md`

Thêm vào prompt:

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

Tạo PR và merge.

---

## 4. Bước 3: Workflow tự động upload artifact

### 4.1. Tạo workflow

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

Tạo PR, merge.

---

## 5. Bước 4: Test trên agent session

### 5.1. Giao task cho agent với artifact requirement

Trong VS Code, chọn agent `feature-implementer`. Prompt:

```
Add a function calculateTax(amount, rate) to src/calculator.js that:
- Validates inputs are numbers
- Returns amount * rate
- Handles edge cases (negative rate, zero amount)
- Has Jest tests for happy path + edge cases

Produce all required artifacts per your protocol (plan, decisions, tool-calls, outputs).
```

### 5.2. Quan sát

Agent NÊN:
1. Output Phase 1 plan
2. Sau approval, tạo các file:
   - `.agent/plans/2026-05-15-calculate-tax.yaml`
   - `.agent/decisions/2026-05-15-calculate-tax.md`
   - `.agent/tool-calls/<session-id>.jsonl`
   - `.agent/outputs/<session-id>.json`
3. Sửa code chính (`src/calculator.js`)
4. Thêm test
5. Commit tất cả

### 5.3. Inspect artifacts

Sau khi agent done, mở `.agent/decisions/...md`:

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

Đây là **traceable reasoning** — sau 6 tháng audit vẫn hiểu vì sao.

---

## 6. Bước 5: View artifact trong PR

### 6.1. Tạo PR từ branch agent đã làm

```bash
git push origin <agent-branch>
```

Tạo PR trên GitHub.

### 6.2. Workflow chạy

Workflow `agent-artifacts.yml` sẽ:
- Validate plan exists
- Upload toàn bộ `.agent/` làm artifact
- Comment summary trên PR

### 6.3. Download & verify

Trên trang PR → Click "Checks" → workflow run → bottom của page → "Artifacts" section → download zip.

---

## 7. Bước 6: Lifecycle - retention check

### 7.1. Hiểu retention

Workflow `upload-artifact` mặc định:
- Public repo: 90 days
- Private repo: 90 days (configurable up to 400)
- Set explicit qua `retention-days: 90`

### 7.2. Permanent storage cho critical artifacts

Một số artifact cần lưu **forever** (audit):
- Plans cho production change
- Decision log cho security action
- Output cho compliance-required action

→ Commit chúng vào repo (`.agent/` is committed) thay vì rely on workflow artifacts.

### 7.3. Cleanup policy

Cho artifact ko critical:

```yaml
# Định kỳ delete artifact cũ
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

## 8. Bước 7: Attribution trong commit

### 8.1. Convention

Agent commits NÊN có:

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

Phải thấy Author và Co-authored-by.

### 8.3. Search bằng attribution

```bash
# Tìm tất cả commit do agent làm
git log --grep="copilot-swe-agent" --all

# Tìm theo session
git log --grep="Agent-Session: abc123" --all
```

---

## 9. Bước 8: Dashboard cho observability

### 9.1. Tạo simple dashboard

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

Chạy:
```bash
chmod +x scripts/agent-stats.sh
./scripts/agent-stats.sh
```

---

## 10. Validation Checklist

- [ ] Folder `.agent/` với subfolders đã tạo
- [ ] Agent profile yêu cầu artifact production
- [ ] Workflow `agent-artifacts.yml` đã tạo và chạy
- [ ] Test agent session: tạo đủ 4 loại artifact
- [ ] PR comment summary tự động generate
- [ ] Workflow artifact upload thành công (download được)
- [ ] Commits có attribution `Co-authored-by`
- [ ] Decision log có chi tiết "options considered + rationale"
- [ ] Plan committed before code changes (timestamps verify)
- [ ] Script dashboard chạy được

---

## 11. Troubleshooting

### Workflow fail vì "No plan file found"

- Agent có thể chưa tạo plan file. Reminder agent qua prompt.
- Check path đúng: `.agent/plans/*.yaml`
- File names có space hoặc special char không?

### Artifact upload fail "No files"

- `path: .agent/` phải tồn tại
- Add `if-no-files-found: warn` để không fail workflow:
```yaml
- uses: actions/upload-artifact@v4
  with:
    name: agent-artifacts
    path: .agent/
    if-no-files-found: warn
```

### YAML validation fail

- yamllint quá strict. Disable một số rules trong `.yamllint.yml`:
```yaml
extends: default
rules:
  line-length: disable
  document-start: disable
  trailing-spaces: enable
```

### Agent ignore artifact requirement

- Prompt cần emphatic: "Failure to produce all 4 artifacts will be treated as task failure."
- Hoặc add validation step ngay sau agent action, fail workflow nếu missing.

---

## 12. Câu hỏi suy ngẫm

1. 4 loại artifact (plan/decision/tool-call/output) — cái nào quan trọng nhất cho audit?
2. Retention: 90 days đủ chưa? Khi nào cần keep forever?
3. Attribution `Co-authored-by` giúp gì so với chỉ Author?
4. Nếu audit 6 tháng sau, "decision log" của agent đủ rõ chưa để hiểu?
5. Tradeoff: chi tiết log nhiều (tốn storage) vs ít (mất context)?

---

## 13. Tài nguyên

- [GitHub Actions artifacts](https://docs.github.com/en/actions/using-workflows/storing-workflow-data-as-artifacts)
- [Workflow artifacts retention](https://docs.github.com/en/actions/learn-github-actions/usage-limits-billing-and-administration)
- [GitHub Commit attribution](https://docs.github.com/en/pull-requests/committing-changes-to-your-project/creating-and-editing-commits/creating-a-commit-with-multiple-authors)

---

**Next:** Tuần 3, Lab 07 — Configure GitHub MCP server trong VS Code.
