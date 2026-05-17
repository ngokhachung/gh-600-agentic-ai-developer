---
title: "Lab 19 — Agent Lifecycle: Add / Replace / Retire"
type: lab
week: 6
lab_number: 19
skill_cluster: "Multi-Agent"
difficulty: "Hard"
effort_minutes: "90"
tags:
  - "#lab"
  - "#week-06"
  - "#lifecycle"
  - "#shadow"
  - "#canary"
  - "#semver"
  - "#deprecation"
prev: "[[Lab-18-Supervisor-Pattern-Handoff]]"
next: "[[Lab-20-Approval-Gate-Production-Deploy]]"
theory_ref: "[[Week-06-Multi-Agent-Orchestration]]"
---

# LAB 19 — AGENT LIFECYCLE: ADD / REPLACE / RETIRE

> **Lab objective:** Build the lifecycle management process for agents — from adding new (shadow → canary → full rollout), replacing (A → A' with shadow comparison), to safe retirement (deprecated → archive). A core skill for production multi-agent systems.

**Effort:** 90 minutes
**Week:** 6
**Skill:** Multi-Agent Orchestration — Agent lifecycle

---

## 1. Prerequisites

- [ ] Labs 17–18 completed
- [ ] At least 3–4 agent profiles in use
- [ ] Understand Week 6 section 7 (lifecycle)

---

## 2. Step 1: Semantic versioning for agents

### 2.1. Versioning convention

Following SemVer (MAJOR.MINOR.PATCH):

| Change type | Bump | Example |
|---|---|---|
| Bug fix, doc fix, typo | PATCH | 1.2.0 → 1.2.1 |
| Add tool, expand scope, new feature | MINOR | 1.2.1 → 1.3.0 |
| Remove tool, narrow scope, breaking prompt | MAJOR | 1.3.0 → 2.0.0 |

### 2.2. Add the version field

Every agent profile must contain:

```yaml
---
name: feature-implementer
version: 1.0.0
description: ...
status: active   # active | deprecated | retired
---
```

### 2.3. Update existing agents

Open `.github/agents/feature-implementer.agent.md` and edit the frontmatter:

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

## 3. Step 2: Add a new agent — Shadow mode

### 3.1. Goal

Add the new `code-style-enforcer` agent. Run in **shadow mode** (silent, no impact) to verify before rollout.

### 3.2. Create the shadow agent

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

## Promotion criteria (shadow → canary)

After 2 weeks of shadow operation, evaluate:
- False positive rate < 5%
- True positive rate > 80%
- Maintainer review of 20 sample findings
- No agent crashes
```

### 3.3. Set up the shadow output folder

```bash
mkdir -p .agent/shadow-output/code-style
```

File `.agent/shadow-output/README.md`:
```markdown
# Shadow Output

Agents in shadow mode write their findings here for evaluation, but the findings are NOT acted upon.

Reviewed weekly to evaluate promotion to canary or active status.
```

### 3.4. Commit and test

```bash
git add .github/agents/code-style-enforcer.agent.md .agent/shadow-output/
git commit -m "Add code-style-enforcer (shadow mode)"
git push
```

### 3.5. Run the shadow agent

In VS Code, select agent `code-style-enforcer`. Prompt:

```
Analyze code style in src/user-service.js (shadow mode). Write findings.
```

The agent SHOULD:
- Read the file
- Identify violations
- Write `.agent/shadow-output/code-style/2026-05-15-user-service.md`
- NOT modify any file
- NOT comment on the PR

### 3.6. Verify shadow output

```bash
ls .agent/shadow-output/code-style/
cat .agent/shadow-output/code-style/2026-05-15-user-service.md
```

---

## 4. Step 3: Promote shadow → canary

### 4.1. After 2 weeks of shadow, evaluate

Manually review 20 sample findings in `.agent/shadow-output/code-style/`:
- True positive: ___ / 20
- False positive: ___ / 20
- Useful: ___ / 20

If the criteria pass → promote.

### 4.2. Bump version + change status

Edit `code-style-enforcer.agent.md`:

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

Update the prompt section:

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

### 4.4. Monitor the canary

Over 2 weeks of canary:
- Track comment-to-action rate (do developers fix issues?)
- False positive complaints
- Agent crashes

---

## 5. Step 4: Promote canary → active (full rollout)

### 5.1. After canary, evaluate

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

Update prompt: remove canary selection; comment on **all** PRs.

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

## 6. Step 5: Replace agent — A → A' with shadow comparison

### 6.1. Scenario

You have `feature-implementer 1.0.0`. You want to replace it with `feature-implementer 2.0.0` (improved prompt structure).

### 6.2. Create v2 in shadow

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
1. Both v1 and v2 receive the same input
2. Both produce output independently
3. Only v1 output is used (v2 is silent)
4. v2 output written to `.agent/shadow-comparison/<task-id>-v2.md`

The shadow output is reviewed manually to decide whether v2 is better.
```

### 6.3. Comparison matrix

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

When you decide to promote v2:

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

**Step 3: Notify users**

Issue comment on repos using v1:
```markdown
## ⚠️ Agent Deprecation Notice

`feature-implementer-v1` is deprecated. Migrate to `feature-implementer` (v2.0.0).

**Timeline:**
- Now → 2026-08-01: v1 still works but warns
- After 2026-08-01: v1 will be retired
```

---

## 7. Step 6: Retire agent — safe removal

### 7.1. Pre-retire checklist

Before retiring `feature-implementer-v1`:

```markdown
# Pre-retirement checklist for feature-implementer-v1

## Discovery
- [ ] Search codebase for explicit references to v1
  ```bash
  grep -r "feature-implementer-v1" --exclude-dir=node_modules
  ```
- [ ] Check workflow files referencing this agent
- [ ] Check documentation mentioning this agent
- [ ] Query usage analytics: any active sessions in the last 30 days?

## Migration
- [ ] All workflows updated to v2
- [ ] All documentation updated
- [ ] Team notified (Slack, email)
- [ ] Migration guide published

## Audit
- [ ] Archive past sessions/artifacts of v1
- [ ] Preserve session logs (forever retention)
- [ ] Document v1 in the archive
```

### 7.2. Mark as retired

Move v1 to the archive:

```bash
mkdir -p .github/agents/archive/
git mv .github/agents/feature-implementer-v1.agent.md \
       .github/agents/archive/feature-implementer-v1-retired-2026-08-01.agent.md
```

Update the frontmatter:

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

### 7.3. Verify the retired agent does not load

In VS Code, check the Copilot Chat dropdown:
- `feature-implementer` (v2.0.0) ✅ available
- `feature-implementer-v1` ❌ not available (status: retired)

### 7.4. Preserve artifacts

```bash
# Move all past handoffs/results involving v1 to the archive
mkdir -p .agent/archive/feature-implementer-v1/
# Manual move based on the agent_name field in artifacts
```

### 7.5. Update the CHANGELOG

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

## 8. Step 7: Lifecycle dashboard

### 8.1. Script to generate the report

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

## 9. Step 8: CI workflow enforces lifecycle policies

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
            
            # Deprecated agents should have a successor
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

Open a PR modifying an agent — and forget the `version` field. The workflow fails → posts a helpful comment.

---

## 10. Validation Checklist

- [ ] All agents include version + status fields
- [ ] Shadow agent (`code-style-enforcer`) created successfully
- [ ] Shadow output written to `.agent/shadow-output/` with no action
- [ ] Promoted shadow → canary with version bump
- [ ] Promoted canary → active 
- [ ] Created v2 with shadow comparison
- [ ] Cutover v1 → v2 executed
- [ ] Deprecated v1 with successor field
- [ ] Retired v1 to `archive/`
- [ ] CHANGELOG.md fully updated
- [ ] Lifecycle report script runs
- [ ] CI workflow lifecycle check is active
- [ ] Understand the 5 statuses (active/canary/shadow/deprecated/retired)

---

## 11. Troubleshooting

### Agent still loads even though status=retired

- VS Code may cache. Reload the window.
- Move the file to `archive/` to ensure it does not load.

### Shadow mode "leaks" (modifies files)

- The prompt is not strict enough
- Remove `editFiles` from the `tools:` list
- Add explicit "MUST NOT modify any file in /src/, /test/, /docs/"

### Canary 10% rollout does not trigger

- Selection logic must be implemented somewhere (workflow trigger or prompt-based)
- VS Code agent has no built-in sampling — workaround required

### Promote v2 too early

- Increase the comparison period
- Increase the number of tasks evaluated
- Obtain team consensus

---

## 12. Reflection questions

1. Shadow → canary → full: why 3 stages instead of straight to full?
2. Replace A → A' with shadow comparison: if it ties, which do you choose?
3. Retire agent: why preserve session logs forever?
4. SemVer for agents: when does MAJOR bump (vs software MAJOR)?
5. Lifecycle CI check: PR-level enforcement — is it enough or do you also need periodic audit?

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** Name the 5 agent lifecycle statuses.
**A:** shadow → canary → active → deprecated → retired.

#flashcard
**Q:** What does a SemVer MAJOR bump signify for an agent?
**A:** A breaking change: tool removed, scope narrowed, or prompt restructured in an incompatible way.

#flashcard
**Q:** What must a deprecated agent always include in its frontmatter?
**A:** A `successor:` field naming the replacement agent.


## 13. Resources

- [Semantic Versioning](https://semver.org/)
- [Feature flag rollout patterns](https://martinfowler.com/articles/feature-toggles.html)
- [Deprecation policy best practices](https://docs.github.com/en/get-started/learning-about-github/github-terminology)
- [Agent governance (Microsoft Learn)](https://learn.microsoft.com/en-us/training/modules/safeguard-agentic-systems-guardrails-security-rai/)

---

**Next:** Week 7, Lab 20 — Implement a policy block + approval gate for production deploy.

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-18-Supervisor-Pattern-Handoff|← Lab 18 Supervisor Pattern Handoff]] |
| → Next lab | [[Lab-20-Approval-Gate-Production-Deploy|Lab 20 Approval Gate Production Deploy →]] |
| 📖 Theory | [[Week-06-Multi-Agent-Orchestration]] |
| 🏠 Index | [[_INDEX]] |
