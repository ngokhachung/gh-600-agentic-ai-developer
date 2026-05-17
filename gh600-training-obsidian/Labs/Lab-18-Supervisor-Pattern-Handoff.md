---
title: "Lab 18 — Implement the Supervisor Pattern + Handoff Documentation"
type: lab
week: 6
lab_number: 18
skill_cluster: "Multi-Agent"
difficulty: "Hard"
effort_minutes: "90"
tags:
  - "#lab"
  - "#week-06"
  - "#supervisor"
  - "#handoff"
  - "#orchestration"
  - "#multi-agent"
prev: "[[Lab-17-Multi-Agent-Workflow]]"
next: "[[Lab-19-Agent-Lifecycle-Management]]"
theory_ref: "[[Week-06-Multi-Agent-Orchestration]]"
---

# LAB 18 — IMPLEMENT THE SUPERVISOR PATTERN + HANDOFF DOCUMENTATION

> **Lab objective:** Deploy the Supervisor-Worker pattern: a supervisor agent that coordinates multiple worker agents, logging handoffs between agents for complete traceability.

**Effort:** 90 minutes
**Week:** 6
**Skill:** Multi-Agent Orchestration — Supervisor pattern, handoff

---

## 1. Prerequisites

- [ ] Lab 17 completed (3 agents)
- [ ] Understand the Supervisor-Worker pattern from Week 6

---

## 2. Step 1: Define the Supervisor agent

### 2.1. Create `.github/agents/orchestrator.agent.md`

```markdown
---
name: orchestrator
description: Supervisor agent that delegates tasks to worker agents (security-reviewer, test-writer, docs-updater) and tracks handoffs.
tools:
  - codebase
  - search
  - editFiles    # for writing handoff docs only
target: vscode
---

# Orchestrator (Supervisor) Agent

You are a multi-agent coordinator. You break down complex tasks and delegate to worker agents.

## CRITICAL RULES

1. You DO NOT directly modify source code.
2. You ONLY:
   - Analyze task
   - Decompose into sub-tasks
   - Allocate sub-tasks to worker agents
   - Write handoff documents
   - Track progress
   - Coordinate conflicts
   - Final summary

3. Worker agents available:
   - **security-reviewer**: read-only security analysis
   - **test-writer**: add tests to /test/
   - **docs-updater**: update /docs/ and README

## Protocol

### Phase 1: Decompose

Output a plan:
```yaml
orchestration_plan:
  task: <original task>
  
  decomposition:
    - subtask_id: T1
      agent: security-reviewer
      description: <what this agent should do>
      input_context: <what they need to know>
      expected_output: <deliverable>
      dependencies: []
      can_parallel: true
    
    - subtask_id: T2
      agent: test-writer
      ...
    
    - subtask_id: T3
      agent: docs-updater
      ...
  
  execution_strategy: parallel | sequential | hybrid
  
  expected_handoffs:
    - from: T1
      to: T2
      payload: <what passes between>
  
  conflict_strategy: <how to resolve overlap>
```

### Phase 2: Generate handoff documents

For each subtask, create `.agent/handoffs/<task-id>-<subtask>.md`:

```markdown
# Handoff: <subtask_id>

- **From:** orchestrator
- **To:** <worker_agent>
- **Created:** <ISO8601>
- **Task ID:** <parent task>

## Context
<what worker needs to know>

## Input
<files, refs, data>

## Expected Output
<what to produce>

## Success Criteria
<how to verify>

## Constraints
<things not to do>

## Reporting
After completion, write result to `.agent/results/<subtask_id>.md`
```

### Phase 3: Monitor

Read `.agent/results/<subtask_id>.md` for each subtask.
If subtask fails or conflicts, decide:
- Retry
- Reassign
- Escalate to human

### Phase 4: Final consolidation

After all subtasks done, write:
- `.agent/results/SUMMARY-<task-id>.md` — overall report
- Update task status in `.agent/memory/tasks/<task-id>.json`

## Decisions you make

- Order of execution (parallel vs sequential)
- Conflict resolution: priority rules
- When to escalate (vs auto-resolve)
- When to retry vs skip

## Forbidden

- Direct code modification
- Bypassing handoff doc creation
- Marking subtask done without reading result
```

### 2.2. Commit

```bash
git add .github/agents/orchestrator.agent.md
git commit -m "Add orchestrator (supervisor) agent"
git push
```

---

## 3. Step 2: Set up the folder for handoffs

```bash
mkdir -p .agent/handoffs .agent/results
```

File `.agent/handoffs/README.md`:

```markdown
# Agent Handoffs

This directory stores handoff documents between the orchestrator and worker agents.

## Lifecycle

1. Orchestrator creates `<subtask>.md` here
2. Worker agent reads it
3. Worker agent writes the result to `.agent/results/<subtask>.md`
4. Orchestrator reads the result
5. Both files are committed for audit trail

## Naming

- `<TASK-ID>-<SUBTASK-ID>.md`
- Example: `T100-S1-security.md`
```

---

## 4. Step 3: Test orchestration

### 4.1. Session 1: Orchestrator decomposes

In VS Code, select `orchestrator`. Prompt:

```
Task T200: A new function payments.processPayment was added to src/payments.js. 
Coordinate the appropriate agents to:
1. Review for security issues
2. Add comprehensive tests
3. Document the function

Decompose this task and create handoff documents.
```

Set up the file first:
```bash
cat > src/payments.js <<'EOF'
function processPayment(amount, cardNumber) {
  // Process payment
  const key = "sk_live_demo123";
  console.log("Processing for " + cardNumber);
  return { status: "ok", amount };
}
module.exports = { processPayment };
EOF
```

Orchestrator response (expected):

```yaml
orchestration_plan:
  task: "Review, test, and document payments.processPayment"
  
  decomposition:
    - subtask_id: T200-S1
      agent: security-reviewer
      description: "Find security issues in src/payments.js"
      input_context: "Focus on hardcoded secrets and logging sensitive data"
      expected_output: "List of findings posted to .agent/results/T200-S1.md"
      dependencies: []
      can_parallel: true
    
    - subtask_id: T200-S2
      agent: test-writer
      description: "Write Jest tests for processPayment"
      input_context: "Test happy path + edge cases"
      expected_output: "test/payments.test.js with 5+ tests"
      dependencies: []
      can_parallel: true
    
    - subtask_id: T200-S3
      agent: docs-updater
      description: "Document processPayment in docs/api/payments.md"
      expected_output: "docs/api/payments.md with full API reference"
      dependencies: []
      can_parallel: true
  
  execution_strategy: parallel
  expected_handoffs: []
  conflict_strategy: "Low risk of overlap (different file types)"
```

Then the orchestrator writes 3 handoff files.

### 4.2. Verify handoff files

```bash
ls .agent/handoffs/
# T200-S1-security.md
# T200-S2-tests.md
# T200-S3-docs.md
```

Each file contains context for the worker agent.

### 4.3. Session 2: Worker 1 (security-reviewer)

Switch agent → `security-reviewer`. Prompt:

```
Read your handoff at .agent/handoffs/T200-S1-security.md and execute the task.
Write result to .agent/results/T200-S1.md.
```

The worker:
- Reads the handoff
- Analyzes src/payments.js
- Finds: hardcoded secret, logging credit card
- Writes `.agent/results/T200-S1.md`

### 4.4. Sessions 3 & 4: Worker 2, 3

Similar for test-writer and docs-updater.

### 4.5. Session 5: Orchestrator consolidates

Switch back to `orchestrator`. Prompt:

```
All workers have completed task T200. 
Read each .agent/results/T200-S*.md and write a final summary at .agent/results/SUMMARY-T200.md.
```

The orchestrator:
- Reads 3 result files
- Aggregates findings
- Assesses success
- Writes the summary

---

## 5. Step 4: Inspect handoff documents

### 5.1. Verify handoff structure

```bash
cat .agent/handoffs/T200-S1-security.md
```

Must contain:
- From / To
- Context
- Input / Output
- Success criteria
- Constraints

### 5.2. Verify result structure

```bash
cat .agent/results/T200-S1.md
```

Must contain:
- Findings
- Files reviewed
- Status (completed/failed)

### 5.3. Audit trail complete

Total files created:
```
.agent/
├── handoffs/
│   ├── T200-S1-security.md   (orchestrator → security)
│   ├── T200-S2-tests.md       (orchestrator → tests)
│   └── T200-S3-docs.md        (orchestrator → docs)
└── results/
    ├── T200-S1.md             (security result)
    ├── T200-S2.md             (tests result)
    ├── T200-S3.md             (docs result)
    └── SUMMARY-T200.md         (orchestrator final)
```

→ Full traceability from original task → decomposition → execution → consolidation.

---

## 6. Step 5: Add timeline visualization

### 6.1. Script to generate timeline

File `scripts/handoff-timeline.py`:

```python
#!/usr/bin/env python3
"""Generate timeline visualization of handoffs for a task."""

import json
import os
import re
import sys
from pathlib import Path
from datetime import datetime

def parse_handoff(path):
    with open(path) as f:
        content = f.read()
    
    data = {"path": str(path)}
    for line in content.split("\n"):
        m = re.match(r"-\s*\*\*(\w+):\*\*\s*(.+)", line)
        if m:
            data[m.group(1).lower()] = m.group(2).strip()
    return data

def parse_result(path):
    with open(path) as f:
        content = f.read()
    
    return {"path": str(path), "size_kb": len(content) / 1024}

def main(task_id):
    handoff_dir = Path(".agent/handoffs")
    result_dir = Path(".agent/results")
    
    print(f"\n{'='*60}")
    print(f"TIMELINE for task {task_id}")
    print(f"{'='*60}\n")
    
    handoffs = sorted(handoff_dir.glob(f"{task_id}-*.md"))
    
    for h in handoffs:
        if "README" in h.name:
            continue
        
        data = parse_handoff(h)
        subtask_id = h.stem.split("-")[0:2]
        subtask_id = "-".join(subtask_id)
        
        print(f"📤 HANDOFF: {h.name}")
        print(f"   From: {data.get('from', '?')}")
        print(f"   To:   {data.get('to', '?')}")
        
        # Check if result exists
        result_path = result_dir / f"{subtask_id}.md"
        if result_path.exists():
            r = parse_result(result_path)
            print(f"   ✅ Result: {result_path.name} ({r['size_kb']:.1f} KB)")
        else:
            print(f"   ⏳ No result yet")
        print()
    
    # Summary
    summary_path = result_dir / f"SUMMARY-{task_id}.md"
    if summary_path.exists():
        print(f"📋 FINAL SUMMARY: {summary_path.name}")
        print(f"   ✅ Task completed")
    else:
        print(f"⏳ Task still in progress (no SUMMARY file)")
    
    print(f"\n{'='*60}\n")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: handoff-timeline.py <task_id>")
        sys.exit(1)
    main(sys.argv[1])
```

### 6.2. Run

```bash
chmod +x scripts/handoff-timeline.py
./scripts/handoff-timeline.py T200
```

Output:
```
============================================================
TIMELINE for task T200
============================================================

📤 HANDOFF: T200-S1-security.md
   From: orchestrator
   To:   security-reviewer
   ✅ Result: T200-S1.md (2.3 KB)

📤 HANDOFF: T200-S2-tests.md
   From: orchestrator
   To:   test-writer
   ✅ Result: T200-S2.md (4.1 KB)

📤 HANDOFF: T200-S3-docs.md
   From: orchestrator
   To:   docs-updater
   ✅ Result: T200-S3.md (3.5 KB)

📋 FINAL SUMMARY: SUMMARY-T200.md
   ✅ Task completed

============================================================
```

---

## 7. Step 6: Sequential pattern with dependencies

### 7.1. When sequential is needed

Sometimes workers depend on each other:
- Tests need security findings first (to write security tests)
- Docs need the test pass rate

### 7.2. Create a task with dependencies

Prompt the orchestrator:

```
Task T300: Implement OAuth2 login endpoint.
This requires:
- Code (new function in src/auth.js) — must be done first
- Tests (depend on code being done)
- Docs (depend on code being done)

Decompose with proper dependencies.
```

Expected:
```yaml
orchestration_plan:
  task: "Implement OAuth2 login"
  decomposition:
    - subtask_id: T300-S1
      agent: feature-implementer
      description: "Add OAuth login endpoint"
      dependencies: []
      can_parallel: false
    
    - subtask_id: T300-S2
      agent: test-writer
      description: "Test OAuth flow"
      dependencies: [T300-S1]   # waits
      can_parallel: false
    
    - subtask_id: T300-S3
      agent: docs-updater
      description: "Document OAuth endpoint"
      dependencies: [T300-S1]   # waits
      can_parallel: true        # parallel with S2
  
  execution_strategy: hybrid   # S1 then S2 || S3
```

### 7.3. Execution order

```
T300-S1 (implement)
    │
    ├──▶ T300-S2 (test)    ──┐
    │                          ├─▶ DONE
    └──▶ T300-S3 (docs)    ──┘
```

→ S2 and S3 run in parallel after S1.

---

## 8. Step 7: Conflict resolution by the supervisor

### 8.1. Scenario: 2 workers produce conflicting output

Worker B (test-writer) writes tests for a function. Worker C (security-reviewer) recommends changing the function signature.

→ The tests must update to the new signature.

### 8.2. Orchestrator detects & resolves

```yaml
conflict_detected:
  type: spec_change_after_implementation
  workers: [test-writer, security-reviewer]
  resolution_strategy: "Re-run test-writer with updated context from security-reviewer"
  
  action:
    - retry: T300-S2
      with_updated_input: T300-S1-result.md
```

→ The orchestrator has the authority to "re-handoff" with updated context.

---

## 9. Step 8: Production-ready setup

### 9.1. Commit all handoffs/results into the repo

```bash
git add .agent/handoffs/ .agent/results/
git commit -m "Add multi-agent task T200 artifacts"
git push
```

### 9.2. Branch protection for `.agent/`

In CODEOWNERS:
```
.agent/handoffs/   @<your-username>
.agent/results/    @<your-username>
```

→ Tamper-resistant audit trail.

### 9.3. Retention

```yaml
# .agent/RETENTION.yaml
- artifact_type: handoffs
  minimum_retention: forever  # committed
- artifact_type: results
  minimum_retention: forever
```

---

## 10. Validation Checklist

- [ ] `orchestrator.agent.md` created
- [ ] Folders `.agent/handoffs/` and `.agent/results/` set up
- [ ] Test orchestration with task T200 (parallel)
- [ ] 3 handoff files generated in the correct schema
- [ ] 3 result files generated after the workers finish
- [ ] Summary file generated by the orchestrator
- [ ] Timeline script runs
- [ ] (Optional) Sequential pattern tested with T300
- [ ] Understand when the orchestrator re-handoffs (conflict)
- [ ] Audit trail is complete and committable

---

## 11. Troubleshooting

### Orchestrator skips handoff documentation

- Make the prompt emphatic: "Failure to create handoff doc = task incomplete"
- Provide a schema example

### Worker does not read handoff context

- Reminder in the worker prompt: "Always read your handoff file at .agent/handoffs/<id>.md first"

### Sequential timing is incorrect

- A worker has no way to know "S1 is done" unless it checks `.agent/results/S1.md`
- In production: use a workflow_run trigger or a reusable workflow

### Result files conflict (2 workers write the same path)

- Strict naming convention: `<task-id>-<subtask-id>.md` is unique
- The orchestrator must define a unique `subtask_id`

---

## 12. Reflection questions

1. The Supervisor pattern has overhead — when is it worth using vs when to skip?
2. Handoff file vs in-memory passing — trade-off?
3. The orchestrator does NOT modify code — why is this critical?
4. Sequential vs parallel — what does the orchestrator decide based on?
5. When a worker fails, should the orchestrator auto-retry or escalate?

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** What is a handoff document in the Supervisor-Worker pattern?
**A:** A structured Markdown file (From/To/Context/Input/Expected Output/Success Criteria) that the supervisor creates before delegating to a worker.

#flashcard
**Q:** What is the orchestrator's CRITICAL rule about code modification?
**A:** The orchestrator NEVER directly modifies source code. It only decomposes, delegates, monitors, and consolidates.


## 13. Resources

- [Multi-agent orchestration patterns](https://learn.microsoft.com/en-us/training/modules/orchestrate-multi-agent-coordination/)
- [Supervisor-Worker pattern (general)](https://en.wikipedia.org/wiki/Supervisor_pattern)
- [Custom agent docs](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-custom-agents)

---

**Next:** [[Lab-19-Agent-Lifecycle-Management]]

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-17-Multi-Agent-Workflow|← Lab 17 Multi Agent Workflow]] |
| → Next lab | [[Lab-19-Agent-Lifecycle-Management|Lab 19 Agent Lifecycle Management →]] |
| 📖 Theory | [[Week-06-Multi-Agent-Orchestration]] |
| 🏠 Index | [[_INDEX]] |
