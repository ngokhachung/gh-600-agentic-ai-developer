# TUẦN 4 — TOOL PERMISSIONS, CI INTEGRATION & SAFE EXECUTION

> **Mục tiêu tuần 4:** Hoàn thiện nhóm kỹ năng số 2 (Tool Use & Environment Interaction). Tập trung vào permissions, CI workflow, repository/branch scope, và error handling (retry/rollback/escalation).

**Thời lượng:** 11 giờ (5h lý thuyết + 6h lab)
**Liên quan đến nhóm kỹ năng thi:** **Skill 2 (Phần 2) — Implement tool use and environment interaction (20–25%)**

---

## 1. Execution Context của Agent

### 1.1. Copilot Cloud Agent Environment

Copilot Coding Agent chạy trong **ephemeral development environment** trên GitHub Actions:
- Mỗi task = một runner mới (Ubuntu Linux mặc định)
- Sau khi task xong, environment biến mất
- Có access vào: code của repo, tools đã setup, MCP servers cho phép
- KHÔNG có quyền truy cập state của task trước (trừ khi persist qua artifact)

### 1.2. Customize environment

File: `.github/workflows/copilot-setup-steps.yml`

Dùng để:
- Preinstall tools/dependencies (Node, Python, Docker, custom CLI)
- Cấu hình proxy server cho internet access
- Disable/customize firewall
- Setup self-hosted runners hoặc larger runners
- Cài private dependencies cần token đặc biệt

**Cấu trúc cơ bản:**
```yaml
# .github/workflows/copilot-setup-steps.yml
name: Copilot Setup Steps

on:
  workflow_dispatch:

jobs:
  copilot-setup-steps:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      
      - name: Install global tools
        run: |
          npm install -g typescript@latest
          npm install -g @company/internal-cli
      
      - name: Install Python deps
        run: |
          python -m pip install --upgrade pip
          pip install -r requirements.txt
```

> ⚠️ Setup steps **chạy KHÔNG có firewall**. Dùng để cài deps trước khi agent bắt đầu task.

### 1.3. Runner types

| Runner | Khi nào dùng |
|---|---|
| **GitHub-hosted Ubuntu** (default) | Phần lớn task, có firewall built-in |
| **Larger GitHub-hosted runner** | Task tốn nhiều CPU/RAM, build lớn |
| **Self-hosted runner (ARC)** | Cần access intranet, special env. **Firewall sẽ bị disable.** |
| **Windows runner** | Build Windows app. Firewall KHÔNG compatible với Windows. |

> ⚠️ Câu thi hay test: "Self-hosted runner thì firewall vẫn hoạt động không?" → **KHÔNG**. Phải disable agent firewall, và implement network control ở perimeter (Azure private networking).

---

## 2. Agent Firewall — Internet Access Control

### 2.1. Cơ chế

Copilot Cloud Agent có **built-in firewall** mặc định enabled, để chống data exfiltration.

**Cơ chế:**
- Agent gọi network request qua **Bash tool**
- Firewall check destination có trong allowlist không
- Nếu không → block, ghi warning vào PR body/comment

### 2.2. 2 lớp allowlist

| Lớp | Mô tả | Toggle |
|---|---|---|
| **Recommended allowlist** | Default: package registry (npm, PyPI, Maven, Cargo, ...), container registry (Docker Hub, ACR, ECR), CA, common OS package repo | Enable/Disable |
| **Custom allowlist** | Bạn thêm domain riêng | Add/remove entries |

### 2.3. Format custom allowlist

```
# Domain (allow domain + all subdomains)
packages.contoso.corp

# URL (limit to specific path)
https://packages.contoso.corp/project-1/

# Comma-separated khi dùng env var
packages.contoso.corp,artifacts.contoso.corp
```

**2 cách add:**

1. **UI:** Repo Settings → Code & automation → Copilot → Cloud agent → Custom allowlist
2. **Env var (variable, không phải secret):**
   - Name: `COPILOT_AGENT_FIREWALL_ALLOW_LIST_ADDITIONS` (cộng vào recommended)
   - Name: `COPILOT_AGENT_FIREWALL_ALLOW_LIST` (replace recommended)

### 2.4. Cấu hình ở các cấp

| Cấp | Quyền | Settings location |
|---|---|---|
| **Enterprise** | Top-level policy | AI Controls |
| **Organization** | Bao trùm các repo | Org Settings → Copilot → Cloud agent |
| **Repository** | Nếu org cho phép `Let repositories decide` | Repo Settings → Copilot → Cloud agent |

> ⚠️ Org owner có thể lock setting bằng `Enabled` hoặc `Disabled`, khi đó repo admin không thay đổi được.

### 2.5. Quan trọng: Firewall KHÔNG cover

> 🚨 **Đây là câu hay thi trick:**

Firewall chỉ áp dụng cho:
- ✅ Processes agent start qua Bash tool
- ✅ Bên trong GitHub Actions appliance

Firewall **KHÔNG** áp dụng cho:
- ❌ MCP servers (cần MCP allowlist riêng)
- ❌ Processes từ Copilot setup steps
- ❌ Sophisticated bypass attacks

→ Đáp án "firewall đủ để bảo vệ mọi network call của agent" → SAI.

---

## 3. Tool Permissions Chi Tiết

### 3.1. Phân loại tool theo risk

| Risk | Tool tiêu biểu | Permission strategy |
|---|---|---|
| **Read-only** | `get_file_contents`, `search_code`, `list_issues` | Cấp rộng rãi |
| **Write to PR/Issue** | `create_pull_request`, `create_review`, `add_comment` | Cấp khi cần, theo agent |
| **Write to code** | File edit tools, branch creation | Có kiểm soát, scope theo branch |
| **Destructive** | Delete file, force push, delete branch | Yêu cầu human approval |
| **Production-impacting** | Deploy, secret rotate, IAM change | KHÔNG cấp cho agent, hoặc bắt buộc gate |

### 3.2. Whitelist tools trong agent profile

```yaml
---
name: docs-updater
description: Updates documentation based on code changes
tools:
  # Read-only
  - github.get_file_contents
  - github.search_code
  - github.list_pull_requests
  
  # Limited write — chỉ docs
  - github.create_or_update_file  # we'll scope by branch protection
  - github.create_pull_request
  
  # NOT included:
  # - github.delete_file       (destructive)
  # - github.merge_pull_request (irreversible)
---

# Constraints in prompt
Only modify files under /docs/ directory. Do not touch /src/.
```

### 3.3. Combine với GitHub-level controls

Agent profile chỉ là **1 lớp**. Cần thêm:

| Control | Mức | Mục đích |
|---|---|---|
| Branch protection | Repo | Chặn agent push trực tiếp main |
| CODEOWNERS | Repo | Bắt buộc reviewer cho path nhất định |
| Required status checks | Repo | CI/scan phải pass |
| Path-based rules | Org/Enterprise rulesets | Chặn modify file nhạy cảm |
| Secret scanning | Repo/Org | Chặn commit chứa secret |

---

## 4. Repository & Branch Scope

### 4.1. Scope theo Repository

Custom agent ở **repo level** (`.github/agents/`) chỉ dùng được trong repo đó.

**Lợi ích:**
- Agent specialize cho project (biết stack, conventions)
- Permissions không leak qua repo khác

### 4.2. Scope theo Branch

Agent có thể bị giới hạn theo branch:

**Cách 1: Branch protection rules**
```
main branch:
  - Require PR review (block direct push)
  - Require status checks (CI must pass)
  - Restrict who can push (exclude agent)
```

**Cách 2: Trong agent prompt**
```markdown
You may only create branches with prefix `agent/` or `copilot/`.
You may NOT push to: main, develop, release/*.
```

**Cách 3: GitHub Actions condition**
```yaml
jobs:
  agent-task:
    if: github.ref != 'refs/heads/main'
    runs-on: ubuntu-latest
```

### 4.3. Scope theo file path

```yaml
# .github/CODEOWNERS
# Agent không được merge alone — cần security team review
/src/auth/      @security-team
/src/payment/   @security-team @payment-team
/.github/       @platform-team

# Agent có thể tự merge với docs-only changes (sau khi CI pass)
/docs/          @docs-team
*.md            @docs-team
```

---

## 5. Invoke Agent trong CI Workflow

### 5.1. Trigger từ event GitHub

```yaml
# .github/workflows/agent-review.yml
name: Agent PR Review

on:
  pull_request:
    types: [opened, synchronize]
    paths:
      - 'src/**'
      - '!docs/**'

jobs:
  review:
    runs-on: ubuntu-latest
    permissions:
      contents: read           # Đọc code
      pull-requests: write     # Comment trên PR
      # KHÔNG cấp: write to contents, deploy, secrets
    
    steps:
      - uses: actions/checkout@v4
      
      - name: Invoke security review agent
        uses: github/copilot-action@v1  # ví dụ
        with:
          agent: security-reviewer
          context: ${{ github.event.pull_request.html_url }}
```

### 5.2. Permissions cho `GITHUB_TOKEN`

**Nguyên tắc least-privilege:**

```yaml
permissions:
  contents: read         # default to read
  pull-requests: write   # cấp khi cần
  issues: write          # cấp khi cần
  # KHÔNG để default 'write-all'
```

**Lookup phổ biến:**

| Permission | Khi nào agent cần |
|---|---|
| `contents: read` | Đọc code |
| `contents: write` | Sửa code, push commit |
| `pull-requests: write` | Tạo PR, comment, review |
| `issues: write` | Tạo/sửa issue |
| `security-events: read` | Đọc CodeQL alerts |
| `actions: read` | Đọc workflow run logs |
| `id-token: write` | OIDC cho cloud provider |

### 5.3. Invoke từ issue/comment

Pattern phổ biến:
```yaml
on:
  issues:
    types: [opened, labeled]
  issue_comment:
    types: [created]

jobs:
  triage:
    if: |
      contains(github.event.issue.labels.*.name, 'agent-task') ||
      contains(github.event.comment.body, '/agent triage')
    runs-on: ubuntu-latest
```

---

## 6. Error Handling Patterns

### 6.1. Retry với Exponential Backoff

```yaml
- name: Call external API with retry
  uses: nick-fields/retry@v3
  with:
    timeout_minutes: 10
    max_attempts: 5
    retry_wait_seconds: 30
    command: |
      curl -f https://api.example.com/data
```

**Best practices:**
- Retry CHỈ idempotent operation (GET, PUT, DELETE — không POST tạo resource trùng)
- Max 3-5 attempts để tránh runaway cost
- Exponential backoff: 1s → 2s → 4s → 8s, không retry liên tục

### 6.2. Rollback

**Strategy 1: Revert commit**
```bash
git revert <agent-commit-sha> --no-edit
git push
```

**Strategy 2: Reset branch**
```bash
git reset --hard <pre-agent-sha>
git push --force-with-lease
```
> ⚠️ Force push thường BỊ CẤM bởi branch protection. Đây là tradeoff: protection ngăn force push (tốt cho audit) nhưng làm rollback phức tạp hơn. Workaround: tạo PR revert.

**Strategy 3: Workflow-level rollback**
```yaml
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Deploy new version
        id: deploy
        run: ./deploy.sh
      
      - name: Smoke test
        id: smoke
        run: ./smoke-test.sh
      
      - name: Rollback on failure
        if: failure() && steps.deploy.outcome == 'success'
        run: ./rollback.sh
```

### 6.3. Escalation Paths

```
Action fails
    │
    ▼
Retry (max 3x)
    │
    ├─▶ Success → Continue
    │
    ▼
Rollback (if safe)
    │
    ├─▶ Success → Notify human, close as "auto-recovered"
    │
    ▼
ESCALATE to human
    │
    ├─▶ Create issue with label "needs-human"
    ├─▶ Notify CODEOWNERS via mention
    ├─▶ Post message to Slack/Teams channel
    └─▶ Pause workflow (block downstream agents)
```

**Escalation code pattern:**

```yaml
- name: Escalate if all retries failed
  if: failure()
  uses: actions/github-script@v7
  with:
    script: |
      await github.rest.issues.create({
        owner: context.repo.owner,
        repo: context.repo.repo,
        title: `[NEEDS HUMAN] Agent failed: ${context.workflow}`,
        body: `Workflow ${context.runId} failed. Cc @${context.actor}`,
        labels: ['needs-human', 'agent-failure', 'priority-high']
      });
```

---

## 7. Traceability & Accountability

### 7.1. Mandatory artifacts cho mỗi agent run

| Artifact | Nội dung | Retention |
|---|---|---|
| **Plan** | YAML/JSON plan agent đề xuất | ≥ 90 days |
| **Execution log** | Step-by-step output | Workflow run retention (default 90d) |
| **Tool call log** | Mỗi tool call: tool name, args, result | ≥ 90 days |
| **Decision log** | Reasoning từng quyết định | ≥ 90 days |
| **Diff/output** | File changes, PR diff | Trong git history (forever) |
| **Test/scan results** | CI artifact | ≥ 90 days |

### 7.2. Upload artifact pattern

```yaml
- name: Upload agent artifacts
  if: always()  # cả khi fail
  uses: actions/upload-artifact@v4
  with:
    name: agent-run-${{ github.run_id }}
    path: |
      .agent/plan.yaml
      .agent/decisions.log
      .agent/tool-calls.jsonl
    retention-days: 90
```

### 7.3. Attribution

Mọi commit của agent nên có:

```
Co-authored-by: copilot-swe-agent[bot] <198982749+Copilot@users.noreply.github.com>
Agent-Profile: security-reviewer
Agent-Session: abc123def456
Plan-Reference: .agent/plans/2026-05-15-issue-42.yaml
```

→ Audit sau 3 tháng vẫn trace được nguồn gốc.

---

## 8. Bẫy thường gặp trong câu thi

🚨 **Bẫy 1:** "Cấp `permissions: write-all` cho dễ" → SAI. Least-privilege.

🚨 **Bẫy 2:** "Firewall cover được MCP servers" → SAI. MCP cần MCP allowlist riêng.

🚨 **Bẫy 3:** "Disable firewall cho Windows runner" → ĐÚNG (firewall không compatible Windows), nhưng phải implement network control khác.

🚨 **Bẫy 4:** "Retry mãi cho đến khi success" → SAI. Cần max attempts.

🚨 **Bẫy 5:** "Rollback bằng force push" → Vấn đề: branch protection thường chặn force push.

🚨 **Bẫy 6:** "Agent setup steps cũng bị firewall block" → SAI. Setup steps chạy KHÔNG có firewall (đó là điểm khác biệt).

🚨 **Bẫy 7:** "Self-hosted runner vẫn có agent firewall" → SAI. Firewall chỉ trong GitHub Actions appliance.

---

## 9. Self-check cuối tuần 4

1. Agent setup steps có chịu sự kiểm soát của firewall không? Tại sao?
2. Phân biệt `COPILOT_AGENT_FIREWALL_ALLOW_LIST_ADDITIONS` và `COPILOT_AGENT_FIREWALL_ALLOW_LIST`.
3. Firewall agent cover những gì, KHÔNG cover gì?
4. Tại sao self-hosted runner không tương thích với agent firewall built-in?
5. Liệt kê 4 cơ chế để scope agent theo branch.
6. Nguyên tắc least-privilege cho `GITHUB_TOKEN` permissions — cho ví dụ.
7. Retry pattern: tại sao chỉ nên retry idempotent operations? Cho ví dụ operation không nên retry.
8. Khi rollback bằng `git revert` vs `git reset --hard --force-push` — cách nào phù hợp với branch protection?
9. Escalation path khi mọi retry/rollback fail nên làm gì?
10. Liệt kê 6 mandatory artifacts cần tạo cho mỗi agent run.

→ Đạt 8/10 = sẵn sàng tuần 5.

---

## 10. Tài nguyên đọc

1. **GitHub Docs:** [Configure the development environment](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/customize-the-agent-environment)
2. **GitHub Docs:** [Customizing or disabling the firewall](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/customize-the-agent-firewall)
3. **GitHub Docs:** [Copilot allowlist reference](https://docs.github.com/en/copilot/reference/copilot-allowlist-reference)
4. **GitHub Docs:** [Configure secrets and variables for Copilot cloud agent](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/configure-secrets)
5. **GitHub Docs:** [GITHUB_TOKEN permissions](https://docs.github.com/en/actions/security-guides/automatic-token-authentication)
6. **GitHub Docs:** [About branch protection rules](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)

---

**Lab tuần 4:**
- Lab 11: Tạo GitHub Actions workflow invoke agent từ PR
- Lab 12: Implement retry + rollback pattern
- Lab 13: Setup traceability — artifact cho mỗi agent action
