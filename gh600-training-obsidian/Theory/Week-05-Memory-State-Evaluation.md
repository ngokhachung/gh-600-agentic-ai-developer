---
title: "Week 05 — Memory, State & Evaluation"
type: theory
week: 5
skill_cluster: "Memory & Evaluation"
exam_weight: "Medium"
tags:
  - "#week-05"
  - "#memory"
  - "#state"
  - "#evaluation"
  - "#root-cause"
  - "#theory"
prev: "[[Week-04-Tool-Permissions-CI]]"
next: "[[Week-06-Multi-Agent-Orchestration]]"
related_labs:
  - "[[Lab-14-Memory-Expiration-Rules]]"
  - "[[Lab-15-Evaluation-Harness]]"
  - "[[Lab-16-Failure-Root-Cause]]"
---

# WEEK 5 — MEMORY, STATE & EVALUATION

> **Week 5 objective:** Master two skill clusters: Memory/State (10–15%) and Evaluation/Error Analysis/Tuning (15–20%). Combined, these account for nearly 35% — extremely important.

**Effort:** 11 hours (6 hours theory + 5 hours labs)
**Exam skill clusters:**
- **Skill 3 — Manage memory, state, and execution (10–15%)**
- **Skill 4 — Perform evaluation, error analysis, and tuning (15–20%)**

---

# PART A: MEMORY & STATE (Skill 3)

## 1. Memory categories

### 1.1. Short-term memory

**Definition:** Memory that exists only within **a single session or turn** of the agent.

**Properties:**
- Automatically discarded when the session ends
- Holds current task context: file being read, most recent tool call
- Fast access
- Limited capacity (context window)

**When to use:**
- Variables during the resolution of a single task
- Trace context for in-session debugging
- Hold partial results before committing

### 1.2. Long-term memory

**Definition:** Memory persisted across sessions.

**Properties:**
- Survives across multiple sessions
- Requires explicit storage (file, DB, GitHub artifact)
- Can hold patterns, preferences, learnings

**When to use:**
- "The agent already tried approach X for this project — it didn't work, do not retry"
- User preferences: code style, preferred testing framework
- Knowledge base: API quirks, internal conventions

### 1.3. External memory

**Definition:** Memory stored in an external system (RAG vector DB, knowledge graph, MCP resources).

**Properties:**
- Large capacity, scales well
- Can be shared among multiple agents
- Must be queried before use (not automatically in context)

**When to use:**
- Codebase too large to fit in context
- Document knowledge requiring semantic search
- Shared knowledge across team agents

### 1.4. Quick comparison

| Criterion | Short-term | Long-term | External |
|---|---|---|---|
| **Persistence** | Within session | Across sessions | Permanent (storage) |
| **Scope** | One task | Per user/repo | Cross-agent/team |
| **Capacity** | Small (context window) | Medium | Large (TBs) |
| **Access pattern** | Automatic in context | Loaded as needed | Queried (RAG/search) |
| **Cost** | Token cost | Storage + token | Storage + retrieval cost |

→ **Good strategy:** Combine all three. Short-term for current state, long-term for preferences, external for large knowledge bases.

---

## 2. Memory scoping

### 2.1. The problem: context bloat

If the agent remembers EVERYTHING:
- Token cost grows over time
- Latency increases
- Context window overflows → the agent forgets important information
- Irrelevant info can cause confused decisions

→ Scoping is required: only retain task-relevant information.

### 2.2. Scoping strategies

**Scope by task ID:**
```yaml
memory:
  scope: per-task
  task_id: ISSUE-42
  retention: until_task_closed
```

**Scope by time window:**
```yaml
memory:
  scope: time-window
  retention_hours: 24
```

**Scope by relevance:**
```yaml
memory:
  scope: relevance
  retention_threshold: 0.7  # cosine similarity with the current query
  max_entries: 50
```

**Scope by tag:**
```yaml
memory:
  scope: tagged
  tags: [security, current-sprint]
```

### 2.3. Memory pruning

Periodically delete entries that are no longer needed:

| Pruning trigger | Action |
|---|---|
| Time-based (expired) | Delete entries older than N days |
| Size-based (> max) | LRU eviction |
| Relevance-based | Delete low-relevance entries after the task is done |
| Manual reset | User/admin-triggered reset |

### 2.4. Memory expiration rules

```yaml
# Example rules in a custom agent config
memory_rules:
  short_term:
    expiration: end_of_session
  
  task_context:
    expiration: 7_days_after_pr_merged
    max_size_mb: 10
  
  preferences:
    expiration: 90_days_idle
    pruning: lru
  
  security_findings:
    expiration: never  # audit requirement
    archive_after_days: 365
```

---

## 3. State persistence

### 3.1. Capture state as artifacts

**Pattern: Plan-as-Code**

```
.agent/
├── plans/
│   └── 2026-05-15-issue-42.yaml      # committed plan
├── state/
│   └── issue-42/
│       ├── checkpoint-01.json         # state after step 1
│       ├── checkpoint-02.json         # state after step 2
│       └── current.json               # latest
└── logs/
    └── issue-42/
        └── execution.jsonl            # tool call log
```

**Artifact structure:**

```json
// checkpoint-02.json
{
  "session_id": "abc123",
  "task_id": "ISSUE-42",
  "step_completed": 2,
  "total_steps": 7,
  "decisions": [
    {
      "step": 1,
      "decision": "Use middleware approach instead of rate-limiter library",
      "rationale": "Simpler integration with the existing Express setup",
      "alternatives_considered": ["express-rate-limit", "custom redis"]
    },
    {
      "step": 2,
      "decision": "Apply rate limit per IP, 100 req/min",
      "rationale": "Standard for auth endpoints"
    }
  ],
  "files_modified": [
    "src/middleware/rate-limit.js",
    "src/app.js"
  ],
  "next_step_id": 3,
  "timestamp": "2026-05-15T10:30:00Z"
}
```

### 3.2. Resume without repetition

When the agent restarts (due to runner timeout, failure, or manual restart):

1. Load the most recent checkpoint
2. Skip completed steps
3. Re-validate state (do the files still match the checkpoint?)
4. Continue from `next_step_id`

```python
# Pseudo-code
def resume_agent(session_id):
    state = load_latest_checkpoint(session_id)
    
    # Validate
    if not validate_files_match(state.files_modified):
        raise StateDriftError("Files changed since the last checkpoint")
    
    # Continue
    for step in plan.steps[state.next_step_id:]:
        execute_step(step)
        save_checkpoint(session_id, step)
```

### 3.3. Context drift detection

**Drift** = agent execution that diverges from the original intent over time.

**Causes:**
- Long-running task; the agent "forgets" the original goal
- Context window overflows; important information is evicted
- Intermediate decisions accumulate in the wrong direction

**Detection methods:**

| Method | How |
|---|---|
| **Goal re-check** | Every N steps, re-read the goal and check progress |
| **Plan diff** | Compare current state with the original plan |
| **Validation gate** | Verify hard constraints (modified files, scope) |
| **Human checkpoint** | Every K steps, request human confirmation |

**Correction:**

- Soft: prompt the agent "remember the original goal is X"
- Medium: roll back the last N steps and replan
- Hard: terminate the session and escalate to a human

### 3.4. Share state across tools and environments

**Problem:** Agent A runs in VS Code; agent B runs in GitHub Cloud Agent. How can they share state?

**Solutions:**

| Solution | Tooling |
|---|---|
| GitHub artifacts (`upload-artifact`) | Workflow-level sharing |
| Commit state into the repo (`.agent/state/`) | Persistent, versioned |
| External KV store (Redis, DynamoDB) | Real-time, low-latency |
| MCP server with resource support | Standardized access |

**Prevent stale context:**
```yaml
# Each state entry has a TTL
state_entry:
  key: task-42-decisions
  value: {...}
  ttl_seconds: 86400  # 1 day
  last_updated: 2026-05-15T10:00:00Z
  version: 3
```

**Prevent conflicting context:**
- Versioning (CAS — compare and swap)
- Single-writer pattern: each state key has exactly one agent that writes
- Use locks for critical state

---

# PART B: EVALUATION, ERROR ANALYSIS & TUNING (Skill 4)

## 4. Success criteria and evaluation signals

### 4.1. Define expected outcomes

Before you can evaluate, you must clearly define "success".

**Template:**
```yaml
task: "Add rate limiting to /login endpoint"

success_criteria:
  functional:
    - "/login returns 429 after 100 req/min from the same IP"
    - "Other endpoints are unaffected"
    - "Rate limit reset behavior is correct"
  
  non_functional:
    - "Response time p99 < 50ms"
    - "No memory leak in a 24-hour test"
    - "Test coverage > 80%"
  
  operational:
    - "PR includes test cases"
    - "Documentation is updated"
    - "Security review passed"
```

### 4.2. Qualitative vs. quantitative signals

| Type | Examples | Source |
|---|---|---|
| **Quantitative** | Test pass rate, code coverage %, latency, scan finding count | Automated tools |
| **Qualitative** | Code readability, design appropriateness, naming quality | Human review |

→ BOTH are required. Do not rely solely on automated tests.

### 4.3. Automated scanning tools as evaluation signals

| Tool | Output | Signal usage |
|---|---|---|
| **CodeQL** | Security alerts | Block PR if HIGH severity |
| **Dependabot** | Vulnerable dependencies | Required check |
| **Secret scanning** | Hardcoded secrets | Block commit |
| **Trivy/Snyk** | Container vulnerabilities | CI gate |
| **ESLint/Prettier** | Lint and style issues | Auto-fix or comment |
| **Unit tests** | Pass/fail, coverage | Required check |
| **Integration tests** | End-to-end pass | Required for production |
| **Load test** | Latency, throughput | Optional gate |

**Pattern: Multi-signal evaluation**
```yaml
evaluation:
  required_signals:
    - name: unit_tests
      threshold: "100% pass"
    - name: code_coverage
      threshold: ">=80%"
    - name: codeql_high
      threshold: "0 findings"
    - name: secret_scan
      threshold: "0 findings"
  
  warning_signals:
    - name: code_coverage_decrease
      threshold: ">3% drop"
    - name: codeql_medium
      threshold: ">5 findings"
  
  human_override_allowed: true
```

### 4.4. Align evaluation with development intent

**Important:** Evaluation must use the correct yardstick for the objective.

❌ **Wrong:** Evaluating an agent that generates UI by "lint pass rate" — the code may pass lint but have a poor UX.

✅ **Correct:** Evaluate according to intent:
- Code style → lint
- Security → scanning tools
- UX → screenshot diff + human review
- Performance → benchmark
- Correctness → test cases + integration tests

---

## 5. Error analysis and root cause

### 5.1. Identify the failure via logs, plans, traces

**Sources to check when an agent fails:**

| Source | What to look for |
|---|---|
| **Workflow run log** | Which step failed, stderr |
| **Agent session log** | Which tool call failed, the response |
| **Plan vs. reality** | Which step deviated from the expected |
| **Artifact** | Output files, scan results |
| **PR comments** | Firewall warnings, scan results |
| **Audit log (Enterprise)** | Permission denied, policy blocks |

### 5.2. Root cause categories

| Category | Symptoms | Common fixes |
|---|---|---|
| **Reasoning error** | Agent makes incorrect logical decisions; the plan is unsound | Refine prompts, add examples, upgrade the model |
| **Tool misuse** | Wrong tool, wrong args, wrong order | Tool documentation in the prompt, schema validation |
| **Context issue** | Missing info; irrelevant info dominates | Better memory scoping, RAG retrieval |
| **Environment issue** | Tool unavailable, network blocked, permission denied | Setup steps, firewall allowlist, permissions |
| **Plan-execution gap** | The plan is correct but the action is wrong (or vice versa) | Validate the plan, structured execution |
| **External failure** | API down, rate limit, dependency vulnerability | Retry, circuit breaker, fallback |

### 5.3. Diagnostic checklist

When an agent fails, work through this checklist:

```
☐ Read the full error message (do not skip)
☐ Check the workflow log from beginning to end
☐ Compare the plan with the actual actions
☐ Inspect tool calls: tool name, args, response
☐ Check permissions: GITHUB_TOKEN scopes, MCP allowlist
☐ Check network: firewall block warnings in the PR body
☐ Check secrets: env var configured correctly?
☐ Check the runner: was the ephemeral env reset correctly?
☐ Check the input: was the context window overloaded?
☐ Classify the root cause using the table above
```

---

## 6. Tuning the agent

### 6.1. Tune the instructions

When an error pattern emerges, refine the instructions:

**Before:**
```markdown
You are a code reviewer. Review the PR and post comments.
```

**After (after analysis: too many false positives):**
```markdown
You are a security-focused code reviewer.

## Process
1. Only flag issues with HIGH or CRITICAL severity
2. For each finding, verify:
   - The code path is reachable
   - User input flows into the vulnerable sink
   - No existing sanitization upstream
3. If unsure, mark as "needs human review" instead of "vulnerability"

## Format
- Severity: HIGH/CRITICAL
- CWE reference: required
- Suggested fix: required
- Reproduction steps: if exploitable
```

### 6.2. Tune the workflows

- Add a validate-plan step
- Add a pre-execute test
- Increase `retry max_attempts` for transient failures
- Add timeouts to prevent runaway
- Split the workflow into phases with gates

### 6.3. Tune the constraints

```yaml
# Before: free-form agent
tools: ["*"]

# After: tightly scoped
tools:
  - github.get_file_contents
  - github.search_code
  - github.create_review
# Removed: create_or_update_file (over-eager edits caused regressions)
```

### 6.4. Tune the memory

- Reduce context size if the agent appears confused
- Increase retention for long-running tasks
- Add tagging to filter relevant memory
- Reset memory when starting a new sprint

### 6.5. Tune tool access

| Problem | Fix |
|---|---|
| Agent picks the wrong tool | Add prompt guidance: "Use X, not Y" |
| Tool latency too high | Cache results, batch requests |
| Tool fails intermittently | Add a retry decorator |
| Tool has overly broad permissions | Replace it with a narrower-scope tool |

---

## 7. End-of-week 5 self-check

### Part A: Memory & State

1. Distinguish short-term, long-term, and external memory. When should each be used?
2. What is "context bloat"? State three ways to scope memory.
3. How does the "checkpoint-resume" pattern work?
4. Drift detection: three detection methods plus three correction strategies.
5. Cross-environment state sharing: four common solutions and their trade-offs.

### Part B: Evaluation

6. Distinguish quantitative and qualitative evaluation signals. Provide three examples of each.
7. "Align evaluation with development intent" — provide an incorrect and a correct example.
8. Name six root cause categories for agent failures. Provide one typical fix for each.
9. Diagnostic checklist for debugging an agent: list six items to verify.
10. Tuning the agent: five axes that can be tuned (instructions, workflows, constraints, memory, tool access).

→ A score of 8/10 indicates readiness for Week 6.

---

## 8. Reading resources

1. **GitHub Docs:** [Manage Memory, State, and Execution — Copilot memory](https://docs.github.com/en/copilot/concepts/agents/copilot-memory)
2. **GitHub Docs:** [Implementation planner](https://docs.github.com/en/copilot/tutorials/customization-library/custom-agents/implementation-planner)
3. **GitHub Docs:** [Tracking GitHub Copilot's sessions](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/track-sessions)
4. **GitHub Docs:** [Code scanning with CodeQL](https://docs.github.com/en/code-security/code-scanning)

---

**Week 5 labs:**
- Lab 14: Configure a custom agent with memory expiration rules
- Lab 15: Build an evaluation harness (run the agent against 5 sample tasks)
- Lab 16: Analyze the logs of a failure case → classify the root cause

---

## Navigation

| | |
|---|---|
| ← Prev | [[Week-04-Tool-Permissions-CI|← Week 04 Tool Permissions CI]] |
| → Next | [[Week-06-Multi-Agent-Orchestration|Week 06 Multi Agent Orchestration →]] |
| 🔬 Related labs | [[Lab-14-Memory-Expiration-Rules]] · [[Lab-15-Evaluation-Harness]] · [[Lab-16-Failure-Root-Cause]] |
| 🏠 Index | [[_INDEX]] |
