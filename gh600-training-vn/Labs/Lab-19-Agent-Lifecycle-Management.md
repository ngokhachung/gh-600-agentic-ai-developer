# LAB 19 — AGENT LIFECYCLE: ADD / REPLACE / RETIRE

> **Mục tiêu lab:** Triển khai quy trình quản lý vòng đời agent — từ thêm mới (shadow → canary → full rollout), thay thế (A → A' với shadow comparison), đến retire an toàn (deprecated → archive). Đây là kỹ năng then chốt cho production multi-agent.

**Thời lượng:** 90 phút
**Tuần:** 6
**Skill:** Multi-Agent Orchestration — Agent lifecycle

---

## 1. Prerequisites

- [ ] Labs 17–18 đã xong
- [ ] Có ít nhất 3–4 agent profile đang dùng
- [ ] Hiểu Tuần 6 section 7 (lifecycle)

---

## 2. Bước 1: Semantic versioning cho agents

### 2.1. Quy ước version

Theo SemVer (MAJOR.MINOR.PATCH):

| Change loại | Bump | Ví dụ |
|---|---|---|
| Bug fix, doc fix, typo | PATCH | 1.2.0 → 1.2.1 |
| Add tool, expand scope, new feature | MINOR | 1.2.1 → 1.3.0 |
| Remove tool, narrow scope, breaking prompt | MAJOR | 1.3.0 → 2.0.0 |

### 2.2. Add version field

Tất cả agent profile phải có:

```yaml
---
name: feature-implementer
version: 1.0.0
description: ...
status: active   # active | deprecated | retired
---
```

### 2.3. Update existing agents

Mở `.github/agents/feature-implementer.agent.md`, sửa frontmatter:

```yaml
---
name: feature-implementer
version: 1.0.0
status: active
description: Implements features with structured planning...
tools:
  - codebase
  - editFiles
  - search
  - terminalLastCommand
  - runCommands
target: vscode
maintainer: '@<your-username>'
last_review: '2026-05-15'
---
```

Commit:
```bash
git checkout -b chore/add-agent-versions
# update all agents
git add .github/agents/
git commit -m "Add version metadata to all agents"
git push -u origin chore/add-agent-versions
```

---

## 3. Bước 2: Add new agent — Shadow mode

### 3.1. Mục tiêu

Thêm agent `code-style-enforcer` mới. Chạy **shadow mode** (silent, không tác động) để verify trước khi rollout.

### 3.2. Tạo agent shadow

File `.github/agents/code-style-enforcer.agent.md`:

```markdown
---
name: code-style-enforcer
version: 0.1.0-shadow
status: shadow                    # ⚠️ Shadow mode
description: |
  Enforces code style conventions. Currently in SHADOW MODE — analyzes but does not modify or post comments.
shadow_mode:
  enabled: true
  output_destination: .agent/shadow-output/code-style/
  expected_promotion_date: '2026-06-01'
tools:
  - codebase
  - search
target: vscode
maintainer: '@<your-username>'
last_review: '2026-05-15'
---

# Code Style Enforcer (SHADOW MODE)

⚠️ This agent is in SHADOW MODE. It analyzes code but does NOT modify files or post user-facing comments.

## Mode Rules

- **WRITE:** Only to `.agent/shadow-output/code-style/`
- **DO NOT:** Modify any source/test/doc file
- **DO NOT:** Post PR comments visible to users
- **DO NOT:** Block CI

## Process

For each task assigned:
1. Read code
2. Identify style violations:
   - Inconsistent naming (camelCase vs snake_case)
   - Missing JSDoc on public functions
   - Magic numbers
   - Function length > 50 lines
   - Cyclomatic complexity > 10
3. Write findings to `.agent/shadow-output/code-style/<timestamp>.md`
4. STOP — do not act on findings

## Promotion criteria (from shadow → canary)

After 2 weeks of shadow operation, evaluate:
- False positive rate < 5%
- True positive rate > 80%
- Maintainer review of 20 sample findings
- No agent crashes
```

### 3.3. Setup shadow output folder

```bash
mkdir -p .agent/shadow-output/code-style
```

File `.agent/shadow-output/README.md`:
```markdown
# Shadow Output

Agents in shadow mode write their findings here for evaluation, but the findings are NOT acted upon.

Reviewed weekly to evaluate promotion to canary or active status.
```

### 3.4. Commit và test

```bash
git add .github/agents/code-style-enforcer.agent.md .agent/shadow-output/
git commit -m "Add code-style-enforcer (shadow mode)"
git push
```

### 3.5. Run shadow agent

Trong VS Code, chọn agent `code-style-enforcer`. Prompt:

```
Analyze code style in src/user-service.js (shadow mode). Write findings.
```

Agent NÊN:
- Đọc file
- Tìm violations
- Viết `.agent/shadow-output/code-style/2026-05-15-user-service.md`
- KHÔNG modify file
- KHÔNG comment trên PR

### 3.6. Verify shadow output

```bash
ls .agent/shadow-output/code-style/
cat .agent/shadow-output/code-style/2026-05-15-user-service.md
```

---

## 4. Bước 3: Promote shadow → canary

### 4.1. Sau 2 tuần shadow, evaluate

Manual review 20 sample findings trong `.agent/shadow-output/code-style/`:
- True positive: ___ / 20
- False positive: ___ / 20
- Useful: ___ / 20

Nếu pass criteria → promote.

### 4.2. Bump version + change status

Sửa `code-style-enforcer.agent.md`:

```yaml
---
name: code-style-enforcer
version: 0.2.0-canary
status: canary                    # promoted from shadow
description: Enforces code style. Canary rollout — applies to 10% of PRs.
canary:
  rollout_percentage: 10
  selection_criteria: |
    PR with even-numbered PR ID gets agent review.
  expected_full_rollout: '2026-06-15'
tools:
  - codebase
  - search
target: vscode
maintainer: '@<your-username>'
last_review: '2026-05-29'
---
```

Update prompt section:

```markdown
## Mode Rules — Canary

- **WRITE:** Only `.agent/shadow-output/` (continue logging for trend)
- **COMMENT:** Yes, but ONLY on selected PRs (10%)
- **DO NOT:** Block CI yet
- **DO:** Post visible PR comments

## Selection logic

Apply to PR if PR_NUMBER % 10 == 0 (10% sample).
```

### 4.3. Commit

```bash
git checkout -b chore/promote-code-style-canary
git add .github/agents/code-style-enforcer.agent.md
git commit -m "Promote code-style-enforcer to canary (10% rollout)"
git push -u origin chore/promote-code-style-canary
```

PR + merge.

### 4.4. Monitor canary

Trong 2 tuần canary:
- Track comment-to-action rate (developers fix issues?)
- False positive complaints
- Agent crashes

---

## 5. Bước 4: Promote canary → active (full rollout)

### 5.1. Sau canary, evaluate

```
Canary metrics (2 weeks):
- Comments posted: 47
- Issues fixed by dev: 32 (68%)
- False positive complaints: 2 (4%)
- Agent crashes: 0
→ PASS promotion criteria
```

### 5.2. Bump to 1.0.0

```yaml
---
name: code-style-enforcer
version: 1.0.0
status: active                    # FULL ROLLOUT
description: Enforces code style on all PRs.
tools:
  - codebase
  - search
target: vscode
maintainer: '@<your-username>'
last_review: '2026-06-12'
---
```

Update prompt: remove canary selection, comment on **all** PRs.

### 5.3. Update CHANGELOG

File `.github/agents/CHANGELOG.md`:

```markdown
# Agent Changelog

## code-style-enforcer

### 1.0.0 — 2026-06-12
- Promoted to active. Full rollout.
- Comment-to-action rate: 68% during canary.

### 0.2.0-canary — 2026-05-29
- Promoted from shadow to canary (10% rollout).
- Now posts PR comments on sampled PRs.

### 0.1.0-shadow — 2026-05-15
- Initial creation. Shadow mode only.
```

Commit & merge.

---

## 6. Bước 5: Replace agent — A → A' với shadow comparison

### 6.1. Scenario

Có `feature-implementer 1.0.0`. Muốn thay bằng `feature-implementer 2.0.0` (improved prompt structure).

### 6.2. Tạo v2 in shadow

File `.github/agents/feature-implementer-v2.agent.md`:

```yaml
---
name: feature-implementer-v2
version: 2.0.0-shadow
status: shadow
description: |
  Successor to feature-implementer v1. In shadow mode for comparison.
shadow_comparison:
  compared_against: feature-implementer
  metric_tracked: |
    - plan_quality (1-5)
    - execution_speed_seconds
    - test_pass_rate
    - human_intervention_required
tools:
  - codebase
  - editFiles
  - search
  - terminalLastCommand
target: vscode
---

# Feature Implementer V2 (SHADOW)

[V2 prompt — improved structure with better edge case handling, etc.]

## Shadow mode rules

This agent runs IN PARALLEL with v1. For each task:
1. Both v1 and v2 receive same input
2. Both produce output independently
3. Only v1 output is used (v2 is silent)
4. v2 output written to `.agent/shadow-comparison/<task-id>-v2.md`

The shadow output is reviewed manually to decide whether v2 is better.
```

### 6.3. Compare matrix

File `.agent/shadow-comparison/comparison-matrix.md`:

```markdown
# v1 vs v2 Shadow Comparison

| Task | v1 plan quality | v2 plan quality | v1 duration | v2 duration | Winner |
|---|---|---|---|---|---|
| T201 | 3/5 | 4/5 | 8min | 6min | v2 |
| T202 | 4/5 | 4/5 | 5min | 6min | v1 (faster) |
| T203 | 4/5 | 5/5 | 7min | 8min | v2 (quality) |
| T204 | 3/5 | 5/5 | 6min | 7min | v2 |
| T205 | 4/5 | 4/5 | 5min | 5min | tie |

## Summary (5 tasks)

- v2 wins quality: 3/5
- v1 wins speed: 1/5
- Tie: 1/5

## Decision

Promote v2 to active. Retire v1 after 1 month deprecated.
```

### 6.4. Cutover

Khi quyết định promote v2:

**Step 1: Promote v2**

```yaml
# feature-implementer-v2.agent.md
---
name: feature-implementer
version: 2.0.0          # took over the name
status: active
description: Implements features with improved structured planning (v2)
---
```

**Step 2: Deprecate v1**

```yaml
# feature-implementer.agent.md (renamed to feature-implementer-v1.agent.md)
---
name: feature-implementer-v1
version: 1.0.0
status: deprecated
deprecated:
  since: '2026-07-01'
  retire_after: '2026-08-01'
  successor: feature-implementer (v2)
description: |
  ⚠️ DEPRECATED. Use feature-implementer instead.
  This agent will be retired on 2026-08-01.
---
```

**Step 3: Update users**

Issue comment trên repos using v1:
```markdown
## ⚠️ Agent Deprecation Notice

`feature-implementer-v1` is deprecated. Migrate to `feature-implementer` (v2.0.0).

**Timeline:**
- Now → 2026-08-01: v1 still works but warns
- After 2026-08-01: v1 will be retired
```

---

## 7. Bước 6: Retire agent — safe removal

### 7.1. Pre-retire checklist

Trước khi retire `feature-implementer-v1`:

```markdown
# Pre-retirement checklist for feature-implementer-v1

## Discovery
- [ ] Search codebase for explicit references to v1
  ```bash
  grep -r "feature-implementer-v1" --exclude-dir=node_modules
  ```
- [ ] Check workflow files referencing this agent
- [ ] Check documentation mentioning this agent
- [ ] Query usage analytics: any active sessions in last 30 days?

## Migration
- [ ] All workflows updated to v2
- [ ] All documentation updated
- [ ] Team notified (Slack, email)
- [ ] Migration guide published

## Audit
- [ ] Archive past sessions/artifacts of v1
- [ ] Preserve session logs (forever retention)
- [ ] Document v1 in archive
```

### 7.2. Mark as retired

Move v1 to archive:

```bash
mkdir -p .github/agents/archive/
git mv .github/agents/feature-implementer-v1.agent.md \
       .github/agents/archive/feature-implementer-v1-retired-2026-08-01.agent.md
```

Update frontmatter:

```yaml
---
name: feature-implementer-v1
version: 1.0.0
status: retired
retired:
  date: '2026-08-01'
  reason: 'Replaced by v2 with improved structure'
  successor: feature-implementer
  archive_location: '.github/agents/archive/'
deprecated: true        # tools that read this won't load it
---
```

### 7.3. Verify retired agent doesn't load

In VS Code, check Copilot Chat dropdown:
- `feature-implementer` (v2.0.0) ✅ available
- `feature-implementer-v1` ❌ not available (status: retired)

### 7.4. Preserve artifacts

```bash
# Move all past handoffs/results involving v1 to archive
mkdir -p .agent/archive/feature-implementer-v1/
# Manual move based on agent_name field in artifacts
```

### 7.5. Update CHANGELOG

```markdown
## feature-implementer

### 2.0.0 — 2026-07-01
- Promoted from v2-shadow to active.
- Replaces v1.

### 1.0.0 — RETIRED 2026-08-01
- Initial version. Retired in favor of v2.
- Sessions archived to `.agent/archive/feature-implementer-v1/`.
```

---

## 8. Bước 7: Lifecycle dashboard

### 8.1. Script generate report

File `scripts/agent-lifecycle-report.py`:

```python
#!/usr/bin/env python3
"""Report on all agents and their lifecycle stage."""

import re
from pathlib import Path
from collections import defaultdict

def parse_frontmatter(path):
    """Extract YAML frontmatter from agent .md file."""
    content = path.read_text()
    
    # Match between --- markers
    m = re.search(r"^---\n(.+?)\n---", content, re.DOTALL)
    if not m:
        return {}
    
    yaml_text = m.group(1)
    
    # Simple parse (no yaml lib needed for this)
    data = {}
    for line in yaml_text.split("\n"):
        m2 = re.match(r"^(\w+):\s*(.+)$", line)
        if m2:
            data[m2.group(1)] = m2.group(2).strip().strip("'\"")
    return data

def main():
    agents_dir = Path(".github/agents")
    
    by_status = defaultdict(list)
    
    for path in agents_dir.rglob("*.agent.md"):
        if "README" in path.name:
            continue
        
        meta = parse_frontmatter(path)
        status = meta.get("status", "unknown")
        name = meta.get("name", path.stem)
        version = meta.get("version", "unknown")
        
        by_status[status].append({
            "name": name,
            "version": version,
            "path": str(path.relative_to(".")),
            "maintainer": meta.get("maintainer", "?")
        })
    
    print("=" * 70)
    print("AGENT LIFECYCLE REPORT")
    print("=" * 70)
    
    for status in ["active", "canary", "shadow", "deprecated", "retired", "unknown"]:
        if status in by_status:
            print(f"\n📌 {status.upper()} ({len(by_status[status])} agents)")
            for a in sorted(by_status[status], key=lambda x: x["name"]):
                print(f"   • {a['name']:35} v{a['version']:15} [{a['maintainer']}]")
                print(f"     ↳ {a['path']}")
    
    print("\n" + "=" * 70)

if __name__ == "__main__":
    main()
```

### 8.2. Run

```bash
chmod +x scripts/agent-lifecycle-report.py
./scripts/agent-lifecycle-report.py
```

Output:
```
======================================================================
AGENT LIFECYCLE REPORT
======================================================================

📌 ACTIVE (4 agents)
   • code-style-enforcer                v1.0.0          [@your-username]
     ↳ .github/agents/code-style-enforcer.agent.md
   • docs-updater                       v1.0.0          [@your-username]
     ↳ .github/agents/docs-updater.agent.md
   • feature-implementer                v2.0.0          [@your-username]
     ↳ .github/agents/feature-implementer.agent.md
   • orchestrator                       v1.0.0          [@your-username]
     ↳ .github/agents/orchestrator.agent.md

📌 DEPRECATED (1 agents)
   • feature-implementer-v1             v1.0.0          [@your-username]
     ↳ .github/agents/feature-implementer-v1.agent.md

📌 RETIRED (0 agents)

======================================================================
```

---

## 9. Bước 8: CI workflow enforce lifecycle policies

### 9.1. Workflow

File `.github/workflows/agent-lifecycle-check.yml`:

```yaml
name: Agent Lifecycle Check

on:
  pull_request:
    paths:
      - '.github/agents/**'

permissions:
  contents: read
  pull-requests: write

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Validate agent frontmatter
        run: |
          set -e
          
          for agent in .github/agents/*.agent.md; do
            echo "Checking $agent..."
            
            # Required fields
            for field in name version status description maintainer; do
              if ! grep -q "^$field:" "$agent"; then
                echo "❌ $agent: missing field '$field'"
                exit 1
              fi
            done
            
            # Valid status
            STATUS=$(grep "^status:" "$agent" | cut -d':' -f2 | tr -d ' ')
            if [[ ! "$STATUS" =~ ^(active|canary|shadow|deprecated|retired)$ ]]; then
              echo "❌ $agent: invalid status '$STATUS'"
              exit 1
            fi
            
            # Retired agents should be in archive/
            if [ "$STATUS" = "retired" ] && [[ "$agent" != *"/archive/"* ]]; then
              echo "⚠️ $agent: status=retired but not in archive/"
            fi
            
            # Deprecated agents should have successor
            if [ "$STATUS" = "deprecated" ]; then
              if ! grep -q "successor:" "$agent"; then
                echo "❌ $agent: deprecated but no successor specified"
                exit 1
              fi
            fi
          done
          
          echo "✅ All agents pass lifecycle checks"
```

### 9.2. Test

Tạo PR sửa agent — quên field `version`. Workflow fail → comment helpful.

---

## 10. Validation Checklist

- [ ] Tất cả agents có version + status field
- [ ] Tạo shadow agent (`code-style-enforcer`) thành công
- [ ] Shadow output viết vào `.agent/shadow-output/` không action
- [ ] Promote shadow → canary với version bump
- [ ] Promote canary → active 
- [ ] Tạo v2 với shadow comparison
- [ ] Cutover v1 → v2 thực hiện
- [ ] Deprecate v1 với successor field
- [ ] Retire v1 vào `archive/`
- [ ] CHANGELOG.md update đầy đủ
- [ ] Lifecycle report script chạy được
- [ ] CI workflow lifecycle check active
- [ ] Hiểu khác biệt 5 status (active/canary/shadow/deprecated/retired)

---

## 11. Troubleshooting

### Agent vẫn load dù status=retired

- VS Code có thể cache. Reload window.
- Move file ra `archive/` để chắc chắn không load.

### Shadow mode bị "leak" (modify file)

- Prompt chưa strict đủ
- Remove tool `editFiles` khỏi `tools:` list
- Add explicit "MUST NOT modify any file in /src/, /test/, /docs/"

### Canary 10% rollout không trigger

- Selection logic phải implement đâu đó (workflow trigger, hoặc prompt-based)
- VS Code agent không có built-in sampling — phải workaround

### Promote v2 quá sớm

- Tăng comparison period
- Tăng số task evaluate
- Get team consensus

---

## 12. Câu hỏi suy ngẫm

1. Shadow → canary → full: tại sao 3 stage thay vì straight to full?
2. Replace A → A' với shadow comparison: nếu tie, chọn cái nào?
3. Retire agent: tại sao preserve session logs forever?
4. SemVer cho agent: MAJOR bump khi nào (so với software MAJOR)?
5. Lifecycle CI check: enforce ở PR level — đủ chưa hay cần periodic audit?

---

## 13. Tài nguyên

- [Semantic Versioning](https://semver.org/)
- [Feature flag rollout patterns](https://martinfowler.com/articles/feature-toggles.html)
- [Deprecation policy best practices](https://docs.github.com/en/get-started/learning-about-github/github-terminology)
- [Agent governance (Microsoft Learn)](https://learn.microsoft.com/en-us/training/modules/safeguard-agentic-systems-guardrails-security-rai/)

---

**Next:** Tuần 7, Lab 20 — Implement policy block + approval gate cho production deploy.
