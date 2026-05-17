---
title: "Lab 16 — Failure Case Analysis → Classify Root Cause"
type: lab
week: 5
lab_number: 16
skill_cluster: "Memory & Evaluation"
difficulty: "Medium"
effort_minutes: "75-90"
tags:
  - "#lab"
  - "#week-05"
  - "#root-cause"
  - "#failure-analysis"
  - "#5-whys"
  - "#tuning"
prev: "[[Lab-15-Evaluation-Harness]]"
next: "[[Lab-17-Multi-Agent-Workflow]]"
theory_ref: "[[Week-05-Memory-State-Evaluation]]"
---

# LAB 16 — FAILURE CASE ANALYSIS → CLASSIFY ROOT CAUSE

> **Lab objective:** Run a structured agent-failure investigation: collect logs, classify root cause across 6 categories, and write a tuning action plan.

**Effort:** 75–90 minutes
**Week:** 5
**Skill:** Evaluation — Error analysis & root cause

---

## 1. Prerequisites

- [ ] Labs 01–15 completed
- [ ] At least one agent that has executed multiple tasks in the repo
- [ ] Understand the 6 root cause categories from Week 5 theory

---

## 2. Step 1: Recall the 6 Root Cause Categories

| # | Category | Symptoms | Common fix |
|---|---|---|---|
| 1 | **Reasoning error** | Wrong logical decision | Refine prompt, examples, model upgrade |
| 2 | **Tool misuse** | Wrong tool/args | Document tools, validate schema |
| 3 | **Context issue** | Missing/irrelevant information | Better scoping, RAG |
| 4 | **Environment issue** | Tool unavailable, permission | Setup steps, allowlist, perms |
| 5 | **Plan-execution gap** | Plan correct but action wrong | Validate plan, structured exec |
| 6 | **External failure** | API down, rate limit | Retry, circuit breaker |

---

## 3. Step 2: Create failure scenarios for analysis

### 3.1. Set up `.eval/failures/`

```bash
mkdir -p .eval/failures
```

### 3.2. Inject 5 failure scenarios

Create file `.eval/failures/scenarios.md`:

```markdown
# 5 Failure Scenarios for Root Cause Practice

## Scenario A — Reasoning error
The agent was tasked with "optimize the performance of the fibonacci function."
The agent implements memoization incorrectly for recursion: the cache key uses `String(n)` for every call, but the base case (n<=1) returns a different value for the same cache key → bug.

## Scenario B — Tool misuse
The agent uses `github.delete_branch` to "merge feature into main" instead of `github.merge_pull_request`. After running, the branch is deleted; code is lost.

## Scenario C — Context issue
The agent is asked "add rate limiting to the /login endpoint." The agent does not read the existing middleware file and writes a new middleware that conflicts with the existing one.

## Scenario D — Environment issue
The agent needs to install a private npm package from an artifact registry. The firewall blocks the URL because it is not in the allowlist. The workflow fails.

## Scenario E — Plan-execution gap
The plan is correct: "1. Read auth.js, 2. Add MFA logic, 3. Test." The agent executes step 1 OK, but in step 2 it modifies the wrong file `auth.test.js` (a test file); step 3 then passes the tests because... the tests were deleted.
```

### 3.3. Each scenario has an "evidence pack"

Create a folder for each scenario:

```bash
for i in A B C D E; do
  mkdir -p .eval/failures/scenario-$i
done
```

---

## 4. Step 3: Diagnostic Checklist

### 4.1. Create the template checklist

File `.eval/failures/diagnostic-template.md`:

```markdown
# Failure Diagnostic — Scenario [X]

## 1. Initial observation
- **What went wrong?** (1 sentence)
- **When detected?** (which step, which user action)
- **Severity?** (low/medium/high/critical)

## 2. Evidence gathered

### Logs reviewed
- [ ] Workflow run log
- [ ] Agent session log
- [ ] Plan file
- [ ] Tool-call log
- [ ] PR comments
- [ ] Audit log

### Key findings
- 
-
-

## 3. Root cause classification

Per Week 5 theory, classify:
- [ ] **Reasoning error** (logic flaw)
- [ ] **Tool misuse** (wrong tool/args)
- [ ] **Context issue** (missing/irrelevant info)
- [ ] **Environment issue** (perms, network)
- [ ] **Plan-execution gap** (plan vs action mismatch)
- [ ] **External failure** (3rd party)

Multiple categories? Note primary:
- Primary: ___
- Secondary: ___

## 4. Why analysis (5 Whys)

1. Why did X happen?
   → Because Y
2. Why did Y happen?
   → Because Z
3. Why Z?
   → ...
4. Why...?
   → ...
5. Why? (root)
   → 

## 5. Fix plan

### Immediate (within hours)
-

### Short-term (within days)
-

### Long-term (within weeks)
-

## 6. Tuning recommendations

Per the 5 tuning axes from Week 5:
- **Instructions:** 
- **Workflows:**
- **Constraints:**
- **Memory:**
- **Tool access:**

## 7. Prevention

How to prevent recurrence:
- Add to evaluation suite: ___
- Update agent profile: ___
- Add CI check: ___
- Update docs: ___
```

---

## 5. Step 4: Analyze Scenario A (Reasoning Error)

### 5.1. Set up evidence

File `.eval/failures/scenario-A/buggy-fib.js`:

```javascript
// Agent's buggy memoized fibonacci
const cache = {};

function fib(n) {
  const key = String(n);
  if (cache[key]) return cache[key];
  
  if (n <= 1) {
    return n;  // ⚠️ Bug: not caching base case
  }
  
  const result = fib(n - 1) + fib(n - 2);
  cache[key] = result;
  return result;
}

module.exports = { fib };
```

The test reveals: works for the first call but cache pollution between tests.

### 5.2. Diagnostic

File `.eval/failures/scenario-A/diagnostic.md`:

```markdown
# Failure Diagnostic — Scenario A: Reasoning Error

## 1. Initial observation
- **What went wrong?** The memoization implementation has a subtle bug: the base case is not cached but the cache lookup still hits intermediate state, causing flaky tests.
- **When detected?** Step 3 (run test) — first test passed, second test in the same run failed.
- **Severity?** Medium — wrong behavior but not a security issue.

## 2. Evidence

### Logs reviewed
- ✓ Workflow run log
- ✓ Plan file showed correct intent
- ✓ Tool-call log: agent wrote file once, ran test 3 times

### Key findings
- The plan was correct: "implement memoization for fib"
- The implementation does memoize, but the base case (n<=1) escapes cache write
- The cache is global module-level → tests pollute each other

## 3. Root cause: **Reasoning error**

Primary: Reasoning error — the agent did not fully reason through caching semantics
Secondary: None

## 4. 5 Whys

1. Why did the test fail intermittently?
   → Because cache state leaked between tests
2. Why?
   → Because the cache is module-global without reset
3. Why?
   → The agent assumed memoization = just cache the result; it did not consider the base case + isolation
4. Why?
   → No example in the prompt showed this pattern correctly
5. Why? (root)
   → The agent's reasoning oversimplified the problem. The prompt did not push for considering edge cases or test isolation.

## 5. Fix plan

### Immediate
- Revert the PR
- Cache the base case: `if (n <= 1) { cache[key] = n; return n; }`

### Short-term
- Add Jest `beforeEach` to reset the cache
- Or refactor to a closure pattern (no global cache)

### Long-term
- Update the agent prompt with examples of common reasoning pitfalls
- Add the failure pattern to the agent's training context

## 6. Tuning

- **Instructions:** Add to feature-implementer: "When implementing memoization, ensure: cache all return paths, consider test isolation"
- **Workflows:** Add a CI step to run tests multiple times to catch flakiness
- **Constraints:** None
- **Memory:** Add an entry to repo-knowledge: "Memoization patterns require explicit cache reset"
- **Tool access:** None

## 7. Prevention

- Add task 06 to the golden set: "Implement memoized fib with isolated tests"
- Update the prompt template to include reasoning checks
- Add a lint rule for module-level mutable state in algorithm files
```

---

## 6. Step 5: Analyze Scenario B (Tool Misuse)

File `.eval/failures/scenario-B/diagnostic.md`:

```markdown
# Failure Diagnostic — Scenario B: Tool Misuse

## 1. Initial observation
- The agent deleted the feature branch instead of merging the PR → code lost
- Detected: 5 minutes after the action; the user noticed the branch was missing
- Severity: HIGH — data loss

## 2. Evidence

- Tool-call log shows:
  ```
  Tool: github.delete_branch
  Args: { "branch": "feat/auth-mfa" }
  ```
- Plan stated: "merge PR into main"
- No `github.merge_pull_request` call

## 3. Root cause: **Tool misuse**

Primary: Tool misuse — wrong tool selected for the intent

## 4. 5 Whys

1. Why was code lost?
   → Branch deleted before merge
2. Why was the wrong tool called?
   → The agent confused "merge" with "delete after merge"
3. Why?
   → The tool name `delete_branch` is ambiguous in the agent's context
4. Why?
   → The agent's tool-name → semantic-action mapping is loose
5. Root: The agent did not validate that "delete_branch" matches the plan intent "merge"

## 5. Fix plan

### Immediate
- Restore branch from refs/heads (git reflog can recover within 30 days)
- ```bash
   git fetch origin
   git checkout -b feat/auth-mfa <last-good-sha>
   git push -u origin feat/auth-mfa
   ```

### Short-term
- Whitelist tools for the agent: remove `github.delete_branch` from defaults
- Require human approval for destructive tools

### Long-term
- Build a tool intent validator: the agent declares intent and the validator checks tool match

## 6. Tuning

- **Tool access:** Remove destructive tools from the default agent. Move them to a "destructive-ops" agent requiring explicit approval.
  ```yaml
  tools:
    # Removed: github.delete_branch, github.delete_file, github.force_push
    - github.create_pull_request
    - github.merge_pull_request   # explicit
  ```
- **Workflows:** Add a "no delete operations on protected branches" check in CI
- **Instructions:** Add to the prompt: "Before any destructive action (delete, force, drop), state intent and pause for confirmation"

## 7. Prevention
- Branch protection: ☑ "Allow deletions" = OFF for main, develop, release/*
- Add a destructive-tools blocklist at the org level
- Failure pattern added to the eval set
```

---

## 7. Step 6: Analyze Scenario C (Context Issue)

File `.eval/failures/scenario-C/diagnostic.md`:

```markdown
# Failure Diagnostic — Scenario C: Context Issue

## 1. Initial observation
- The agent wrote a new rate-limit middleware
- Conflicts with the existing express-rate-limit already installed
- Production saw double rate-limit headers and broken CORS

## 2. Evidence

- Plan: "Add rate limiting to /login endpoint"
- Agent did NOT call any tool to read existing middleware files
- New middleware in `src/middleware/rate-limit-new.js`
- Existing in `src/middleware/throttle.js` (different name)

## 3. Root cause: **Context issue**

Primary: Context issue — the agent missed an existing solution in the codebase

## 4. 5 Whys

1. Why double rate limiting?
   → Two middlewares were registered
2. Why two?
   → The agent did not see the existing one
3. Why?
   → The agent did not search the codebase for "rate", "throttle", "limit"
4. Why?
   → The plan did not include a "discover existing solutions" step
5. Root: The agent's process skips the reconnaissance phase

## 5. Fix plan

### Immediate
- Revert the agent's middleware addition
- Document existing throttle.js

### Short-term
- Update the agent profile to ALWAYS search before adding
- Add a "Discovery" phase to the plan template

## 6. Tuning

- **Instructions:** 
  ```
  Before implementing X, ALWAYS:
  1. Search codebase for similar functionality (grep for keywords)
  2. List existing patterns found
  3. Decide: extend existing OR add new (with justification)
  ```
- **Memory:** Add a convention: "Codebase has existing throttle middleware at src/middleware/throttle.js"
- **Workflows:** No change

## 7. Prevention
- Add to the golden set: a task that has an existing solution requiring discovery
- Enforce naming convention: all middleware in src/middleware/*.js
```

---

## 8. Step 7: Compare diagnostics across scenarios

### 8.1. Pattern matrix

Create file `.eval/failures/pattern-matrix.md`:

```markdown
# Failure Patterns Matrix

| Scenario | Primary cause | Secondary cause | Fix layer |
|---|---|---|---|
| A: Buggy memo | Reasoning | None | Prompt + examples |
| B: Delete branch | Tool misuse | Permissions too broad | Tool whitelist + branch protection |
| C: Conflicting middleware | Context | Plan template | Prompt + memory |
| D: Firewall block | Environment | None | Custom allowlist |
| E: Plan-execution gap | Plan validation | None | Add a validate step |

## Insights

1. **Most fixes happen at the prompt/profile level** — relatively easy to ship
2. **Tool misuse needs both prompt + permission narrowing** — defense in depth
3. **Context issues benefit from memory + discovery patterns**
4. **Environment issues need infra changes** (allowlist) — slower

## Recurring tuning axes
- Instructions: 4/5 scenarios
- Tool access: 2/5
- Memory: 2/5
- Workflows: 2/5
- Constraints: 1/5
```

---

## 9. Step 8: Action items consolidation

### 9.1. Create the action plan

File `.eval/failures/action-plan.md`:

```markdown
# Consolidated Action Plan from Failure Analysis

## Sprint 1 (immediate)

- [ ] Restore deleted branch (Scenario B impact)
- [ ] Revert buggy memoization PR (Scenario A)
- [ ] Revert conflicting middleware (Scenario C)

## Sprint 2 (next week)

- [ ] Update `feature-implementer.agent.md`:
  - Add discovery phase
  - Add reasoning self-check section
  - Add destructive-action confirmation rule
- [ ] Whitelist tools: remove `delete_*`, `force_*`
- [ ] Add memory entries for known patterns

## Sprint 3 (within month)

- [ ] Add 5 new tasks to the golden eval set covering these failures
- [ ] Implement a tool intent validator
- [ ] Set branch protection: "Allow deletions" = OFF for protected
- [ ] Document failure patterns in `.agent/playbook.md`

## Metrics to track

- Failure recurrence rate (should decrease)
- Time-to-detect for each category
- % failures sharing the same root cause as historical incidents
```

---

## 10. Validation Checklist

- [ ] 5 failure scenarios documented
- [ ] Diagnostic template created
- [ ] At least 3 scenarios have a complete diagnostic (A, B, C minimum)
- [ ] Each diagnostic includes a 5 Whys analysis
- [ ] Pattern matrix consolidates the insights
- [ ] Action plan divided into sprints
- [ ] Understand the differences across 6 root cause categories through practice
- [ ] (Optional) Add real failures encountered to the folder

---

## 11. Troubleshooting

### No real failure cases

- Inject failures deliberately: bad prompt, restricted permission, disabled firewall
- Use scenarios in this lab as fixtures
- Old PR logs from other projects

### Cannot classify a category

- Re-read Week 5 section 5.2 carefully
- Multiple categories? Choose the dominant one
- Discuss with the team if unclear

### 5 Whys cannot reach the root

- That is OK — sometimes the root is systemic (org culture, training gap)
- Documenting "I cannot dig further because ___" is itself valuable

---

## 12. Reflection questions

1. Why are 5 Whys more important than the first-level cause?
2. Pattern: many failures of the same category → systemic issue. How do you spot it?
3. The action plan is divided into sprints — why not fix everything immediately?
4. Defense in depth from failure analysis: in which scenarios is it most critical?
5. Eval set growing along with failure history — pros/cons?

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** Name the 6 root cause categories for agent failures.
**A:** 1 Reasoning error, 2 Tool misuse, 3 Context issue, 4 Environment issue, 5 Plan-execution gap, 6 External failure.

#flashcard
**Q:** What are the 5 tuning axes for fixing agent failures?
**A:** Instructions, Workflows, Constraints, Memory, Tool access.


## 13. Resources

- [5 Whys technique (Wikipedia)](https://en.wikipedia.org/wiki/Five_whys)
- [Postmortem culture (Google SRE book)](https://sre.google/sre-book/postmortem-culture/)
- [GitHub Copilot error analysis](https://learn.microsoft.com/en-us/training/modules/evaluate-error-analysis-tuning-agents/)

---

**Next:** Week 6, Lab 17 — Multi-agent workflow setup.

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-15-Evaluation-Harness|← Lab 15 Evaluation Harness]] |
| → Next lab | [[Lab-17-Multi-Agent-Workflow|Lab 17 Multi Agent Workflow →]] |
| 📖 Theory | [[Week-05-Memory-State-Evaluation]] |
| 🏠 Index | [[_INDEX]] |
