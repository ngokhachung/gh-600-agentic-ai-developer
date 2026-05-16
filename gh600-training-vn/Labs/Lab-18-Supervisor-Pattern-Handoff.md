# LAB 18 — IMPLEMENT SUPERVISOR PATTERN + HANDOFF DOCUMENTATION

> **Mục tiêu lab:** Triển khai Supervisor-Worker pattern: một supervisor agent điều phối nhiều worker agents, log handoff giữa agents để traceability đầy đủ.

**Thời lượng:** 90 phút
**Tuần:** 6
**Skill:** Multi-Agent Orchestration — Supervisor pattern, handoff

---

## 1. Prerequisites

- [ ] Lab 17 đã xong (3 agents)
- [ ] Hiểu pattern Supervisor-Worker từ tuần 6

---

## 2. Bước 1: Định nghĩa Supervisor agent

### 2.1. Tạo `.github/agents/orchestrator.agent.md`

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

## 3. Bước 2: Setup folder for handoffs

```bash
mkdir -p .agent/handoffs .agent/results
```

File `.agent/handoffs/README.md`:

```markdown
# Agent Handoffs

This directory stores handoff documents between orchestrator and worker agents.

## Lifecycle

1. Orchestrator creates `<subtask>.md` here
2. Worker agent reads it
3. Worker agent writes result to `.agent/results/<subtask>.md`
4. Orchestrator reads result
5. Both files committed for audit trail

## Naming

- `<TASK-ID>-<SUBTASK-ID>.md`
- Example: `T100-S1-security.md`
```

---

## 4. Bước 3: Test orchestration

### 4.1. Session 1: Orchestrator decomposes

Trong VS Code, chọn `orchestrator`. Prompt:

```
Task T200: A new function payments.processPayment was added to src/payments.js. 
Coordinate the appropriate agents to:
1. Review for security issues
2. Add comprehensive tests
3. Document the function

Decompose this task and create handoff documents.
```

Setup file trước:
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

Sau đó orchestrator viết 3 handoff files.

### 4.2. Verify handoff files

```bash
ls .agent/handoffs/
# T200-S1-security.md
# T200-S2-tests.md
# T200-S3-docs.md
```

Mỗi file có context cho worker agent.

### 4.3. Session 2: Worker 1 (security-reviewer)

Switch agent → `security-reviewer`. Prompt:

```
Read your handoff at .agent/handoffs/T200-S1-security.md and execute the task.
Write result to .agent/results/T200-S1.md.
```

Worker:
- Đọc handoff
- Analyze src/payments.js
- Tìm: hardcoded secret, logging credit card
- Write `.agent/results/T200-S1.md`

### 4.4. Session 3 & 4: Worker 2, 3

Tương tự cho test-writer và docs-updater.

### 4.5. Session 5: Orchestrator consolidates

Switch back to `orchestrator`. Prompt:

```
All workers have completed task T200. 
Read each .agent/results/T200-S*.md and write a final summary at .agent/results/SUMMARY-T200.md.
```

Orchestrator:
- Đọc 3 result files
- Tổng hợp findings
- Đánh giá thành công
- Write summary

---

## 5. Bước 4: Inspect handoff documents

### 5.1. Verify cấu trúc handoff

```bash
cat .agent/handoffs/T200-S1-security.md
```

Phải có:
- From / To
- Context
- Input / Output
- Success criteria
- Constraints

### 5.2. Verify cấu trúc result

```bash
cat .agent/results/T200-S1.md
```

Phải có:
- Findings
- Files reviewed
- Status (completed/failed)

### 5.3. Audit trail complete

Tổng cộng files tạo:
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

→ Full traceability từ task original → decomposition → execution → consolidation.

---

## 6. Bước 5: Add timeline visualization

### 6.1. Script generate timeline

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

## 7. Bước 6: Sequential pattern với dependencies

### 7.1. Khi nào cần sequential

Đôi khi worker phụ thuộc nhau:
- Test cần security findings trước (để write security tests)
- Docs cần test pass rate

### 7.2. Tạo task có dependency

Prompt orchestrator:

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

→ S2 và S3 parallel sau S1.

---

## 8. Bước 7: Conflict resolution by supervisor

### 8.1. Scenario: 2 worker output conflict

Worker B (test-writer) tạo test cho function. Worker C (security-reviewer) recommend đổi function signature.

→ Test phải update theo signature mới.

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

→ Orchestrator có quyền "re-handoff" với updated context.

---

## 9. Bước 8: Production-ready setup

### 9.1. Commit toàn bộ handoff/result vào repo

```bash
git add .agent/handoffs/ .agent/results/
git commit -m "Add multi-agent task T200 artifacts"
git push
```

### 9.2. Branch protection cho `.agent/`

Trong CODEOWNERS:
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

- [ ] `orchestrator.agent.md` đã tạo
- [ ] Folders `.agent/handoffs/` và `.agent/results/` setup
- [ ] Test orchestration với task T200 (parallel)
- [ ] 3 handoff files generate đúng schema
- [ ] 3 result files generate sau khi workers done
- [ ] Summary file generate bởi orchestrator
- [ ] Script timeline chạy được
- [ ] (Optional) Test sequential pattern với T300
- [ ] Hiểu khi nào orchestrator re-handoff (conflict)
- [ ] Audit trail complete + committable

---

## 11. Troubleshooting

### Orchestrator skip handoff documentation

- Prompt cần emphatic: "Failure to create handoff doc = task incomplete"
- Provide schema example

### Worker không đọc handoff context

- Reminder trong worker prompt: "Always read your handoff file at .agent/handoffs/<id>.md first"

### Sequential timing không đúng

- Worker không có cách biết "S1 đã xong" trừ khi check `.agent/results/S1.md`
- Trong production: dùng workflow_run trigger hoặc reusable workflow

### Result files conflict (2 worker write cùng path)

- Naming convention strict: `<task-id>-<subtask-id>.md` unique
- Orchestrator phải define `subtask_id` unique

---

## 12. Câu hỏi suy ngẫm

1. Supervisor pattern có overhead — khi nào đáng dùng vs khi nào skip?
2. Handoff file vs in-memory passing — tradeoff?
3. Orchestrator KHÔNG sửa code — tại sao quan trọng?
4. Sequential vs parallel — orchestrator quyết định dựa vào gì?
5. Khi worker fail, orchestrator nên auto-retry hay escalate?

---

## 13. Tài nguyên

- [Multi-agent orchestration patterns](https://learn.microsoft.com/en-us/training/modules/orchestrate-multi-agent-coordination/)
- [Supervisor-Worker pattern (general)](https://en.wikipedia.org/wiki/Supervisor_pattern)
- [Custom agent docs](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-custom-agents)

---

**Next:** Lab 19 — Agent lifecycle (add/replace/retire).
