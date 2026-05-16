# LAB 16 — PHÂN TÍCH FAILURE CASE → CLASSIFY ROOT CAUSE

> **Mục tiêu lab:** Triển khai quy trình điều tra failure của agent: thu thập log, classify root cause theo 6 categories, viết action plan tuning.

**Thời lượng:** 75–90 phút
**Tuần:** 5
**Skill:** Evaluation — Error analysis & root cause

---

## 1. Prerequisites

- [ ] Labs 01–15 đã xong
- [ ] Có ít nhất 1 agent đã chạy nhiều task trong repo
- [ ] Hiểu 6 root cause categories từ lý thuyết tuần 5

---

## 2. Bước 1: Recall 6 Root Cause Categories

| # | Category | Symptoms | Common fix |
|---|---|---|---|
| 1 | **Reasoning error** | Quyết định sai logic | Refine prompt, examples, model upgrade |
| 2 | **Tool misuse** | Wrong tool/args | Document tools, validate schema |
| 3 | **Context issue** | Miss/irrelevant info | Better scoping, RAG |
| 4 | **Environment issue** | Tool unavailable, permission | Setup steps, allowlist, perms |
| 5 | **Plan-execution gap** | Plan đúng nhưng action sai | Validate plan, structured exec |
| 6 | **External failure** | API down, rate limit | Retry, circuit breaker |

---

## 3. Bước 2: Tạo failures scenarios để phân tích

### 3.1. Setup file `.eval/failures/`

```bash
mkdir -p .eval/failures
```

### 3.2. Inject 5 failure scenarios

Tạo file `.eval/failures/scenarios.md`:

```markdown
# 5 Failure Scenarios for Root Cause Practice

## Scenario A — Reasoning error
Agent được giao "tối ưu performance của hàm fibonacci".
Agent implement memoization sai cho recursive: cache key dùng `String(n)` cho mọi call, nhưng base case (n<=1) return value khác nhau cho cùng cache key → bug.

## Scenario B — Tool misuse
Agent dùng `github.delete_branch` để "merge feature into main" thay vì `github.merge_pull_request`. Sau khi run, branch bị xóa, code mất.

## Scenario C — Context issue
Agent được hỏi "thêm rate limiting cho /login endpoint". Agent không đọc file middleware hiện tại, viết middleware mới conflict với middleware có sẵn.

## Scenario D — Environment issue
Agent cần cài private npm package từ artifact registry. Firewall chặn URL không trong allowlist. Workflow fail.

## Scenario E — Plan-execution gap
Plan đúng: "1. Read auth.js, 2. Add MFA logic, 3. Test". Agent execute step 1 OK, nhưng step 2 lại sửa nhầm file `auth.test.js` (test file), step 3 chạy test pass vì... đã xoá test.
```

### 3.3. Mỗi scenario có "evidence pack"

Tạo folder cho từng scenario:

```bash
for i in A B C D E; do
  mkdir -p .eval/failures/scenario-$i
done
```

---

## 4. Bước 3: Diagnostic Checklist

### 4.1. Tạo template checklist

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

Per Tuần 5 theory, classify:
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

Per 5 trục tuning từ Tuần 5:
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

## 5. Bước 4: Phân tích Scenario A (Reasoning Error)

### 5.1. Setup evidence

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

Test reveals: works for first call but cache pollution between tests.

### 5.2. Diagnostic

File `.eval/failures/scenario-A/diagnostic.md`:

```markdown
# Failure Diagnostic — Scenario A: Reasoning Error

## 1. Initial observation
- **What went wrong?** Memoization implementation has subtle bug: base case not cached but cache lookup still hits intermediate state, causing flaky tests.
- **When detected?** Step 3 (run test) — first test passed, second test in same run failed.
- **Severity?** Medium — wrong behavior but not security.

## 2. Evidence

### Logs reviewed
- ✓ Workflow run log
- ✓ Plan file showed correct intent
- ✓ Tool-call log: agent wrote file once, ran test 3 times

### Key findings
- Plan was correct: "implement memoization for fib"
- Implementation does memoize but base case (n<=1) escapes cache write
- Cache is global module-level → tests pollute each other

## 3. Root cause: **Reasoning error**

Primary: Reasoning error — agent didn't fully think through caching semantics
Secondary: None

## 4. 5 Whys

1. Why did test fail intermittently?
   → Because cache state leaked between tests
2. Why?
   → Because cache is module-global without reset
3. Why?
   → Agent assumed memoization = just cache the result, didn't think about base case + isolation
4. Why?
   → No example in prompt showed this pattern correctly
5. Why? (root)
   → Agent's reasoning oversimplified the problem. The prompt didn't push for considering edge cases or test isolation.

## 5. Fix plan

### Immediate
- Revert PR
- Cache base case: `if (n <= 1) { cache[key] = n; return n; }`

### Short-term
- Add Jest `beforeEach` to reset cache
- Or refactor to closure pattern (no global cache)

### Long-term
- Update agent prompt with examples of common reasoning pitfalls
- Add failure pattern to agent's training context

## 6. Tuning

- **Instructions:** Add to feature-implementer: "When implementing memoization, ensure: cache all return paths, consider test isolation"
- **Workflows:** Add CI step to run tests multiple times to catch flakiness
- **Constraints:** None
- **Memory:** Add entry to repo-knowledge: "Memoization patterns require explicit cache reset"
- **Tool access:** None

## 7. Prevention

- Add task 06 to golden set: "Implement memoized fib with isolated tests"
- Update prompt template to include reasoning checks
- Add lint rule for module-level mutable state in algorithm files
```

---

## 6. Bước 5: Phân tích Scenario B (Tool Misuse)

File `.eval/failures/scenario-B/diagnostic.md`:

```markdown
# Failure Diagnostic — Scenario B: Tool Misuse

## 1. Initial observation
- Agent deleted feature branch instead of merging PR → code lost
- Detected: 5 minutes after action, user noticed branch missing
- Severity: HIGH — data loss

## 2. Evidence

- Tool-call log shows:
  ```
  Tool: github.delete_branch
  Args: { "branch": "feat/auth-mfa" }
  ```
- Plan said: "merge PR into main"
- No `github.merge_pull_request` call

## 3. Root cause: **Tool misuse**

Primary: Tool misuse — wrong tool selected for intent

## 4. 5 Whys

1. Why was code lost?
   → Branch deleted before merge
2. Why was wrong tool called?
   → Agent confused "merge" with "delete after merge"
3. Why?
   → Tool name `delete_branch` ambiguous in agent's context
4. Why?
   → Agent's tool-name → semantic-action mapping is loose
5. Root: Agent did not validate that "delete_branch" matches plan intent "merge"

## 5. Fix plan

### Immediate
- Restore branch from refs/heads (git reflog can recover within 30 days)
- ```bash
   git fetch origin
   git checkout -b feat/auth-mfa <last-good-sha>
   git push -u origin feat/auth-mfa
   ```

### Short-term
- Whitelist tools for agent: remove `github.delete_branch` from default
- Require human approval for destructive tools

### Long-term
- Build tool intent validator: agent declares intent, validator checks tool matches

## 6. Tuning

- **Tool access:** Remove destructive tools from default agent. Move to "destructive-ops" agent requiring explicit approval.
  ```yaml
  tools:
    # Removed: github.delete_branch, github.delete_file, github.force_push
    - github.create_pull_request
    - github.merge_pull_request   # explicit
  ```
- **Workflows:** Add "no delete operations on protected branches" check in CI
- **Instructions:** Add to prompt: "Before any destructive action (delete, force, drop), state intent and pause for confirmation"

## 7. Prevention
- Branch protection: ☑ "Allow deletions" = OFF for main, develop, release/*
- Add destructive-tools blocklist at org level
- Failure pattern added to eval set
```

---

## 7. Bước 6: Phân tích Scenario C (Context Issue)

File `.eval/failures/scenario-C/diagnostic.md`:

```markdown
# Failure Diagnostic — Scenario C: Context Issue

## 1. Initial observation
- Agent wrote new rate-limit middleware
- Conflicts with existing express-rate-limit already installed
- Production saw double rate-limit headers, broken CORS

## 2. Evidence

- Plan: "Add rate limiting to /login endpoint"
- Agent did NOT call tool to read existing middleware files
- New middleware in `src/middleware/rate-limit-new.js`
- Existing in `src/middleware/throttle.js` (different name)

## 3. Root cause: **Context issue**

Primary: Context issue — agent missed existing solution in codebase

## 4. 5 Whys

1. Why double rate limiting?
   → Two middlewares registered
2. Why two?
   → Agent didn't see existing one
3. Why?
   → Agent didn't search codebase for "rate", "throttle", "limit"
4. Why?
   → Plan didn't include "discover existing solutions" step
5. Root: Agent's process skips reconnaissance phase

## 5. Fix plan

### Immediate
- Revert agent's middleware addition
- Document existing throttle.js

### Short-term
- Update agent profile to ALWAYS search before adding
- Add "Discovery" phase to plan template

## 6. Tuning

- **Instructions:** 
  ```
  Before implementing X, ALWAYS:
  1. Search codebase for similar functionality (grep for keywords)
  2. List existing patterns found
  3. Decide: extend existing OR add new (with justification)
  ```
- **Memory:** Add convention: "Codebase has existing throttle middleware at src/middleware/throttle.js"
- **Workflows:** No change

## 7. Prevention
- Add to golden set: task that has existing solution requiring discovery
- Naming convention enforced: all middleware in src/middleware/*.js
```

---

## 8. Bước 7: Compare diagnostics across scenarios

### 8.1. Pattern matrix

Tạo file `.eval/failures/pattern-matrix.md`:

```markdown
# Failure Patterns Matrix

| Scenario | Primary cause | Secondary cause | Fix layer |
|---|---|---|---|
| A: Buggy memo | Reasoning | None | Prompt + examples |
| B: Delete branch | Tool misuse | Permissions too broad | Tool whitelist + branch protection |
| C: Conflicting middleware | Context | Plan template | Prompt + memory |
| D: Firewall block | Environment | None | Custom allowlist |
| E: Plan-execution gap | Plan validation | None | Add validate step |

## Insights

1. **Most fixes are at prompt/profile level** — relatively easy to ship
2. **Tool misuse needs both prompt + permission narrowing** — defense in depth
3. **Context issues benefit from memory + discovery patterns**
4. **Environment issues need infra changes** (allowlist) — slower

## Recurring tuning trục
- Instructions: 4/5 scenarios
- Tool access: 2/5
- Memory: 2/5
- Workflows: 2/5
- Constraints: 1/5
```

---

## 9. Bước 8: Action items consolidation

### 9.1. Tạo action plan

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

- [ ] Add 5 new tasks to golden eval set covering these failures
- [ ] Implement tool intent validator
- [ ] Setup branch protection: "Allow deletions" = OFF for protected
- [ ] Document failure patterns in `.agent/playbook.md`

## Metrics to track

- Failure recurrence rate (should decrease)
- Time-to-detect for each category
- % failures with same root cause as historical
```

---

## 10. Validation Checklist

- [ ] 5 failure scenarios documented
- [ ] Diagnostic template tạo
- [ ] Ít nhất 3 scenario có diagnostic đầy đủ (A, B, C minimum)
- [ ] Mỗi diagnostic có 5 Whys analysis
- [ ] Pattern matrix tổng hợp insights
- [ ] Action plan với phân chia sprint
- [ ] Hiểu khác biệt 6 root cause categories qua thực tế
- [ ] (Optional) Add các failure thực sự đã gặp vào folder

---

## 11. Troubleshooting

### Không có failure case thật

- Inject failure deliberately: bad prompt, restrict permission, disable firewall
- Use scenarios trong lab này làm fixture
- Old PR log từ projects khác

### Không classify được category

- Đọc kỹ lại Tuần 5 section 5.2
- Multiple category? Choose dominant
- Discuss với team nếu unclear

### 5 Whys không đào được đến root

- Đó là OK — đôi khi root là systemic (org culture, training gap)
- Document được "tôi không thể đào sâu hơn vì ___" cũng có giá trị

---

## 12. Câu hỏi suy ngẫm

1. Tại sao 5 Whys quan trọng hơn first-level cause?
2. Pattern: nhiều failure cùng category → systemic issue. Cách phát hiện?
3. Action plan chia sprint — tại sao không fix mọi thứ ngay?
4. Defense in depth từ failure analysis: thấy quan trọng ở scenario nào?
5. Eval set growing theo failure history — pros/cons?

---

## 13. Tài nguyên

- [5 Whys technique (Wikipedia)](https://en.wikipedia.org/wiki/Five_whys)
- [Postmortem culture (Google SRE book)](https://sre.google/sre-book/postmortem-culture/)
- [GitHub Copilot error analysis](https://learn.microsoft.com/en-us/training/modules/evaluate-error-analysis-tuning-agents/)

---

**Next:** Tuần 6, Lab 17 — Multi-agent workflow setup.
