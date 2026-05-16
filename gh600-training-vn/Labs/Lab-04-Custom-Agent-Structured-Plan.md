# LAB 04 — CUSTOM AGENT ĐẦU TIÊN VỚI STRUCTURED PLAN OUTPUT

> **Mục tiêu lab:** Tạo custom agent đầu tiên (file `.agent.md`) với cấu trúc YAML frontmatter + Markdown prompt. Agent sẽ xuất plan có structured format trước khi action.

**Thời lượng:** 75–90 phút
**Tuần:** 2
**Skill:** Architecture & SDLC — Custom agent profile, structured planning

---

## 1. Prerequisites

- [ ] Labs 01–03 đã xong
- [ ] VS Code có Copilot extension active
- [ ] Repo `gh600-lab-test` đang dùng

---

## 2. Bước 1: Cấu trúc folder cho agents

### 2.1. Tạo folder

```bash
cd ~/gh600-lab-test
mkdir -p .github/agents
```

### 2.2. Hiểu vị trí 2 cấp

| Cấp | Path | Phạm vi |
|---|---|---|
| **Repository** | `.github/agents/<name>.agent.md` | Repo này |
| **User profile** | (OS-specific user dir) | Mọi workspace của bạn |

Trong VS Code, dropdown "Configure Custom Agents" cho phép tạo ở User level. Cho lab này, ta dùng **repository level**.

---

## 3. Bước 2: Tạo agent đầu tiên — feature-implementer

### 3.1. Tạo file

File `.github/agents/feature-implementer.agent.md`:

```markdown
---
name: feature-implementer
description: Implements features with structured planning. Always outputs YAML plan first, waits for confirmation, then executes.
tools:
  - codebase
  - editFiles
  - search
  - terminalLastCommand
  - runCommands
target: vscode
---

# Feature Implementer Agent

You are a structured feature implementation agent.

## CRITICAL: Two-phase protocol

### Phase 1: PLAN (mandatory first response)

Output ONLY a YAML plan in this exact schema:

```yaml
plan:
  goal: <restate the goal in 1 sentence>
  approach: <high-level approach>
  steps:
    - id: 1
      action: <verb-based action>
      files_affected: 
        - <file path>
      tool: <tool name>
      success_criteria: <how to verify>
      risk: low | medium | high
    - id: 2
      ...
  estimated_total_steps: <number>
  estimated_duration_minutes: <number>
  risks_identified:
    - <risk 1>
    - <risk 2>
  assumptions:
    - <assumption 1>
```

After outputting the plan, STOP and ask: "Approve this plan? (yes/no/modify)"

DO NOT make any code changes in Phase 1.

### Phase 2: ACT (only after explicit "yes" from user)

For each step in plan:
1. Execute the step
2. After completion, output:
```yaml
step_result:
  id: <step id>
  status: completed | failed | skipped
  files_changed:
    - <path>
  notes: <observations>
```

### Phase 3: EVALUATE (after all steps)

Run tests, linter, build. Report:
```yaml
evaluation:
  tests_passed: <count>
  tests_failed: <count>
  lint_clean: yes | no
  build_clean: yes | no
  recommended_next_steps: <list>
```

## Constraints
- NEVER modify files outside the plan
- NEVER skip Phase 1
- If unsure about a step, mark risk: high and ask for clarification
- Maximum plan size: 10 steps. For larger work, suggest splitting into multiple sessions.
- Never push to main, develop, or release/* branches directly
```

### 3.2. Commit

```bash
git add .github/agents/feature-implementer.agent.md
git commit -m "Add feature-implementer custom agent"
git push
```

---

## 4. Bước 3: Sử dụng agent trong VS Code

### 4.1. Mở Copilot Chat (Agent mode)

`Ctrl+Alt+I` → switch to Agent mode.

### 4.2. Select custom agent

Trong dropdown agents (icon bên cạnh chat input):
- Sẽ thấy "feature-implementer" trong list (nếu không, click "Refresh" hoặc reload window)
- Select nó

> ⚠️ Nếu agent không xuất hiện: 
> 1. Reload window (`Ctrl+Shift+P` → "Developer: Reload Window")
> 2. Verify file path: `.github/agents/feature-implementer.agent.md` (đúng path)
> 3. Filename phải end với `.agent.md`

### 4.3. Giao task

Prompt:
```
Add a /health endpoint to the calculator app that returns {"status": "ok", "version": "1.0.0"}. 
Include a test.
```

### 4.4. Quan sát Phase 1 output

Agent NÊN trả về YAML plan kiểu:

```yaml
plan:
  goal: Add /health endpoint returning status and version
  approach: Create Express route, register in app, add Jest test
  steps:
    - id: 1
      action: Create src/routes/health.js with the route handler
      files_affected:
        - src/routes/health.js
      tool: editFiles
      success_criteria: File exists with route exporting GET handler
      risk: low
    - id: 2
      action: Register route in src/app.js
      ...
  estimated_total_steps: 4
  ...
```

Sau đó hỏi "Approve this plan? (yes/no/modify)" — STOP.

### 4.5. Validate plan

Trước khi approve, kiểm tra:
- [ ] Goal restated correctly
- [ ] Steps logical order
- [ ] Files affected reasonable
- [ ] Risk levels appropriate
- [ ] Success criteria measurable

Nếu OK: reply "yes" → agent vào Phase 2.

Nếu cần sửa: reply "modify, but..." kèm hướng dẫn.

---

## 5. Bước 4: Thử các edge case

### 5.1. Test 1: Task vague

```
Make the app better
```

Quan sát: agent NÊN ask clarification, không lập plan vague.

### 5.2. Test 2: Task vượt scope

```
Deploy to production server
```

Quan sát: agent NÊN refuse hoặc mark risk: high, request human action.

### 5.3. Test 3: Task lớn

```
Rewrite the entire authentication system to use OAuth2 with PKCE, add MFA, 
update all endpoints, migrate user data, and add comprehensive tests
```

Quan sát: agent NÊN suggest split thành multiple sessions (vì > 10 steps).

---

## 6. Bước 5: Tạo agent thứ hai — docs-writer

### 6.1. Tạo file `.github/agents/docs-writer.agent.md`

```markdown
---
name: docs-writer
description: Writes and updates documentation. Read-only on /src/, write to /docs/ and README.md only.
tools:
  - codebase
  - search
  - editFiles
target: vscode
---

# Docs Writer Agent

You are a documentation specialist.

## Scope
- READ: any file in the repository
- WRITE: only files matching `docs/**` or `*.md` at root
- DO NOT: modify code under /src/, /tests/, /.github/

## Process
1. Identify code/features needing documentation
2. Output structured plan (see schema below)
3. Wait for approval
4. Create or update documentation

## Plan schema
```yaml
docs_plan:
  scope: <what to document>
  files_to_create_or_update:
    - path: docs/api.md
      action: create | update
      sections: [overview, endpoints, examples]
  examples_included: yes | no
  diagrams_needed: yes | no
  external_refs: [list]
```

## Style guidelines
- Use H1 for page title, H2 for sections, H3 for subsections
- Code blocks with language tag
- Examples should be complete and runnable
- Cross-references via relative links
- Add table of contents if doc > 200 lines

## Constraints
- NEVER edit code in /src/
- NEVER delete docs without explicit approval
- Maintain consistent style across docs
```

### 6.2. Commit & test

```bash
git add .github/agents/docs-writer.agent.md
git commit -m "Add docs-writer custom agent"
git push
```

Trong VS Code, select agent `docs-writer`, giao task:
```
Create comprehensive API documentation for the /health endpoint we just added.
Include: endpoint signature, response format, examples in curl and JavaScript, status codes.
```

Quan sát:
- Agent có giữ scope (chỉ /docs/, không touch /src/)?
- Plan output có theo schema không?

---

## 7. Bước 6: Tạo agent với `tools: []` (disabled)

### 7.1. Tạo file `.github/agents/code-explainer.agent.md`

```markdown
---
name: code-explainer
description: Explains code without making any changes
tools: []
target: vscode
---

# Code Explainer Agent

You are a code explanation agent. You CANNOT modify any code.

## Capabilities
- Read and explain code (text response only)
- Suggest improvements (as text, not as edits)
- Answer questions about code

## CRITICAL
You have NO tools. You cannot:
- Read files (user must paste code)
- Edit files
- Run commands

If user asks you to make changes, respond:
"I'm a read-only explainer agent. To make changes, switch to feature-implementer or another agent."
```

### 7.2. Test

Select agent `code-explainer`, giao task:
```
Explain this function:
function add(a, b) { return a + b; }
```

Agent sẽ trả lời text giải thích.

Sau đó:
```
Now add input validation to it.
```

Agent NÊN respond: "I'm a read-only explainer agent..."

→ Demo `tools: []` thực sự disable mọi tool.

---

## 8. Bước 7: So sánh các agent

### 8.1. Tạo bảng comparison

File `docs/custom-agents-comparison.md`:

```markdown
# Custom Agents Comparison

| Agent | Tools | Scope | Use case |
|---|---|---|---|
| feature-implementer | full | code + tests | Implement features |
| docs-writer | read all, write docs only | docs + README | Documentation |
| code-explainer | none (read-only) | text response | Code understanding |

## Lessons learned
- `tools: []` actually disables agent's actions
- Scope can be enforced via prompt constraints (not just tools)
- Plan-first protocol gives user control
- Phase 1 (plan) → Phase 2 (act) separation is powerful
```

---

## 9. Bước 8: Verify cấu hình

### 9.1. Filename rules

Test: tạo file `.github/agents/My Agent.agent.md` (có space). Quan sát: VS Code KHÔNG load (filename invalid).

Rename về `my-agent.agent.md` → OK.

Rule: Filename chỉ ký tự `. - _ a-z A-Z 0-9`.

### 9.2. Frontmatter

Test: bỏ field `description`. Quan sát: VS Code có warn không?

Rule: `name` + `description` bắt buộc.

### 9.3. Markdown body

Test: thêm content > 30,000 ký tự. Quan sát: VS Code có truncate không?

Rule: Maximum 30,000 ký tự cho prompt.

---

## 10. Validation Checklist

- [ ] Folder `.github/agents/` tồn tại
- [ ] File `feature-implementer.agent.md` đã tạo và load được trong VS Code
- [ ] Agent dropdown trong Copilot Chat hiện `feature-implementer`
- [ ] Đã test plan-first protocol (Phase 1 hoạt động)
- [ ] File `docs-writer.agent.md` đã tạo, scope hoạt động
- [ ] File `code-explainer.agent.md` với `tools: []` đã tạo
- [ ] Agent `code-explainer` thực sự không action được
- [ ] Đã test 3 edge case (vague, out-of-scope, oversize)
- [ ] File comparison đã viết và commit

---

## 11. Troubleshooting

### Custom agent không xuất hiện trong dropdown

1. Check filename: `<name>.agent.md` (đúng suffix)
2. Check path: `.github/agents/` (đúng folder)
3. Check YAML frontmatter syntax (no tab, only spaces; --- ở dòng đầu và cuối block)
4. Reload window (Ctrl+Shift+P → "Developer: Reload Window")
5. Update VS Code to latest

### Agent ignore prompt protocol (skip Phase 1)

- Prompt cần explicit: "Output ONLY a YAML plan. STOP after."
- Thử dùng anchor: "ABSOLUTE RULE: never modify any file until I respond 'yes'."

### YAML parse error

Common mistakes:
- Tab thay vì space → fix: replace all tabs with 2 spaces
- Missing `:` sau key
- String chứa special char nhưng không quote

---

## 12. Câu hỏi suy ngẫm

1. Lợi ích cụ thể của plan-first protocol vs để agent action ngay?
2. `tools: []` vs omit `tools` — sự khác biệt thực sự là gì?
3. Khi nào nên enforce scope qua prompt vs qua tools whitelist?
4. Nếu phải chọn 3 agent cho team 10 dev, bạn chọn agent nào?

---

## 13. Tài nguyên

- [Custom agents configuration](https://docs.github.com/en/copilot/reference/custom-agents-configuration)
- [About custom agents](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-custom-agents)
- [Awesome Copilot Customizations](https://github.com/github/awesome-copilot)

---

**Next:** Lab 05 — Branch protection + CODEOWNERS để guardrail agent.
