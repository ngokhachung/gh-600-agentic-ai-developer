---
title: "Lab 14 — Custom Agent with Memory Expiration Rules"
type: lab
week: 5
lab_number: 14
skill_cluster: "Memory & Evaluation"
difficulty: "Hard"
effort_minutes: "75-90"
tags:
  - "#lab"
  - "#week-05"
  - "#memory"
  - "#expiration"
  - "#pruning"
  - "#drift-detection"
prev: "[[Lab-13-Traceability-Artifact-Retention]]"
next: "[[Lab-15-Evaluation-Harness]]"
theory_ref: "[[Week-05-Memory-State-Evaluation]]"
---

# LAB 14 — CUSTOM AGENT WITH MEMORY EXPIRATION RULES

> **Lab objective:** Design and implement an agent with complete memory management — short-term, long-term, and external memory with expiration & pruning rules to prevent context bloat and drift.

**Effort:** 75–90 minutes
**Week:** 5
**Skill:** Memory & State — Memory scoping, expiration, pruning

---

## 1. Prerequisites

- [ ] Labs 01–13 completed
- [ ] Understand memory theory (part A of Week 5)

---

## 2. Step 1: Design the memory schema

### 2.1. 3-tier memory

```yaml
memory:
  short_term:
    scope: per_session
    retention: end_of_session
    storage: in_context_window
    examples: [current_task_state, last_5_tool_calls]
  
  task_context:
    scope: per_task
    retention: 7_days_after_completion
    storage: .agent/memory/task-<id>.json
    examples: [decisions_log, files_touched, related_prs]
  
  long_term:
    scope: per_repo
    retention: 90_days_idle
    storage: .agent/memory/repo-knowledge.json
    pruning: lru
    examples: [conventions, deprecated_apis, team_preferences]
  
  external:
    scope: cross_repo
    retention: forever (with archive)
    storage: external_kv_store (or MCP resource)
    examples: [org_wide_patterns, security_findings_history]
```

---

## 3. Step 2: Build a memory-aware agent

### 3.1. Create `.github/agents/memory-aware-helper.agent.md`

```markdown
---
name: memory-aware-helper
description: Agent with memory management — uses scoped memory, respects expiration, prunes stale info
tools:
  - codebase
  - editFiles
  - search
  - terminalLastCommand
target: vscode
---

# Memory-Aware Helper

You are an agent that explicitly manages memory across sessions.

## Memory Tiers

### Tier 1: Short-term (THIS SESSION)
- Hold tightly: current task, last 5 actions, immediate context
- Auto-expire when session ends

### Tier 2: Task Memory
- Read from: `.agent/memory/tasks/<task-id>.json` (if exists)
- Write to: same path
- Retention: 7 days after task closed
- Content: decisions, alternatives considered, files touched

### Tier 3: Repo Knowledge
- Read from: `.agent/memory/repo-knowledge.json`
- Write to: same file (append, with timestamp)
- Retention: 90 days idle (auto-prune)
- Content: conventions, deprecated APIs, repo-specific patterns

## Memory Operations Protocol

At START of every session:
1. Read `.agent/memory/repo-knowledge.json` if exists
2. If task-id provided, read `.agent/memory/tasks/<task-id>.json`
3. State to user what you remember: "I recall: ..."

At END of every session:
1. Update task memory with new decisions
2. If significant pattern discovered, add to repo-knowledge.json
3. Log memory operations: "Memory updated: ..."

Periodic (every 10th call):
- Check repo-knowledge.json for entries older than 90 days idle
- Suggest pruning to user

## Memory Schema

### Task memory (.agent/memory/tasks/<id>.json)
```json
{
  "task_id": "...",
  "created": "ISO8601",
  "last_updated": "ISO8601",
  "decisions": [
    {"step": 1, "decision": "...", "rationale": "..."}
  ],
  "files_touched": ["path1", "path2"],
  "related_prs": [42, 51]
}
```

### Repo knowledge (.agent/memory/repo-knowledge.json)
```json
{
  "version": "1.0",
  "entries": [
    {
      "id": "unique-id",
      "category": "convention | deprecated | team-pref",
      "key": "topic name",
      "value": "what to remember",
      "first_added": "ISO8601",
      "last_used": "ISO8601",
      "use_count": 5
    }
  ]
}
```

## Constraints

- NEVER store secrets in memory files
- NEVER store user PII in memory files
- Memory files MUST be committable (no binary, no large blobs)
- If memory file > 100KB, request pruning
- If memory entry > 6 months idle, mark for removal

## Drift Detection

Every 10 tool calls, check:
1. Is the current goal still aligned with original task?
2. Have I deviated based on intermediate decisions?
3. Should I re-validate plan with user?

If drift detected: STOP and ask "I've been working for a while. Original goal was X. Current direction is Y. Should I continue or re-plan?"
```

### 3.2. Commit

```bash
git add .github/agents/memory-aware-helper.agent.md
git commit -m "Add memory-aware agent"
git push
```

---

## 4. Step 3: Memory bootstrap

### 4.1. Set up the folder

```bash
cd ~/gh600-lab-test
mkdir -p .agent/memory/tasks
```

### 4.2. Create the initial `.agent/memory/repo-knowledge.json`

```json
{
  "version": "1.0",
  "metadata": {
    "created": "2026-05-15T00:00:00Z",
    "description": "Repo-specific knowledge for memory-aware agents"
  },
  "entries": [
    {
      "id": "convention-001",
      "category": "convention",
      "key": "test_framework",
      "value": "Jest is used for unit testing. Test files end with .test.js",
      "first_added": "2026-05-15T00:00:00Z",
      "last_used": "2026-05-15T00:00:00Z",
      "use_count": 0
    },
    {
      "id": "convention-002",
      "category": "convention",
      "key": "file_organization",
      "value": "Source code in /src/, tests in /test/, docs in /docs/",
      "first_added": "2026-05-15T00:00:00Z",
      "last_used": "2026-05-15T00:00:00Z",
      "use_count": 0
    },
    {
      "id": "deprecated-001",
      "category": "deprecated",
      "key": "calculator_v1",
      "value": "Direct math operations without validation are deprecated. Use validated functions in src/calculator.js",
      "first_added": "2026-05-15T00:00:00Z",
      "last_used": "2026-05-15T00:00:00Z",
      "use_count": 0
    },
    {
      "id": "team-pref-001",
      "category": "team-pref",
      "key": "error_handling",
      "value": "Prefer throwing TypeError for invalid inputs. Include descriptive messages.",
      "first_added": "2026-05-15T00:00:00Z",
      "last_used": "2026-05-15T00:00:00Z",
      "use_count": 0
    }
  ]
}
```

### 4.3. Create `.agent/memory/README.md`

```markdown
# Agent Memory

This directory stores agent memory across sessions.

## Structure

- `repo-knowledge.json` — Long-term repo knowledge (90-day idle retention)
- `tasks/<task-id>.json` — Per-task memory (7-day retention after task closed)

## Manual operations

Prune stale entries:
```bash
python3 scripts/memory-prune.py
```

Inspect memory:
```bash
cat .agent/memory/repo-knowledge.json | jq '.entries | length'
```
```

### 4.4. Commit

```bash
git add .agent/memory/
git commit -m "Bootstrap agent memory store"
git push
```

---

## 5. Step 4: Test memory with the agent

### 5.1. Session 1: Read memory

In VS Code, select agent `memory-aware-helper`. Prompt:

```
Please start a new session for task TASK-100. Read existing memory and tell me what you know.
```

The agent SHOULD:
1. Read `.agent/memory/repo-knowledge.json` — quote some entries
2. Try to read `.agent/memory/tasks/TASK-100.json` → not yet existing, OK
3. State: "I recall the following repo knowledge: ... For TASK-100, no prior context."

### 5.2. Session 1 (cont): Apply memory

```
Now implement a divide function in src/calculator.js per repo conventions.
```

The agent SHOULD:
- Apply `team-pref-001`: throw TypeError for invalid inputs
- Apply `convention-001`: write a Jest test
- Apply `convention-002`: place the test in /test/

After completion, the agent should UPDATE memory:
- Add task memory for TASK-100
- Increment `use_count` for entries used

### 5.3. Verify memory was updated

```bash
cat .agent/memory/repo-knowledge.json | jq '.entries[] | select(.key=="error_handling")'
```

`use_count` should be > 0; `last_used` should be recent.

```bash
cat .agent/memory/tasks/TASK-100.json
```

The file should exist and contain a decisions log.

### 5.4. Session 2: Reuse memory

Close and reopen Copilot Chat. Prompt:

```
Continue task TASK-100. What were the decisions you made before?
```

The agent SHOULD:
- Read `.agent/memory/tasks/TASK-100.json`
- Recall previous decisions
- Continue logically

→ Memory persistence is working.

---

## 6. Step 5: Pruning script

### 6.1. Create `scripts/memory-prune.py`

```python
#!/usr/bin/env python3
"""Prune stale memory entries based on retention policy."""

import json
import os
import shutil
import sys
from datetime import datetime, timedelta
from pathlib import Path

def parse_iso(s):
    return datetime.fromisoformat(s.replace('Z', '+00:00'))

def prune_repo_knowledge(path, idle_days=90, low_use_threshold=2):
    """Prune entries idle > N days OR low use count."""
    if not Path(path).exists():
        return
    
    with open(path) as f:
        data = json.load(f)
    
    cutoff = datetime.utcnow() - timedelta(days=idle_days)
    cutoff_iso = cutoff.isoformat() + 'Z'
    
    original = len(data['entries'])
    
    kept = []
    pruned = []
    
    for entry in data['entries']:
        last_used = parse_iso(entry['last_used'])
        if last_used < cutoff.replace(tzinfo=last_used.tzinfo):
            if entry['use_count'] < low_use_threshold:
                pruned.append(entry)
                continue
        kept.append(entry)
    
    data['entries'] = kept
    
    with open(path, 'w') as f:
        json.dump(data, f, indent=2)
    
    print(f"Repo knowledge pruning:")
    print(f"  Before: {original} entries")
    print(f"  After:  {len(kept)} entries")
    print(f"  Pruned: {len(pruned)} entries")
    
    if pruned:
        print(f"\nPruned entries (idle > {idle_days} days, use_count < {low_use_threshold}):")
        for e in pruned:
            print(f"  - {e['id']}: {e['key']} (last used: {e['last_used']})")

def prune_task_memory(tasks_dir, retention_days=7):
    """Delete task files older than retention_days."""
    if not Path(tasks_dir).exists():
        return
    
    cutoff = datetime.utcnow() - timedelta(days=retention_days)
    
    deleted = 0
    for task_file in Path(tasks_dir).glob("*.json"):
        try:
            with open(task_file) as f:
                data = json.load(f)
            
            last_updated = parse_iso(data.get('last_updated', data.get('created', '1970-01-01T00:00:00Z')))
            if last_updated < cutoff.replace(tzinfo=last_updated.tzinfo):
                print(f"  Deleting stale: {task_file.name}")
                task_file.unlink()
                deleted += 1
        except Exception as e:
            print(f"  Error processing {task_file}: {e}")
    
    print(f"\nTask memory pruning:")
    print(f"  Deleted: {deleted} files older than {retention_days} days")

if __name__ == "__main__":
    print("=" * 60)
    print("MEMORY PRUNING")
    print(f"Time: {datetime.utcnow().isoformat()}Z")
    print("=" * 60)
    
    base = Path(".agent/memory")
    
    print("\n--- Repo Knowledge ---")
    prune_repo_knowledge(base / "repo-knowledge.json")
    
    print("\n--- Task Memory ---")
    prune_task_memory(base / "tasks")
    
    print("\n✅ Pruning complete")
```

### 6.2. Test pruning

```bash
chmod +x scripts/memory-prune.py
./scripts/memory-prune.py
```

Output:
```
============================================================
MEMORY PRUNING
Time: 2026-05-15T...
============================================================

--- Repo Knowledge ---
Repo knowledge pruning:
  Before: 4 entries
  After:  4 entries
  Pruned: 0 entries

--- Task Memory ---
Task memory pruning:
  Deleted: 0 files older than 7 days

✅ Pruning complete
```

### 6.3. Test with an old file

Forge an old file:
```bash
# Create a task file with old last_updated
cat > .agent/memory/tasks/OLD-TASK.json <<EOF
{
  "task_id": "OLD-TASK",
  "created": "2025-01-01T00:00:00Z",
  "last_updated": "2025-01-01T00:00:00Z",
  "decisions": []
}
EOF

./scripts/memory-prune.py
```

→ This file should be deleted.

---

## 7. Step 6: Scheduled pruning

### 7.1. Workflow

File `.github/workflows/memory-prune.yml`:

```yaml
name: Memory Prune

on:
  schedule:
    - cron: '0 2 * * *'  # daily 2am UTC
  workflow_dispatch:

permissions:
  contents: write

jobs:
  prune:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - uses: actions/setup-python@v5
        with:
          python-version: '3.x'
      
      - name: Run prune
        run: |
          python3 scripts/memory-prune.py > prune-log.txt
          cat prune-log.txt
      
      - name: Commit changes
        run: |
          git config user.email "memory-bot@example.com"
          git config user.name "Memory Prune Bot"
          
          if git diff --quiet .agent/memory; then
            echo "No memory changes"
            exit 0
          fi
          
          git add .agent/memory/
          git commit -m "chore: scheduled memory prune $(date -u --iso-8601)"
          git push
```

### 7.2. Verify

Open the Actions tab and run the workflow manually for the first time to verify.

---

## 8. Step 7: Drift detection

### 8.1. In the agent prompt, drift check

The agent profile already contains the rule "Every 10 tool calls, check drift". Test it via:

### 8.2. Test scenario

Assign a long task:
```
Implement a feature: add user authentication module.
Steps include: 
1. Create user model
2. Add password hashing
3. Build login endpoint
4. Build register endpoint
5. Add session management
6. Add password reset
7. Email verification
8. OAuth integration
9. Multi-factor auth
10. Audit logging
```

→ This is 10+ steps. The agent will:
- After ~10 steps, pause
- Output: "I've been working for a while. Original goal was user auth module (10 steps). I'm at step 6. Should I continue or re-plan?"

Respond: "continue" or "replan with priorities".

---

## 9. Step 8: Cross-environment memory

### 9.1. Share memory between VS Code and Cloud Agent

`.agent/memory/` is committed to the repo → both the VS Code Agent and Cloud Agent can read it.

### 9.2. Lock for concurrent writes

If 2 agents write concurrently:

```python
# Pseudo: optimistic concurrency
import json
import time
import random

def update_with_lock(path, update_fn, max_retries=5):
    for attempt in range(max_retries):
        # Read current
        with open(path) as f:
            data = json.load(f)
            version = data.get('version_num', 0)
        
        # Apply update
        new_data = update_fn(data)
        new_data['version_num'] = version + 1
        
        # Re-read to check no one changed
        with open(path) as f:
            current = json.load(f)
            current_version = current.get('version_num', 0)
        
        if current_version != version:
            # Conflict, retry
            time.sleep(random.random() * 0.5 * (2 ** attempt))
            continue
        
        # Write
        with open(path, 'w') as f:
            json.dump(new_data, f, indent=2)
        return True
    
    raise Exception("Max retries exceeded")
```

→ This is pseudo-code. In production, use git-based locking or an external KV store.

---

## 10. Validation Checklist

- [ ] Agent profile `memory-aware-helper.agent.md` created
- [ ] Folder `.agent/memory/` with subfolders
- [ ] Bootstrap `repo-knowledge.json` with 4 entries
- [ ] Test session 1: agent reads memory, applies conventions
- [ ] Test session 2: agent recalls task memory from the previous session
- [ ] `use_count` increases after an entry is used
- [ ] Script `memory-prune.py` runs successfully
- [ ] Test with an old file → correctly pruned
- [ ] Workflow `memory-prune.yml` runs on schedule
- [ ] Drift detection triggers after a long task

---

## 11. Troubleshooting

### Agent does not read the memory file

- Path correct: `.agent/memory/...`
- JSON syntax valid?
- Does the agent have the `codebase` or `search` tool to read?
- Remind the agent via prompt: "First, read the memory file at..."

### Memory file too large

- > 100KB → trigger pruning
- Lower retention threshold
- Split the file (per category)

### Pruning incorrectly deletes important entries

- Raise `low_use_threshold`
- Add a manual `"protected": true` flag that prevents pruning

### Cross-environment sync conflict

- Multiple agents write concurrently
- Solution: git locking, OR external KV store, OR queue-based writes

---

## 12. Reflection questions

1. 3-tier memory (short/long/external) — when do you use each?
2. Retention 90 days idle vs 7 days vs forever — what drives the decision?
3. How does `use_count` help pruning? Does it still miss "important but rare" entries?
4. Drift detection: what cadence is optimal? Too often = interrupts; too rare = late.
5. Concurrent writes from 2 agents → best solution?

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** Name the 3 memory tiers in agentic AI.
**A:** Short-term (in-context, per session), Task memory (per task, 7-day retention), Long-term / Repo knowledge (90-day idle retention).

#flashcard
**Q:** What triggers drift detection in a long-running agent session?
**A:** After ~10 tool calls, the agent checks: is the current direction still aligned with the original goal? If not, it pauses and asks.


## 13. Resources

- [Memory concepts in agentic AI (Microsoft Learn)](https://learn.microsoft.com/en-us/training/modules/manage-memory-state-execution-agentic-ai/)
- [Copilot memory documentation](https://docs.github.com/en/copilot/concepts/agents/copilot-memory)
- [Agent state management patterns](https://github.com/orgs/community/discussions)

---

**Next:** [[Lab-15-Evaluation-Harness]]

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-13-Traceability-Artifact-Retention|← Lab 13 Traceability Artifact Retention]] |
| → Next lab | [[Lab-15-Evaluation-Harness|Lab 15 Evaluation Harness →]] |
| 📖 Theory | [[Week-05-Memory-State-Evaluation]] |
| 🏠 Index | [[_INDEX]] |
