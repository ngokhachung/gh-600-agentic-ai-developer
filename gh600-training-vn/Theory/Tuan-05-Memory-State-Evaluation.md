# TUẦN 5 — MEMORY, STATE & EVALUATION

> **Mục tiêu tuần 5:** Master 2 nhóm kỹ năng: Memory/State (10-15%) và Evaluation/Error Analysis/Tuning (15-20%). Tổng gần 35% — cực kỳ quan trọng.

**Thời lượng:** 11 giờ (6h lý thuyết + 5h lab)
**Liên quan đến nhóm kỹ năng thi:** 
- **Skill 3 — Manage memory, state, and execution (10–15%)**
- **Skill 4 — Perform evaluation, error analysis, and tuning (15–20%)**

---

# PHẦN A: MEMORY & STATE (Skill 3)

## 1. Phân loại Memory

### 1.1. Short-term memory

**Định nghĩa:** Memory tồn tại trong **phạm vi 1 session/turn** của agent.

**Tính chất:**
- Tự động bị xóa khi session kết thúc
- Lưu context hiện tại của task: file đang đọc, tool call gần nhất
- Tốc độ truy cập nhanh
- Dung lượng giới hạn (context window)

**Khi nào dùng:**
- Variable trong quá trình giải quyết 1 task
- Trace context cho debugging trong session
- Hold partial result trước khi commit

### 1.2. Long-term memory

**Định nghĩa:** Memory persistent giữa các session.

**Tính chất:**
- Tồn tại qua nhiều session
- Cần explicit storage (file, DB, GitHub artifact)
- Có thể giữ patterns, preferences, learnings

**Khi nào dùng:**
- "Agent đã thử cách X cho project này — không work, đừng thử lại"
- User preferences: code style, testing framework ưa dùng
- Knowledge base: API quirks, internal conventions

### 1.3. External memory

**Định nghĩa:** Memory store ở external system (RAG vector DB, knowledge graph, MCP resources).

**Tính chất:**
- Dung lượng lớn, scale tốt
- Có thể share giữa nhiều agent
- Cần query trước khi dùng (không tự động trong context)

**Khi nào dùng:**
- Codebase quá lớn để bỏ hết vào context
- Document knowledge cần search semantic
- Shared knowledge giữa team agents

### 1.4. So sánh nhanh

| Tiêu chí | Short-term | Long-term | External |
|---|---|---|---|
| **Persistence** | Trong session | Giữa sessions | Vĩnh viễn (storage) |
| **Scope** | 1 task | Per-user/repo | Cross-agent/team |
| **Capacity** | Nhỏ (context window) | Medium | Lớn (TBs) |
| **Access pattern** | Tự động trong context | Load khi cần | Query (RAG/search) |
| **Cost** | Token cost | Storage + token | Storage + retrieval cost |

→ **Chiến lược tốt:** Kết hợp cả 3 loại. Short-term cho hiện tại, long-term cho preferences, external cho large knowledge base.

---

## 2. Memory Scoping

### 2.1. Vấn đề: Context Bloat

Nếu agent nhớ MỌI THỨ:
- Token cost tăng theo thời gian
- Latency tăng
- Context window quá tải → agent quên thông tin quan trọng
- Có thể dẫn tới irrelevant info gây confused decisions

→ Cần **scoping**: chỉ giữ thông tin liên quan đến task.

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
  retention_threshold: 0.7  # cosine similarity với current query
  max_entries: 50
```

**Scope by tag:**
```yaml
memory:
  scope: tagged
  tags: [security, current-sprint]
```

### 2.3. Memory pruning

Định kỳ xóa entries không cần:

| Trigger pruning | Action |
|---|---|
| Time-based (expired) | Delete entries > N days old |
| Size-based (> max) | LRU eviction |
| Relevance-based | Delete low-relevance after task done |
| Manual reset | User/admin trigger reset |

### 2.4. Memory expiration rules

```yaml
# Ví dụ rules trong custom agent config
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

## 3. State Persistence

### 3.1. Capture state thành artifact

**Pattern: Plan-as-Code**

```
.agent/
├── plans/
│   └── 2026-05-15-issue-42.yaml      # plan committed
├── state/
│   └── issue-42/
│       ├── checkpoint-01.json        # state sau step 1
│       ├── checkpoint-02.json        # state sau step 2
│       └── current.json              # latest
└── logs/
    └── issue-42/
        └── execution.jsonl           # tool call log
```

**Artifact structure:**

```yaml
# checkpoint-02.json
{
  "session_id": "abc123",
  "task_id": "ISSUE-42",
  "step_completed": 2,
  "total_steps": 7,
  "decisions": [
    {
      "step": 1,
      "decision": "Use middleware approach over rate-limiter library",
      "rationale": "Simpler integration with existing express setup",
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

Khi agent restart (vì runner timeout, fail, manual restart):

1. Load latest checkpoint
2. Skip completed steps
3. Re-validate state (file vẫn đúng như checkpoint?)
4. Continue từ next_step_id

```python
# Pseudo-code
def resume_agent(session_id):
    state = load_latest_checkpoint(session_id)
    
    # Validate
    if not validate_files_match(state.files_modified):
        raise StateDriftError("Files changed since last checkpoint")
    
    # Continue
    for step in plan.steps[state.next_step_id:]:
        execute_step(step)
        save_checkpoint(session_id, step)
```

### 3.3. Context Drift Detection

**Drift** = agent execution lệch khỏi original intent qua thời gian.

**Causes:**
- Long-running task, agent "forgets" original goal
- Context window quá tải, info quan trọng bị evict
- Intermediate decisions tích lũy lệch hướng

**Detection methods:**

| Method | Cách làm |
|---|---|
| **Goal re-check** | Mỗi N step, re-read goal, check tiến độ |
| **Plan diff** | So sánh hiện tại vs plan ban đầu |
| **Validation gate** | Kiểm tra hard constraints (files modified, scope) |
| **Human checkpoint** | Mỗi K step, request human confirmation |

**Correction:**

- Soft: prompt agent "remember the original goal is X"
- Medium: rollback last N step, replan
- Hard: terminate session, escalate human

### 3.4. Share state cross-tool/cross-environment

**Vấn đề:** Agent A chạy ở VS Code, agent B chạy ở GitHub Cloud Agent. Cách nào share state?

**Solutions:**

| Solution | Tooling |
|---|---|
| GitHub artifacts (`upload-artifact`) | Workflow-level sharing |
| Commit state vào repo (`.agent/state/`) | Persistent, versioned |
| External KV store (Redis, DynamoDB) | Real-time, low-latency |
| MCP server có resource | Standardized access |

**Prevent stale context:**
```yaml
# Mỗi state entry có TTL
state_entry:
  key: task-42-decisions
  value: {...}
  ttl_seconds: 86400  # 1 day
  last_updated: 2026-05-15T10:00:00Z
  version: 3
```

**Prevent conflicting context:**
- Versioning (CAS - compare and swap)
- Single-writer pattern: mỗi state key chỉ 1 agent được write
- Use locks cho critical state

---

# PHẦN B: EVALUATION, ERROR ANALYSIS & TUNING (Skill 4)

## 4. Success Criteria & Evaluation Signals

### 4.1. Define expected outcomes

Trước khi đánh giá, cần định nghĩa rõ "success".

**Template:**
```yaml
task: "Add rate limiting to /login endpoint"

success_criteria:
  functional:
    - "/login returns 429 after 100 req/min from same IP"
    - "Other endpoints unaffected"
    - "Rate limit reset behavior correct"
  
  non_functional:
    - "Response time < 50ms p99"
    - "No memory leak in 24h test"
    - "Test coverage > 80%"
  
  operational:
    - "PR includes test cases"
    - "Documentation updated"
    - "Security review passed"
```

### 4.2. Qualitative vs Quantitative signals

| Type | Examples | Source |
|---|---|---|
| **Quantitative** | Test pass rate, code coverage %, latency, scan finding count | Automated tools |
| **Qualitative** | Code readability, design appropriateness, naming quality | Human review |

→ Cần CẢ HAI. Không chỉ dựa vào auto-test.

### 4.3. Automated scanning tools làm evaluation signal

| Tool | Output | Use as signal |
|---|---|---|
| **CodeQL** | Security alerts | Block PR if HIGH severity |
| **Dependabot** | Vulnerable deps | Required check |
| **Secret scanning** | Hardcoded secrets | Block commit |
| **Trivy/Snyk** | Container vulns | CI gate |
| **ESLint/Prettier** | Lint/style issues | Auto-fix or comment |
| **Unit tests** | Pass/fail, coverage | Required check |
| **Integration tests** | End-to-end pass | Required for prod |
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

### 4.4. Align evaluation với development intent

**Quan trọng:** Evaluation phải đúng "thước đo" cho mục tiêu.

❌ **Sai:** Đánh giá agent generating UI bằng "lint pass rate" → có thể pass lint nhưng UX tệ.

✅ **Đúng:** Đánh giá theo intent:
- Code style → lint
- Security → scan tool
- UX → screenshot diff + human review
- Performance → benchmark
- Correctness → test cases + integration test

---

## 5. Error Analysis & Root Cause

### 5.1. Identify failure qua logs, plans, traces

**Sources to check khi agent fail:**

| Source | Tìm gì |
|---|---|
| **Workflow run log** | Step nào fail, stderr |
| **Agent session log** | Tool call nào fail, response |
| **Plan vs reality** | Step nào không khớp expected |
| **Artifact** | Output file, scan result |
| **PR comments** | Warning từ firewall, scan |
| **Audit log (Enterprise)** | Permission denied, policy block |

### 5.2. Root cause categories

| Category | Symptoms | Common fixes |
|---|---|---|
| **Reasoning error** | Agent ra quyết định sai logic, plan không hợp lý | Refine prompt, add examples, model upgrade |
| **Tool misuse** | Wrong tool, wrong args, wrong order | Tool documentation in prompt, schema validation |
| **Context issue** | Missing info, irrelevant info dominate | Better memory scoping, RAG retrieval |
| **Environment issue** | Tool unavailable, network block, permission denied | Setup steps, firewall allowlist, permissions |
| **Plan-execution gap** | Plan đúng nhưng action sai (vs ngược lại) | Validate plan, structured execution |
| **External failure** | API down, rate limit, dependency vuln | Retry, circuit breaker, fallback |

### 5.3. Diagnostic checklist

Khi agent fail, đi qua checklist:

```
☐ Read full error message (không skip)
☐ Check workflow log từ đầu đến cuối
☐ So sánh plan với actual action
☐ Check tool call: tool name, args, response
☐ Check permissions: GITHUB_TOKEN scopes, MCP allowlist
☐ Check network: firewall block warning trong PR body
☐ Check secrets: env var setup đúng chưa
☐ Check runner: ephemeral env reset đúng cách
☐ Check input: context window có bị quá tải không
☐ Classify root cause theo bảng trên
```

---

## 6. Tuning Agent

### 6.1. Tune instructions

Khi error pattern xuất hiện, sửa instructions:

**Before:**
```markdown
You are a code reviewer. Review the PR and post comments.
```

**After (sau analysis: agent post quá nhiều false positive):**
```markdown
You are a security-focused code reviewer.

## Process
1. Only flag issues with HIGH or CRITICAL severity
2. For each finding, verify:
   - Code path is reachable
   - User input flows into the vulnerable sink
   - No existing sanitization upstream
3. If unsure, mark as "needs human review" instead of "vulnerability"

## Format
- Severity: HIGH/CRITICAL
- CWE reference: required
- Suggested fix: required
- Reproduction steps: if exploitable
```

### 6.2. Tune workflows

- Thêm validate-plan step
- Thêm pre-execute test
- Tăng `retry max_attempts` cho transient failures
- Thêm timeout để tránh runaway
- Split workflow thành phases với gates

### 6.3. Tune constraints

```yaml
# Trước: agent free-form
tools: ["*"]

# Sau: scope chặt chẽ
tools:
  - github.get_file_contents
  - github.search_code
  - github.create_review
# Removed: create_or_update_file (over-eager edits gây regression)
```

### 6.4. Tune memory

- Giảm context size nếu thấy agent confused
- Tăng retention cho long-running task
- Add tagging để filter relevant memory
- Reset memory khi qua sprint mới

### 6.5. Tune tool access

| Vấn đề | Fix |
|---|---|
| Agent dùng nhầm tool | Comment trong prompt: "Use X, not Y" |
| Tool latency cao | Cache result, batch requests |
| Tool fail intermittent | Add retry decorator |
| Tool quá rộng quyền | Replace với tool scoped hơn |

---

## 7. Self-check cuối tuần 5

### Phần Memory & State

1. Phân biệt short-term, long-term, external memory. Khi nào dùng cái nào?
2. Vấn đề "context bloat" là gì? 3 cách scoping memory.
3. Pattern "checkpoint-resume" hoạt động thế nào?
4. Drift detection: 3 methods + 3 correction strategies.
5. Cross-environment state sharing: 4 solutions phổ biến + tradeoff.

### Phần Evaluation

6. Phân biệt quantitative vs qualitative evaluation signals. Cho 3 ví dụ mỗi loại.
7. "Align evaluation with development intent" — cho ví dụ sai và đúng.
8. 6 root cause categories khi agent fail. Cho 1 fix điển hình cho mỗi cái.
9. Diagnostic checklist khi debug agent: liệt kê 6 thứ phải check.
10. Tuning agent: 5 trục có thể tune (instructions, workflows, constraints, memory, tool access).

→ Đạt 8/10 = sẵn sàng tuần 6.

---

## 8. Tài nguyên đọc

1. **GitHub Docs:** [Manage Memory, State, and Execution — Copilot memory](https://docs.github.com/en/copilot/concepts/agents/copilot-memory)
2. **GitHub Docs:** [Implementation planner](https://docs.github.com/en/copilot/tutorials/customization-library/custom-agents/implementation-planner)
3. **GitHub Docs:** [Tracking GitHub Copilot's sessions](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/track-sessions)
4. **GitHub Docs:** [Code scanning with CodeQL](https://docs.github.com/en/code-security/code-scanning)

---

**Lab tuần 5:**
- Lab 14: Cấu hình custom agent với memory expiration rules
- Lab 15: Build evaluation harness (chạy agent trên 5 task mẫu)
- Lab 16: Phân tích log của 1 failure case → classify root cause
