---
title: "Week 06 — Multi-Agent Orchestration"
type: theory
week: 6
skill_cluster: "Multi-Agent"
exam_weight: "High"
tags:
  - "#week-06"
  - "#multi-agent"
  - "#orchestration"
  - "#supervisor"
  - "#fan-out"
  - "#lifecycle"
  - "#theory"
prev: "[[Week-05-Memory-State-Evaluation]]"
next: "[[Week-07-Guardrails-Security-RAI]]"
related_labs:
  - "[[Lab-17-Multi-Agent-Workflow]]"
  - "[[Lab-18-Supervisor-Pattern-Handoff]]"
  - "[[Lab-19-Agent-Lifecycle-Management]]"
---

# WEEK 6 — MULTI-AGENT ORCHESTRATION

> **Week 6 objective:** Master the fifth skill cluster (15–20% of the exam) — coordinate multiple agents running in parallel safely, without conflict, and with observability.

**Effort:** 11 hours (5 hours theory + 6 hours labs)
**Exam skill cluster:** **Skill 5 — Orchestrate multi-agent coordination (15–20%)**

---

## 1. Why multi-agent?

### 1.1. Single agent vs. multi-agent

| Single agent | Multi-agent |
|---|---|
| One agent does everything | Multiple specialized agents |
| Permissions must be broad | Each agent has narrow permissions |
| Hard to debug when failures occur | Failures can be isolated |
| Hard to scale | Parallelizable |
| Memory bloats easily | Memory is scoped per agent |

### 1.2. When to use multi-agent

✅ **Use multi-agent when:**
- The task spans multiple domains (security + performance + docs)
- Work can be parallelized (3 independent modules)
- Specialization is needed (test agent, deploy agent, review agent)
- The workflow is complex with multiple handoffs
- Audit or separation of concerns is required (planner ≠ executor)

❌ **Do NOT use multi-agent when:**
- The task is simple and single-domain
- Orchestration overhead > benefit
- Lack of expertise in managing multi-agent systems

---

## 2. Orchestration patterns

### 2.1. Pattern 1: Sequential (Pipeline)

```
[Planner] ──▶ [Implementer] ──▶ [Tester] ──▶ [Reviewer]
```

**Use case:** Each agent depends on the output of the previous one.

**Pros:** Simple, easy to debug.
**Cons:** Slow (no parallelism), bottlenecked if any agent is slow.

### 2.2. Pattern 2: Parallel Fan-out

```
                    ┌──▶ [Security Reviewer]
                    │
[Coordinator] ──────┼──▶ [Test Writer]
                    │
                    └──▶ [Docs Updater]
```

**Use case:** Multiple agents work independently on the same input, results are merged.

**Pros:** Fast, scales well.
**Cons:** Requires a coordinator to merge results; conflicts may occur.

### 2.3. Pattern 3: Supervisor-Worker (Hierarchical)

```
            ┌──▶ [Worker 1: Frontend]
            │
[Supervisor] ─┼──▶ [Worker 2: Backend]
            │
            └──▶ [Worker 3: Database]

Supervisor: assigns tasks, monitors, aggregates results, handles failures
```

**Use case:** Large tasks that need decomposition and supervision.

**Pros:** Has a supervising entity, flexible.
**Cons:** The supervisor is a single point of failure.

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

**Use case:** Loose coupling — agents are unaware of each other and communicate only via messages.

**Pros:** Decoupled, easy to add or remove agents.
**Cons:** Complex setup, requires a message broker.

### 2.5. Pattern 5: Iterative Refinement

```
[Generator] ──▶ [Critic] ──▶ [Generator] ──▶ [Critic] ──▶ ... (until satisfied)
```

**Use case:** Improvement is required across many iterations (writing, design).

**Pros:** High output quality.
**Cons:** Token-expensive; can loop infinitely without stop conditions.

### 2.6. Which pattern to choose?

| Task | Suitable pattern |
|---|---|
| Multi-facet PR review | Parallel Fan-out |
| End-to-end feature implementation | Supervisor-Worker or Sequential |
| Bug triage across multiple teams | Hub-and-Spoke |
| High-quality code generation | Iterative Refinement |
| CI pipeline (build → test → scan → deploy) | Sequential |

---

## 3. Agent isolation for parallel execution

### 3.1. Why isolation is required

When two or more agents run in parallel, the following can occur:
- **Race condition:** Two agents modify the same file at the same time
- **Resource contention:** Both access the same secret or API rate limit
- **Memory cross-contamination:** State from agent A leaks into agent B
- **Permission escalation:** A compromised agent affects other agents

### 3.2. Isolation strategies

#### Strategy A: Branch-level isolation

```
main
├── agent/security-reviewer/issue-42    ← agent A workspace
├── agent/test-writer/issue-42          ← agent B workspace
└── agent/docs-updater/issue-42         ← agent C workspace
```

Each agent works on its own branch. The coordinator merges them later.

#### Strategy B: Worktree isolation

```bash
# Each agent has its own git worktree
git worktree add ../agent-A-workspace agent/A-branch
git worktree add ../agent-B-workspace agent/B-branch
```

No checkout switching is needed; agents run in parallel safely.

#### Strategy C: Container isolation

Each agent runs in its own container:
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

Each agent has its own `GITHUB_TOKEN` with a different scope:
```yaml
agent-reviewer:
  permissions:
    contents: read           # READ only
    pull-requests: write     # comment

agent-merger:
  permissions:
    contents: write          # merge
    pull-requests: write
```

### 3.3. Strategy comparison

| Strategy | Cost | Isolation level | Setup complexity |
|---|---|---|---|
| Branch | Low | Code-level | Low |
| Worktree | Low | File-level + code | Medium |
| Container | High | Process + file + network | High |
| Permission | Low | Action-level | Low |

→ Production deployments typically COMBINE: Container + Permission + Branch.

---

## 4. Conflict detection and resolution

### 4.1. Common conflict types

| Conflict | Description | Detection |
|---|---|---|
| **Overlapping code changes** | Two agents edit the same file/line | Git merge conflict |
| **Duplicated effort** | Both agents address the same problem | Pattern match on issue/PR |
| **Contradictory outputs** | Agent A says "use X", Agent B says "use Y" | Diff analysis |
| **Resource conflict** | Compete for the same secret, port, API quota | Runtime error |
| **Goal conflict** | Agent A optimizes for speed, Agent B for memory | Architectural review |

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
- Git merge conflicts when merging PRs
- CI failures (tests fail due to conflicting changes)
- Race conditions when updating the same DB record or secret

**Post-hoc detection:**
- Audit log diffs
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
    │       └─ Merge automatically (no overlap)
    │
    ├─▶ Medium: escalate to the supervisor agent
    │       ├─ Supervisor re-plans
    │       └─ Sequential re-execution
    │
    └─▶ High: HUMAN-IN-THE-LOOP
            ├─ Pause all conflicting agents
            ├─ Notify reviewers
            └─ Manual conflict resolution PR
```

### 4.4. Priority rules

For auto-resolution, clear priority rules are required:

| Priority | Agent role |
|---|---|
| 1 (highest) | Security scanner |
| 2 | Critical bug fixer |
| 3 | Feature implementer |
| 4 | Test writer |
| 5 (lowest) | Docs updater |

→ In a conflict, the higher-priority agent wins. The losing agent must replan.

---

## 5. Observability for multi-agent

### 5.1. Mandatory artifacts for a multi-agent workflow

```
.agent/
├── orchestration/
│   └── ISSUE-42/
│       ├── plan.yaml                  # overall plan
│       ├── handoffs.jsonl             # each handoff between agents
│       └── timeline.json              # full timeline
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

Every time agent A hands off to agent B, log the handoff:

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

After the multi-agent workflow completes:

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
  - "Security agent could start earlier (in parallel with planner)"
  - "Tighten test-writer scope to /tests/ only"
```

---

## 6. Multi-agent failure and recovery

### 6.1. Failure modes

| Failure | Symptoms | Recovery |
|---|---|---|
| **Failed execution** | Agent crash, non-zero exit code | Retry, fallback agent |
| **Partial execution** | Agent completed 3/7 steps | Resume from checkpoint |
| **Stalled execution** | Agent stuck, times out | Kill, restart, escalate |
| **Degraded behavior** | Agent output quality declines | Re-tune, switch model |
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
- Compare the current PR against a historical baseline
- Track metrics over time: comment relevance, test pass rate, security finding accuracy

### 6.3. Recovery patterns

#### Pattern 1: Rollback

Revert all changes from a failed multi-agent run:
```bash
# Identify all branches from this orchestration
git branch | grep "agent/.*ISSUE-42"

# Delete all
git branch -D agent/security-reviewer/issue-42
git branch -D agent/test-writer/issue-42
git branch -D agent/docs-updater/issue-42

# Close all PRs
gh pr close ...

# The issue is reset to "ready for re-planning"
```

#### Pattern 2: Human-in-the-loop

Pause the workflow and notify a human:
```yaml
- name: Pause on failure
  if: failure()
  uses: actions/github-script@v7
  with:
    script: |
      // Add label "needs-human-decision"
      // Notify CODEOWNERS
      // Create checkpoint artifact so a human can resume
```

#### Pattern 3: Partial commit

Salvage successful agent outputs:
```
3 agents ran:
- A: success → merge to integration branch
- B: success → merge to integration branch
- C: failed → DO NOT merge, re-queue

Result: 2/3 PRs merged, 1 retried
```

#### Pattern 4: Replan

The supervisor replans with the context "previous attempt failed":
- Adjust task allocation
- Change orchestration pattern (e.g., parallel → sequential)
- Add validation gates

---

## 7. Lifecycle management

### 7.1. Add an agent to an existing workflow

**Steps:**
1. Define the new agent (`.agent.md`)
2. Update the orchestrator configuration
3. Add tests for the new agent
4. Roll out: shadow mode → 10% traffic → 100%
5. Monitor metrics
6. Update the documentation

**Pitfall:** Adding an agent while the workflow is running causes conflicts. Add when the workflow is idle.

### 7.2. Update an agent

**Versioning:**
```yaml
# Agent profile
name: security-reviewer
version: 2.1.0  # semver
```

**Update strategies:**
| Strategy | When to use |
|---|---|
| **In-place update** | Small patches, backward-compatible |
| **Blue-green** | Major changes. Run v1 + v2 in parallel and switch traffic |
| **Canary** | Test v2 on 10% of traffic, monitor, scale |

### 7.3. Replace an agent

Replace agent A with A':
1. A' inherits A's task contract (same I/O)
2. Run A' in shadow mode (runs but output is not applied)
3. Compare A vs. A' outputs
4. When A' reaches the quality threshold → cut over
5. Keep A as a fallback

### 7.4. Retire an agent

**Retirement checklist:**
- [ ] Verify that no active workflow depends on the agent
- [ ] Migrate task ownership to another agent
- [ ] Archive the agent profile (do not delete — keep for audit)
- [ ] Update documentation
- [ ] Preserve session logs for ≥ retention period
- [ ] Notify stakeholders
- [ ] Mark the agent as `deprecated: true` before deletion

```yaml
---
name: old-security-reviewer
deprecated: true
deprecation_date: 2026-06-01
replacement: security-reviewer-v2
---
```

---

## 8. Common exam traps

🚨 **Trap 1:** "Multi-agent is always better than single agent" → INCORRECT. Only when the task is suitable.

🚨 **Trap 2:** "All conflicts can be auto-resolved" → INCORRECT. High-severity conflicts require a human.

🚨 **Trap 3:** "Last-write-wins is the best strategy" → ONLY for low severity, not universal.

🚨 **Trap 4:** "Retiring an agent means deleting the agent profile" → INCORRECT. Must archive for audit.

🚨 **Trap 5:** "Adding an agent during an active workflow" → Causes conflicts; wait for idle.

🚨 **Trap 6:** "A supervisor is not required in multi-agent" → INCORRECT. An entity is needed to manage conflicts and handoffs.

---

## 9. End-of-week 6 self-check

1. List five orchestration patterns and a use case for each.
2. Compare four isolation strategies (branch, worktree, container, permission).
3. Five types of conflicts in multi-agent systems. Provide a detection method for each.
4. When should conflicts be auto-resolved versus escalated to a human?
5. Mandatory artifacts for a multi-agent workflow (three categories).
6. Why is handoff documentation important?
7. Four recovery patterns when multi-agent execution fails.
8. Updating an agent: three strategies and their trade-offs.
9. Retirement checklist (five steps).
10. Trap: "Multi-agent is always better." Why is this INCORRECT?

→ A score of 8/10 indicates readiness for Week 7.

---

## 10. Reading resources

1. **GitHub Docs:** [Orchestrate Multi-Agent Coordination (Copilot SDK)](https://docs.github.com/en/copilot/how-tos/copilot-sdk/use-copilot-sdk/custom-agents)
2. **Microsoft Learn:** Agent orchestration modules (search for "multi-agent" on learn.microsoft.com)
3. **GitHub Blog:** Search for "multi-agent coordination", "agent orchestration"
4. **Implementation patterns:** Anthropic blog, OpenAI Swarm framework docs (for cross-platform patterns)

---

**Week 6 labs:**
- Lab 17: Set up a multi-agent workflow (3 agents: reviewer, tester, docs)
- Lab 18: Implement the supervisor pattern + handoff documentation
- Lab 19: Add/replace/retire an agent (lifecycle management)

---

## Navigation

| | |
|---|---|
| ← Prev | [[Week-05-Memory-State-Evaluation|← Week 05 Memory State Evaluation]] |
| → Next | [[Week-07-Guardrails-Security-RAI|Week 07 Guardrails Security RAI →]] |
| 🔬 Related labs | [[Lab-17-Multi-Agent-Workflow]] · [[Lab-18-Supervisor-Pattern-Handoff]] · [[Lab-19-Agent-Lifecycle-Management]] |
| 🏠 Index | [[_INDEX]] |
