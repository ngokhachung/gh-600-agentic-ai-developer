# TUẦN 6 — MULTI-AGENT ORCHESTRATION

> **Mục tiêu tuần 6:** Master nhóm kỹ năng số 5 (15-20% kỳ thi) — phối hợp nhiều agent chạy song song một cách an toàn, không xung đột, và có observability.

**Thời lượng:** 11 giờ (5h lý thuyết + 6h lab)
**Liên quan đến nhóm kỹ năng thi:** **Skill 5 — Orchestrate multi-agent coordination (15–20%)**

---

## 1. Vì sao cần Multi-agent?

### 1.1. Single agent vs Multi-agent

| Single agent | Multi-agent |
|---|---|
| 1 agent làm mọi thứ | Nhiều agent chuyên môn hóa |
| Permissions phải rộng | Mỗi agent permissions hẹp |
| Khó debug khi fail | Cô lập được lỗi |
| Khó scale | Parallel hóa được |
| Memory dễ bloat | Memory scoped per agent |

### 1.2. Khi nào dùng multi-agent

✅ **Use multi-agent khi:**
- Task có nhiều lĩnh vực (security + perf + docs)
- Có thể parallelize (3 module độc lập)
- Cần specialization (test agent, deploy agent, review agent)
- Workflow phức tạp với nhiều handoff
- Cần audit/separation of concerns (planner ≠ executor)

❌ **Không cần multi-agent khi:**
- Task đơn giản, single domain
- Overhead orchestration > benefit
- Không có expertise quản lý multi-agent

---

## 2. Orchestration Patterns

### 2.1. Pattern 1: Sequential (Pipeline)

```
[Planner] ──▶ [Implementer] ──▶ [Tester] ──▶ [Reviewer]
```

**Use case:** Mỗi agent phụ thuộc output agent trước.

**Pros:** Đơn giản, dễ debug.
**Cons:** Slow (không parallel), bottleneck nếu 1 agent chậm.

### 2.2. Pattern 2: Parallel Fan-out

```
                    ┌──▶ [Security Reviewer]
                    │
[Coordinator] ──────┼──▶ [Test Writer]
                    │
                    └──▶ [Docs Updater]
```

**Use case:** Nhiều agent làm việc độc lập trên cùng input, gộp kết quả.

**Pros:** Nhanh, scale tốt.
**Cons:** Cần coordinator gộp result, có thể conflict.

### 2.3. Pattern 3: Supervisor-Worker (Hierarchical)

```
            ┌──▶ [Worker 1: Frontend]
            │
[Supervisor] ─┼──▶ [Worker 2: Backend]
            │
            └──▶ [Worker 3: Database]
            
Supervisor: phân task, monitor, gộp result, handle failure
```

**Use case:** Task lớn cần phân rã + giám sát.

**Pros:** Có entity giám sát, flexible.
**Cons:** Supervisor là single point of failure.

### 2.4. Pattern 4: Hub-and-Spoke (Message-driven)

```
        [Agent A]
            │
            ▼
       [Message Bus] ◀─── [Agent C]
            │
            ▼
        [Agent B]
```

**Use case:** Loose coupling, agent không biết về nhau, chỉ qua message.

**Pros:** Decoupled, dễ thêm/bớt agent.
**Cons:** Phức tạp setup, cần message broker.

### 2.5. Pattern 5: Iterative Refinement

```
[Generator] ──▶ [Critic] ──▶ [Generator] ──▶ [Critic] ──▶ ... (until satisfied)
```

**Use case:** Cần improvement qua nhiều iteration (writing, design).

**Pros:** Quality cao.
**Cons:** Tốn token, có thể infinite loop nếu không stop condition.

### 2.6. Chọn pattern nào?

| Task | Pattern phù hợp |
|---|---|
| PR review đa khía cạnh | Parallel Fan-out |
| Implement feature từ A-Z | Supervisor-Worker hoặc Sequential |
| Bug triage qua nhiều team | Hub-and-Spoke |
| Code generation chất lượng cao | Iterative Refinement |
| CI pipeline (build → test → scan → deploy) | Sequential |

---

## 3. Agent Isolation cho Parallel Execution

### 3.1. Tại sao cần isolation?

Khi 2+ agent chạy parallel, dễ xảy ra:
- **Race condition:** 2 agent cùng modify 1 file
- **Resource contention:** cùng access 1 secret, 1 API rate limit
- **Memory cross-contamination:** state của agent A leak sang agent B
- **Permission escalation:** 1 agent compromised → ảnh hưởng agent khác

### 3.2. Isolation strategies

#### Strategy A: Branch-level isolation

```
main
├── agent/security-reviewer/issue-42    ← agent A workspace
├── agent/test-writer/issue-42          ← agent B workspace
└── agent/docs-updater/issue-42         ← agent C workspace
```

Mỗi agent làm việc trên branch riêng. Coordinator merge sau.

#### Strategy B: Worktree isolation

```bash
# Mỗi agent có git worktree riêng
git worktree add ../agent-A-workspace agent/A-branch
git worktree add ../agent-B-workspace agent/B-branch
```

Không cần checkout switching, agent chạy song song an toàn.

#### Strategy C: Container isolation

Mỗi agent chạy trong container riêng:
```yaml
jobs:
  agent-security:
    runs-on: ubuntu-latest
    container:
      image: my-org/security-agent:v1
  
  agent-tests:
    runs-on: ubuntu-latest
    container:
      image: my-org/test-agent:v1
```

#### Strategy D: Permission isolation

Mỗi agent có `GITHUB_TOKEN` riêng với scope khác:
```yaml
agent-reviewer:
  permissions:
    contents: read           # CHỈ đọc
    pull-requests: write     # comment

agent-merger:
  permissions:
    contents: write          # merge
    pull-requests: write
```

### 3.3. So sánh strategies

| Strategy | Cost | Isolation level | Setup complexity |
|---|---|---|---|
| Branch | Low | Code-level | Low |
| Worktree | Low | File-level + code | Medium |
| Container | High | Process + file + network | High |
| Permission | Low | Action-level | Low |

→ Production thường COMBINE: Container + Permission + Branch.

---

## 4. Conflict Detection & Resolution

### 4.1. Loại conflict thường gặp

| Conflict | Mô tả | Detection |
|---|---|---|
| **Overlapping code changes** | 2 agent sửa cùng file/line | Git merge conflict |
| **Duplicated effort** | Cả 2 agent giải quyết cùng problem | Pattern match issue/PR |
| **Contradictory outputs** | Agent A bảo "use X", Agent B bảo "use Y" | Diff analysis |
| **Resource conflict** | Cùng tranh secret, port, API quota | Runtime error |
| **Goal conflict** | Agent A tối ưu speed, Agent B tối ưu memory | Architectural review |

### 4.2. Detection mechanisms

**Pre-execution check:**
```python
def check_conflict_before_start(new_agent_task):
    active_tasks = get_active_agent_tasks()
    
    for task in active_tasks:
        if files_overlap(new_agent_task.files, task.files):
            return Conflict("file_overlap", task)
        
        if same_issue(new_agent_task.issue, task.issue):
            return Conflict("duplicated_effort", task)
    
    return None
```

**Runtime detection:**
- Git merge conflict khi merge PRs
- CI fail (test fail vì conflicting changes)
- Race condition khi cùng update DB/secret

**Post-hoc detection:**
- Audit log diff
- Multi-agent decision log comparison

### 4.3. Resolution strategies

```
Conflict detected
    │
    ▼
Classify severity
    │
    ├─▶ Low: auto-resolve (priority rules)
    │       ├─ Last-write-wins
    │       ├─ Highest-priority-agent wins
    │       └─ Merge auto (no overlap)
    │
    ├─▶ Medium: escalate to supervisor agent
    │       ├─ Supervisor re-plan
    │       └─ Sequential re-execution
    │
    └─▶ High: HUMAN-IN-THE-LOOP
            ├─ Pause all conflicting agents
            ├─ Notify reviewers
            └─ Manual conflict resolution PR
```

### 4.4. Priority rules

Khi auto-resolve, cần priority rules clear:

| Priority | Agent role |
|---|---|
| 1 (highest) | Security scanner |
| 2 | Critical bug fixer |
| 3 | Feature implementer |
| 4 | Test writer |
| 5 (lowest) | Docs updater |

→ Khi conflict, agent priority cao thắng. Agent thua phải replan.

---

## 5. Observability cho Multi-agent

### 5.1. Mandatory artifacts cho multi-agent workflow

```
.agent/
├── orchestration/
│   └── ISSUE-42/
│       ├── plan.yaml                  # tổng plan
│       ├── handoffs.jsonl             # mỗi handoff giữa agent
│       └── timeline.json              # timeline tổng
├── agents/
│   ├── security-reviewer/
│   │   ├── plan.yaml
│   │   ├── decisions.jsonl
│   │   └── output.json
│   ├── test-writer/
│   │   └── ...
│   └── docs-updater/
│       └── ...
└── conflicts/
    └── ISSUE-42/
        └── overlap-2026-05-15.json
```

### 5.2. Handoff documentation

Mỗi khi agent A "hand off" cho agent B, log lại:

```json
{
  "handoff_id": "h-001",
  "from_agent": "planner",
  "to_agent": "implementer",
  "timestamp": "2026-05-15T10:30:00Z",
  "task_id": "ISSUE-42",
  "context_passed": {
    "plan": ".agent/plans/issue-42.yaml",
    "constraints": ["no_db_change", "backward_compatible"],
    "expected_output": "PR with rate-limit middleware"
  },
  "expected_completion": "2026-05-15T12:00:00Z"
}
```

### 5.3. Decision log

```jsonl
{"agent": "supervisor", "step": 1, "decision": "Assign security to A, perf to B", "rationale": "Parallel possible, no file overlap"}
{"agent": "A", "step": 2, "decision": "Use ESLint security plugin instead of custom rules", "rationale": "Standard, maintained"}
{"agent": "B", "step": 2, "decision": "Profile with clinic.js", "rationale": "Best for Node.js perf"}
```

### 5.4. Post-hoc analysis

Sau khi multi-agent workflow xong:

```yaml
# .agent/orchestration/ISSUE-42/post-mortem.yaml
task_id: ISSUE-42
total_duration: 45 min
agents_involved: [planner, security-reviewer, test-writer, docs-updater]

success: true

metrics:
  files_changed: 12
  pr_review_comments: 8
  tests_added: 15
  docs_pages_updated: 3

issues_encountered:
  - type: file_overlap
    severity: low
    resolution: "auto: last-write-wins"
    agents_involved: [test-writer, docs-updater]
    file: README.md
  
  - type: tool_failure
    severity: medium
    agent: security-reviewer
    tool: codeql_query
    resolution: "retry succeeded after 30s"

lessons_learned:
  - "Security agent could start earlier (parallel with planner)"
  - "Tighten test-writer scope to /tests/ only"
```

---

## 6. Multi-agent Failure & Recovery

### 6.1. Failure modes

| Failure | Symptoms | Recovery |
|---|---|---|
| **Failed execution** | Agent crash, exit code !=0 | Retry, fallback agent |
| **Partial execution** | Agent done 3/7 steps | Resume from checkpoint |
| **Stalled execution** | Agent stuck, timeout | Kill, restart, escalate |
| **Degraded behavior** | Agent output quality drop | Re-tune, switch model |
| **Coordination breakdown** | Agents talk past each other | Re-sync via supervisor |

### 6.2. Detection heuristics

**Stalled agent:**
```yaml
- name: Stall detection
  if: |
    steps.agent.outputs.last_progress_age > '10 minutes'
  run: |
    echo "Agent A has been stalled for >10min"
    gh issue create -t "[STALL] Agent A in ISSUE-42"
```

**Quality degradation:**
- Compare current PR with historical baseline
- Track metrics over time: comment relevance, test pass rate, security finding accuracy

### 6.3. Recovery patterns

#### Pattern 1: Rollback

Revert all changes from failed multi-agent run:
```bash
# Identify all branches from this orchestration
git branch | grep "agent/.*ISSUE-42"

# Delete all
git branch -D agent/security-reviewer/issue-42
git branch -D agent/test-writer/issue-42
git branch -D agent/docs-updater/issue-42

# Close all PRs
gh pr close ...

# Issue is reset to "ready for re-planning"
```

#### Pattern 2: Human-in-the-loop

Pause workflow, notify human:
```yaml
- name: Pause on failure
  if: failure()
  uses: actions/github-script@v7
  with:
    script: |
      // Add label "needs-human-decision"
      // Notify CODEOWNERS
      // Create checkpoint artifact so human can resume
```

#### Pattern 3: Partial commit

Salvage successful agent outputs:
```
3 agents ran:
- A: success → merge to integration branch
- B: success → merge to integration branch
- C: failed → DON'T merge, re-queue

Result: 2/3 PRs merged, 1 re-tried
```

#### Pattern 4: Replan

Supervisor re-plans với context "previous attempt failed":
- Adjust task allocation
- Change orchestration pattern (e.g., parallel → sequential)
- Add validation gates

---

## 7. Lifecycle Management

### 7.1. Add agent to existing workflow

**Steps:**
1. Define new agent (`.agent.md`)
2. Update orchestrator config
3. Add tests cho new agent
4. Roll out: shadow mode → 10% traffic → 100%
5. Monitor metrics
6. Update documentation

**Pitfall:** Adding agent giữa workflow đang chạy → conflict. Add khi workflow idle.

### 7.2. Update agent

**Versioning:**
```yaml
# Agent profile
name: security-reviewer
version: 2.1.0  # semver
```

**Update strategies:**
| Strategy | Khi nào dùng |
|---|---|
| **In-place update** | Patch nhỏ, backward compatible |
| **Blue-green** | Major change. Run v1 + v2 song song, switch traffic |
| **Canary** | Test v2 trên 10% traffic, monitor, scale |

### 7.3. Replace agent

Replace agent A bằng A':
1. A' inherit task contract của A (same I/O)
2. Run A' shadow (chạy nhưng output không apply)
3. Compare A vs A' outputs
4. Khi A' đạt threshold quality → cutover
5. Keep A as fallback

### 7.4. Retire agent

**Checklist khi retire:**
- [ ] Verify no active workflow depends on agent
- [ ] Migrate task ownership tới agent khác
- [ ] Archive agent profile (đừng delete, để audit)
- [ ] Update documentation
- [ ] Preserve session logs ≥ retention period
- [ ] Notify stakeholders
- [ ] Mark agent as `deprecated: true` trước khi delete

```yaml
---
name: old-security-reviewer
deprecated: true
deprecation_date: 2026-06-01
replacement: security-reviewer-v2
---
```

---

## 8. Bẫy thường gặp trong câu thi

🚨 **Bẫy 1:** "Multi-agent luôn tốt hơn single agent" → SAI. Chỉ khi task phù hợp.

🚨 **Bẫy 2:** "Mọi conflict đều auto-resolve được" → SAI. High-severity cần human.

🚨 **Bẫy 3:** "Last-write-wins là chiến lược tốt nhất" → CHỈ cho low-severity, không universal.

🚨 **Bẫy 4:** "Retire agent = delete agent profile" → SAI. Cần archive để audit.

🚨 **Bẫy 5:** "Add agent trong workflow đang chạy" → Gây conflict, nên đợi idle.

🚨 **Bẫy 6:** "Supervisor là không bắt buộc trong multi-agent" → SAI. Cần entity quản lý conflict + handoff.

---

## 9. Self-check cuối tuần 6

1. Liệt kê 5 orchestration patterns + use case mỗi pattern.
2. So sánh 4 isolation strategies (branch, worktree, container, permission).
3. 5 loại conflict trong multi-agent. Detection method cho từng loại.
4. Khi nào auto-resolve vs khi nào escalate human?
5. Mandatory artifacts cho multi-agent workflow (3 nhóm).
6. Tại sao handoff documentation quan trọng?
7. 4 recovery patterns khi multi-agent fail.
8. Update agent: 3 strategies + tradeoff.
9. Retire agent checklist (5 bước).
10. Bẫy: "Multi-agent luôn tốt hơn" — vì sao SAI?

→ Đạt 8/10 = sẵn sàng tuần 7.

---

## 10. Tài nguyên đọc

1. **GitHub Docs:** [Orchestrate Multi-Agent Coordination (Copilot SDK)](https://docs.github.com/en/copilot/how-tos/copilot-sdk/use-copilot-sdk/custom-agents)
2. **Microsoft Learn:** Agent orchestration modules (search "multi-agent" trên learn.microsoft.com)
3. **GitHub Blog:** Search "multi-agent coordination", "agent orchestration"
4. **Implementation patterns:** Anthropic blog, OpenAI swarm framework docs (for cross-platform patterns)

---

**Lab tuần 6:**
- Lab 17: Setup multi-agent workflow (3 agents: reviewer, tester, docs)
- Lab 18: Implement supervisor pattern + handoff documentation
- Lab 19: Add/replace/retire agent (lifecycle management)
