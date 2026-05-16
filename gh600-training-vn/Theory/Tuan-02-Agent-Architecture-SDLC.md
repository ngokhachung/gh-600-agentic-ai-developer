# TUẦN 2 — AGENT ARCHITECTURE & SDLC INTEGRATION

> **Mục tiêu tuần 2:** Master nhóm kỹ năng số 1 của kỳ thi — thiết kế kiến trúc agent đúng chuẩn, tích hợp vào SDLC, tách biệt planning/reasoning/action, và cấu hình observability.

**Thời lượng:** 10–12 giờ (6h lý thuyết + 4–6h lab)
**Liên quan đến nhóm kỹ năng thi:** **Skill 1 — Prepare agent architecture and SDLC processes (15–20%)**
**Module Microsoft Learn chính:** [Designing Agent Architecture and SDLC Integration](https://learn.microsoft.com/en-us/training/modules/design-agent-architecture-integration/)

---

## 1. Tích hợp Agent vào SDLC

### 1.1. Các giai đoạn SDLC mà agent tham gia

```
Issue/Spec   ──▶  Design  ──▶  Code  ──▶  Review  ──▶  CI/Test  ──▶  Deploy  ──▶  Monitor
   │             │           │          │           │             │            │
   ▼             ▼           ▼          ▼           ▼             ▼            ▼
[Planner    [Architect  [Coding    [Review    [Test agent  [Deploy     [Triage
 agent]      agent]      agent]     agent]     / Security    agent]      agent]
                                              scanner]
```

### 1.2. Xác định BƯỚC NÀO agent nên làm

> 📌 **Câu hỏi quan trọng:** Không phải mọi bước đều phù hợp cho agent.

**Phù hợp cho agent (low-risk, repetitive, có spec rõ):**
- ✅ Viết unit test cho hàm đã có
- ✅ Update documentation theo code mới
- ✅ Refactor đổi tên biến, format code
- ✅ Triage issue (gắn label, assign)
- ✅ Dependency update theo Dependabot
- ✅ Generate boilerplate code
- ✅ Review PR cho lỗi style/formatting

**KHÔNG phù hợp cho full-auto agent (high-risk):**
- 🚫 Thay đổi schema database production
- 🚫 Rotate production secrets
- 🚫 Merge PR vào main branch
- 🚫 Approve security policy changes
- 🚫 Deploy lên production
- 🚫 Thay đổi access permissions của team

→ Với high-risk, dùng pattern **agent đề xuất → human approve → agent execute**.

### 1.3. Định nghĩa Input/Output/Success criteria

Mỗi agent phải có **contract** rõ ràng:

```yaml
# Ví dụ contract cho một review agent
input:
  - type: pull_request
  - required: changed_files, PR description
  - optional: linked_issue, comments

output:
  - PR comment với danh sách issues tìm thấy
  - Sửa code suggestion (suggestion blocks)
  - Label: "needs-changes" hoặc "lgtm-by-agent"

success_criteria:
  - Comment được post trong < 5 phút
  - 0 false positive về security
  - Cover ít nhất 80% changed lines
  - Không bao giờ approve PR (chỉ comment)
```

→ Câu thi hay test: "Cần định nghĩa gì trước khi triển khai agent?" → I/O/Success criteria.

---

## 2. Anti-patterns thường gặp

> 🚫 Các pattern này hay là **đáp án sai trá hình hấp dẫn** trong kỳ thi.

### 2.1. Anti-pattern 1: "Big-bang agent"

❌ Một agent làm mọi việc (review + test + deploy + monitor).

**Vấn đề:**
- Khó debug khi lỗi xảy ra
- Permissions phải rộng → vi phạm least-privilege
- Memory dễ bị bloat
- Khó scale

✅ **Fix:** Phân rã thành nhiều agent nhỏ, mỗi agent một trách nhiệm rõ (single responsibility).

### 2.2. Anti-pattern 2: "Execute before plan validation"

❌ Agent vừa lập plan vừa execute ngay lập tức, không có khoảng nghỉ để validate.

**Vấn đề:**
- Plan sai → action sai → khó rollback
- Mất cơ hội human review

✅ **Fix:** Cấu hình agent **xuất plan trước**, dừng lại, validate (auto hoặc human), rồi mới execute.

### 2.3. Anti-pattern 3: "Hidden actions"

❌ Agent thực hiện action không log lại, không tạo artifact.

**Vấn đề:**
- Không trace được khi có sự cố
- Vi phạm compliance

✅ **Fix:** Mọi action phải produce inspectable artifact (log, plan file, scan report).

### 2.4. Anti-pattern 4: "Approval everywhere"

❌ Mọi action dù nhỏ đều cần human approve.

**Vấn đề:**
- Velocity giảm thê thảm
- Developer kiệt sức vì approve liên tục
- Cuối cùng dẫn tới "rubber-stamp approval" (approve mù)

✅ **Fix:** **Right-size human intervention** — chỉ approve actions có risk thực sự.

### 2.5. Anti-pattern 5: "Trust untrusted input"

❌ Agent đọc comment từ external contributor, làm theo lệnh trong đó.

**Vấn đề:**
- Prompt injection attack
- Có thể bị lừa exfiltrate secret

✅ **Fix:** Treat all external input as untrusted. Có guardrail để agent không thực thi lệnh từ comment/issue body của outsider.

---

## 3. Tách biệt PLANNING / REASONING / ACTION

Đây là **một trong những concept quan trọng nhất** của kỳ thi.

### 3.1. Vì sao phải tách biệt?

| Giai đoạn | Mục đích | Output |
|---|---|---|
| **Planning** | Phân rã task | Structured plan (YAML/JSON/Markdown) |
| **Reasoning** | Phân tích, ra quyết định trong từng step | Decision log, justification |
| **Action** | Thực thi (gọi tool, sửa file) | Side effects (commit, PR, file) |

**Lợi ích khi tách:**
- Plan có thể được review/validate trước khi action xảy ra
- Reasoning có thể được audit để debug
- Action có thể được scope permission chặt chẽ

### 3.2. Configure agent xuất structured plan

Trong file `.agent.md`, instruct agent:

```markdown
---
name: feature-implementer
description: Implement features with structured planning
tools:
  - read_file
  - write_file
  - run_terminal
---

You are a feature implementation agent. Follow this protocol:

## Phase 1: PLAN (mandatory)
Output a YAML plan with this schema:
```yaml
plan:
  goal: <restate the goal>
  steps:
    - id: 1
      action: <what to do>
      files_affected: [list]
      tool: <which tool>
      risk: low|medium|high
      success_criteria: <how to verify>
  estimated_duration: <minutes>
  risks_identified: [list]
```
STOP after outputting the plan. Wait for human approval before Phase 2.

## Phase 2: ACT (only after approval)
Execute each step in order. After each step, output:
```yaml
step_result:
  id: <step id>
  status: completed|failed|skipped
  artifact: <file/log reference>
```

## Phase 3: EVALUATE
Run tests, lint, scan. Report results.
```

### 3.3. Validate plan trước khi execute

**3 cách validate plan:**

1. **Human validation:** Plan post lên PR comment, reviewer phê duyệt.
2. **Automated validation:** Một agent khác (validator agent) đọc plan, check schema + business rules.
3. **Policy validation:** Plan phải pass policy check (vd: không được modify `.github/workflows/`).

→ Câu thi: "Cách an toàn nhất để cho phép agent thực thi plan là gì?" → **Validate plan trước, action chỉ chạy sau khi validate pass.**

### 3.4. Prevent action until plan approved

Kỹ thuật phổ biến:

**Option A: Plan file as gate**
```yaml
# Workflow: chỉ chạy action job nếu plan.yaml exists & valid
jobs:
  validate-plan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Check plan exists
        run: test -f plan/plan.yaml
      - name: Validate plan schema
        run: yamllint plan/plan.yaml
  
  execute-plan:
    needs: validate-plan
    if: success()
    runs-on: ubuntu-latest
    steps:
      - name: Run agent action
        run: # only after plan approved
```

**Option B: Two-PR pattern**
1. PR đầu chứa plan.yaml → human approve & merge
2. PR thứ hai chứa code changes thực hiện plan

---

## 4. Observability & Control cho Autonomous Agent

### 4.1. 3 trục autonomy

```
        Low autonomy ◀────────────────▶ High autonomy
        
[Suggest only]  [Human-in-loop]  [Human-on-loop]  [Full auto]
     │                │                │                │
  Comment        Approve mỗi      Notify, có thể     Chạy hoàn toàn
  gợi ý          critical action   intervene        tự động (chỉ
                                                    cho low-risk)
```

**Right-sizing:** Action càng nhiều risk → autonomy càng thấp.

### 4.2. Configure inspectable artifacts

Agent phải produce artifact ở các tier sau:

| Tier | Artifact | Lưu ở đâu |
|---|---|---|
| **Plan** | plan.yaml | PR description + workflow artifact |
| **Execution log** | step-by-step log | GitHub Actions log + artifact |
| **Output** | code diff, generated files | Branch + commit history |
| **Evaluation** | test results, scan reports | Status checks + artifacts |
| **Decision rationale** | why agent chose option X | Comment hoặc log file |

→ Đặt mục tiêu: bất kỳ ai mở PR cũng có thể trace được "agent đã làm gì, tại sao".

### 4.3. Human intervention without slowing delivery

Pattern hay dùng:

**Pattern 1: Tiered approval**
- Low-risk action (format code, fix typo): tự auto-merge sau khi CI pass
- Medium-risk (logic change in non-critical path): cần 1 human reviewer
- High-risk (security, payment, auth): cần 2 reviewers + CODEOWNERS

**Pattern 2: Async review**
- Agent tạo draft PR
- Auto request review từ CODEOWNERS
- Notification qua Slack/Teams
- Reviewer approve/request changes khi rảnh (không block agent)

**Pattern 3: Batch approval**
- Agent gom nhiều micro-change thành 1 PR
- Human review 1 lần thay vì review từng commit

---

## 5. Custom Agent Profile — Cấu trúc chuẩn

File `.github/agents/<name>.agent.md` có YAML frontmatter + Markdown prompt:

```markdown
---
name: security-reviewer
description: Reviews PRs for security issues without modifying code
tools:
  - read_file
  - github_pr_comment
  - codeql_search
mcp-servers:
  - github
  - microsoft-learn
model: gpt-4o          # optional, IDE only
target: vscode         # optional: vscode | github-copilot | omit for both
---

# Security Reviewer Agent

You are a security-focused code reviewer.

## Scope
- Only analyze code changes in pull requests
- Never modify code directly
- Post findings as PR review comments

## Process
1. List changed files
2. For each file, scan for: SQL injection, XSS, hardcoded secrets, unsafe deserialization
3. For each finding, post a review comment with:
   - Severity (High/Medium/Low)
   - Vulnerable line(s)
   - Suggested fix
   - OWASP/CWE reference

## Constraints
- Maximum 30,000 characters in this prompt
- Do not approve PRs — only comment
- If unsure, mark as "needs human review"
```

**Các property quan trọng:**

| Property | Bắt buộc? | Mô tả |
|---|---|---|
| `name` | ✅ | Tên hiển thị trong dropdown |
| `description` | ✅ | Mô tả ngắn |
| `tools` | ❌ | Whitelist tools. `[]` = tắt hết. Omit = dùng default. |
| `mcp-servers` | ❌ | MCP servers agent này được dùng |
| `model` | ❌ | Model dùng (IDE only — VS Code, JetBrains, Eclipse, Xcode) |
| `target` | ❌ | `vscode` hoặc `github-copilot` — scope nơi dùng |

**Filename rules:**
- Chỉ ký tự: `. - _ a-z A-Z 0-9`
- Ví dụ: `security-reviewer.agent.md`, `test_writer.agent.md`

**Vị trí lưu:**
- **Repository:** `.github/agents/<name>.agent.md` — dùng được trong repo này
- **User profile (IDE):** dùng được trên mọi workspace của bạn

---

## 6. Boundaries giữa Plan, Reason, Action — Pattern cụ thể

### 6.1. Pattern Planner-Executor (recommended)

```
┌──────────────┐         ┌──────────────┐
│              │  plan   │              │
│   PLANNER    │ ──────▶ │   HUMAN      │
│   AGENT      │ ◀────── │   REVIEWER   │
│              │ approve │              │
└──────────────┘         └──────────────┘
       │
       │ approved plan
       ▼
┌──────────────┐
│  EXECUTOR    │
│  AGENT       │
└──────────────┘
```

- **Planner agent:** read-only quyền, chỉ phân tích và đề xuất plan.
- **Executor agent:** quyền write, nhưng chỉ chạy theo plan đã approved.

### 6.2. Pattern Plan-as-Code

Plan được commit như một file YAML/JSON vào repo:
```
.agent-plans/
  └── ISSUE-123-add-rate-limiting.yaml
```

Lợi ích:
- Plan được version control
- Reviewer review plan như review code (qua PR)
- Có audit trail rõ ràng

### 6.3. Pattern Checkpoint-Resume

Cho task dài, chia thành checkpoint:
- Sau mỗi N step, lưu state vào artifact
- Nếu agent fail, resume từ checkpoint cuối thay vì làm lại

---

## 7. Câu hỏi mẫu — Self-check

### Câu 1
**Bạn cần triển khai agent để review PR. Bước **ĐẦU TIÊN** nên làm là gì?**

A. Cấp full permissions cho agent
B. Định nghĩa input/output/success criteria
C. Cho agent chạy thử trên main branch
D. Cấu hình agent để auto-approve PR

→ **Đáp án: B.** Không thể thiết kế gì đúng nếu chưa rõ contract.

### Câu 2
**Anti-pattern nào sau đây vi phạm nguyên tắc "separation of planning and action"?**

A. Agent xuất plan dạng YAML
B. Agent dừng lại chờ human approve plan
C. Agent vừa lập plan vừa execute trong cùng một step
D. Plan được commit như file trong repo

→ **Đáp án: C.**

### Câu 3
**Cách tốt nhất để cho phép agent thực hiện autonomous action mà vẫn an toàn?**

A. Cấp admin permissions cho agent
B. Cho agent merge trực tiếp vào main
C. Right-size autonomy theo risk + produce inspectable artifacts
D. Tắt tất cả branch protection

→ **Đáp án: C.**

---

## 8. Lưu ý đặc biệt cho kỳ thi

Câu hỏi nhóm này hay dùng các keyword:
- "MOST appropriate first step"
- "BEST way to integrate agent"
- "Which of these is an anti-pattern"
- "How to balance autonomy and safety"

**Mẹo:** Nếu thấy đáp án có "full access", "skip review", "merge directly", "execute without plan" — thường là SAI.

---

## 9. Tài nguyên đọc

1. **Microsoft Learn:** [Designing Agent Architecture and SDLC Integration](https://learn.microsoft.com/en-us/training/modules/design-agent-architecture-integration/)
2. **GitHub Docs:** [Prepare for custom agents](https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-for-organization/prepare-for-custom-agents)
3. **GitHub Docs:** [About custom agents](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-custom-agents)
4. **GitHub Docs:** [Custom agents configuration](https://docs.github.com/en/copilot/reference/custom-agents-configuration)
5. **GitHub Docs:** [Implementation planner tutorial](https://docs.github.com/en/copilot/tutorials/customization-library/custom-agents/implementation-planner)
6. **GitHub Docs:** [Your first custom agent](https://docs.github.com/en/copilot/tutorials/customization-library/custom-agents/your-first-custom-agent)

---

## 10. Self-check cuối tuần 2

1. Liệt kê 5 bước SDLC mà agent phù hợp tham gia + 3 bước KHÔNG nên giao full-auto cho agent.
2. Mô tả 5 anti-patterns chính khi thiết kế agent.
3. Tại sao phải tách Plan / Reason / Action? Cho 2 lợi ích cụ thể.
4. Vẽ pattern Planner-Executor + giải thích vai trò mỗi agent.
5. File `.agent.md` có những property nào? Property `tools: []` nghĩa là gì?
6. Right-sizing autonomy là gì? Cho 1 ví dụ tiered approval.
7. "Plan-as-Code" pattern là gì? Lợi ích?

→ Đạt 6/7 = sẵn sàng cho tuần 3 (MCP).

---

**Lab tuần 2:**
- Lab 04: Tạo custom agent đầu tiên với structured plan output
- Lab 05: Setup branch protection + CODEOWNERS để guardrail agent
- Lab 06: Configure observability — artifact cho mỗi agent action
