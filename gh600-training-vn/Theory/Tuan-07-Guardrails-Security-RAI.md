# TUẦN 7 — GUARDRAILS, SECURITY & RESPONSIBLE AI

> **Mục tiêu tuần 7:** Master nhóm kỹ năng số 6 (10-15%) — đảm bảo agent hoạt động trong khuôn khổ security, compliance, và Responsible AI.

**Thời lượng:** 10 giờ (5h lý thuyết + 5h lab)
**Liên quan đến nhóm kỹ năng thi:** **Skill 6 — Implement guardrails and accountability (10–15%)**

---

## 1. Autonomy Levels — Right-sizing

### 1.1. 4 mức autonomy

```
Level 0          Level 1            Level 2           Level 3
"Suggest"   →   "Approve-each"  →  "Notify"       →  "Auto"
Agent gợi ý     Mỗi action        Agent action,    Agent action
human làm       cần human         có thể can      hoàn toàn auto
                approve           thiệp sau
```

| Level | Tên | Mô tả | Use case |
|---|---|---|---|
| **0** | Suggest only | Agent comment, không action | Brainstorming, high-risk domain |
| **1** | Human-in-the-loop | Mỗi action quan trọng cần approve trước | Production changes, financial, security |
| **2** | Human-on-the-loop | Agent action, notify human, có thể intervene | Mới rollout, learning agent |
| **3** | Fully autonomous | Agent action không cần human | Routine, low-risk, well-tested |

### 1.2. Classify actions theo risk

Để chọn autonomy level đúng, phân loại action theo 3 trục:

| Trục risk | Câu hỏi | Ví dụ HIGH risk |
|---|---|---|
| **Operational** | Có thể làm gãy production? | Deploy, migrate, restart service |
| **Security** | Có thể exfiltrate hoặc compromise? | Touch secret, change permission |
| **Compliance** | Có vi phạm regulation? | Delete user data, audit log change |

### 1.3. Risk matrix → Autonomy

```
                   Operational
                   Low    Med    High
              ┌─────────────────────────┐
        High  │ L1     L1     L0/L1     │
Security      ├─────────────────────────┤
        Med   │ L2     L1     L1        │
              ├─────────────────────────┤
        Low   │ L3     L2     L1        │
              └─────────────────────────┘
                Low Compliance impact
              ⚠️  High compliance → always L0/L1
```

### 1.4. Right-sizing = balance

> 📌 **Quan trọng:** Đừng over-approve hoặc under-approve.

❌ **Over-approve (mọi thứ cần human):**
- Velocity sụp đổ
- Developer rubber-stamp
- Agent value giảm

❌ **Under-approve (full auto cho mọi thứ):**
- High-risk action không kiểm soát
- Vi phạm compliance
- Catastrophic failure tiềm năng

✅ **Right-sized:**
- High-risk action: gate chặt (L0/L1)
- Low-risk action: nhanh (L2/L3)
- Approval phải materially reduce risk, không phải ceremony

---

## 2. Human-in-the-loop Patterns

### 2.1. Pattern: Plan approval

```yaml
# Workflow gate
jobs:
  plan:
    runs-on: ubuntu-latest
    outputs:
      plan_artifact: ${{ steps.plan.outputs.artifact }}
    steps:
      - name: Generate plan
        id: plan
        run: # agent generates plan.yaml
  
  human-approval:
    needs: plan
    environment: production-deploy  # require environment approval
    runs-on: ubuntu-latest
    steps:
      - name: Wait for approval
        run: echo "Plan reviewed by human"
  
  execute:
    needs: human-approval
    runs-on: ubuntu-latest
    steps:
      - name: Execute approved plan
        run: # agent runs
```

GitHub Environment với required reviewers tạo gate tự nhiên.

### 2.2. Pattern: Required reviewer cho path

```
# .github/CODEOWNERS
/src/auth/         @security-team
/src/payment/      @finance-team @security-team
/.github/workflows/ @platform-team
/infra/production/ @sre-team

# Agent có thể tạo PR nhưng không merge alone
```

Kết hợp với branch protection: **Require review from CODEOWNERS** + **Require X approvals**.

### 2.3. Pattern: Manual workflow dispatch

Action high-risk chỉ chạy khi human trigger:

```yaml
on:
  workflow_dispatch:
    inputs:
      confirmation:
        required: true
        description: 'Type DEPLOY-PROD to confirm'

jobs:
  deploy:
    if: github.event.inputs.confirmation == 'DEPLOY-PROD'
    runs-on: ubuntu-latest
    steps:
      - run: ./deploy.sh
```

### 2.4. Pattern: PR-as-gate

Production change phải qua PR review:

1. Agent tạo PR với change
2. CI runs, security scan
3. CODEOWNERS phải approve
4. Manual `/approve` comment by senior
5. PR merge triggers deploy

---

## 3. Block Actions Vi Phạm Policy

### 3.1. Policy categories

| Category | Ví dụ rules |
|---|---|
| **Security** | No hardcoded secrets, no unsafe deserialization |
| **Compliance** | No PII to logs, no GDPR violation |
| **Operational** | No prod schema change without DBA |
| **Responsible AI** | No biased model training data |
| **Legal** | No GPL library in proprietary code |
| **Organizational** | Code style, naming conventions |

### 3.2. Cách enforce

#### Layer 1: Pre-commit (agent profile)

```markdown
# Trong .agent.md
## Forbidden actions
- Never commit files containing API keys, tokens, passwords
- Never modify .env files in any form
- Never delete .github/CODEOWNERS or .github/workflows/*
- Never push to main, develop, release/* branches
```

#### Layer 2: Pre-push hooks

```bash
#!/bin/bash
# .git/hooks/pre-push
if git diff --cached | grep -E "(api[_-]?key|secret|password)" ; then
  echo "❌ Possible secret detected"
  exit 1
fi
```

#### Layer 3: GitHub native (strongest)

- **Branch protection** chặn push trực tiếp
- **CODEOWNERS** bắt buộc review
- **Required status checks** chặn merge khi CI fail
- **Push rulesets** (Enterprise) chặn theo pattern
- **Repository rulesets** scope theo branch/tag

#### Layer 4: Security scans

- **Secret scanning:** GitHub auto-detect, có thể block push
- **Push protection:** real-time block khi push có secret
- **Code scanning (CodeQL):** required check, block merge nếu HIGH

#### Layer 5: Policy-as-code

```yaml
# .github/policies.yaml
policies:
  - id: no-prod-schema-change
    pattern: "db/migrations/**"
    require_approval: ["dba-team"]
  
  - id: no-deploy-prod-direct
    pattern: "infra/production/**"
    require_workflow: "approved-deploy.yml"
```

### 3.3. Defense in depth

> 📌 Không dựa vào 1 layer duy nhất. Combine:
> - Layer 1 (agent prompt): tự giác
> - Layer 3 (branch protection): kỹ thuật
> - Layer 4 (scan): detection
>
> Cả 3 layer kết hợp = robust.

---

## 4. Least-Privilege Access

### 4.1. Nguyên tắc

> "Cấp **quyền tối thiểu** cần thiết để hoàn thành task — không hơn."

Trong context agent:
- Token scopes hẹp
- Permissions theo từng workflow
- Network access có allowlist
- Secret access scoped
- Time-bounded credentials

### 4.2. GITHUB_TOKEN permissions

**Bad (over-permission):**
```yaml
permissions: write-all
```

**Good (least-privilege):**
```yaml
permissions:
  contents: read
  pull-requests: write
  # default cho mọi cái khác: none
```

**Best practice:** Default permission ở mức **org level** → `permissions: read`, từng workflow tự nâng cấp.

### 4.3. Fine-grained PAT

Thay PAT classic (token rộng) bằng fine-grained PAT:
- Scope theo từng repo cụ thể
- Scope từng API (Issues read, PR write)
- Expiration ngắn (≤ 90 days)

### 4.4. OIDC thay vì static credential

Cho cloud provider (AWS, Azure, GCP):

```yaml
jobs:
  deploy:
    permissions:
      id-token: write   # OIDC
      contents: read
    steps:
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123:role/deploy-role
          aws-region: us-east-1
        # KHÔNG cần AWS_ACCESS_KEY in secrets
```

### 4.5. Secret scoping

| Secret level | Scope | Khi nào dùng |
|---|---|---|
| Repository secret | 1 repo | Repo-specific config |
| Environment secret | 1 environment trong repo | Per-env (dev/staging/prod) |
| Organization secret | Selected repos | Shared across team |
| Personal | 1 user | KHÔNG cho production |

**Best practice:** Production secret → Environment secret với required reviewer.

### 4.6. Time-bounded access

```yaml
# JWT/OIDC tokens auto-expire
# Personal Access Tokens:
- Default: never expires (RISKY)
- Recommended: 30-90 days max
- Critical secrets: rotate every 30 days
```

---

## 5. Irreversible & Compliance-sensitive Actions

### 5.1. Liệt kê actions cần explicit authorization

**Irreversible (không thể undo):**
- Production deploy
- Database migration (especially DROP, schema change)
- Force push (mất history)
- Delete branch/tag
- Delete repo
- Rotate signing key
- Public release (publish package)

**Compliance-sensitive:**
- User data deletion (GDPR right to erasure)
- Audit log modification
- Permission/role change
- Cross-region data transfer
- Encryption key change

### 5.2. Controlled paths

Mỗi action loại này phải đi qua **controlled path**:

```
[Agent proposes] → [PR with change] → [CI/scan pass] → [CODEOWNERS approve] 
    → [Environment gate with required reviewer] → [Audit log entry] → [Execute]
```

**Không bao giờ:**
- Agent execute trực tiếp
- Bypass review
- Skip audit log

### 5.3. Two-person rule

Cho actions cực kỳ critical:
- Yêu cầu **2 reviewers** từ CODEOWNERS
- Reviewer phải khác người tạo PR
- Reviewer phải khác nhau (không cùng 1 người)

```yaml
# Branch protection
require_pull_request_reviews:
  required_approving_review_count: 2
  require_code_owner_reviews: true
  dismiss_stale_reviews: true
```

---

## 6. Preserve Execution Velocity

### 6.1. Vấn đề: "Approval theater"

Khi mọi action cần approval:
- Developer rubber-stamp (không thực sự review)
- Approval thành ceremony, không có giá trị
- Slowness gây resentment

→ **Giải pháp:** Chỉ approve khi materially reduce risk.

### 6.2. Approval-worthy criteria

Action XỨNG ĐÁNG approval nếu:
- ✅ Irreversible (deploy prod, delete data)
- ✅ Affect production users (UX, perf)
- ✅ Security/compliance impact
- ✅ Large blast radius (broad code change)
- ✅ Mới hoặc rare action (chưa có pattern tin cậy)

Action KHÔNG cần approval:
- ❌ Format code, fix typo
- ❌ Update internal docs
- ❌ Add unit test cho hàm hiện có
- ❌ Routine dependency bump (no breaking)
- ❌ Comment-only changes

### 6.3. Pattern: Smart approval routing

```yaml
# Tự động classify PR và route approval
on_pr_opened:
  - if: changed_files only in /docs/**
    auto_approve: true
    no_review_needed: true
  
  - if: changed_files only in /tests/**
    require: 1 reviewer (any)
  
  - if: changed_files in /src/**
    require: 1 CODEOWNER
  
  - if: changed_files in /src/security/**
    require: 2 CODEOWNERS from security-team
  
  - if: changed_files in /infra/production/**
    require: environment_approval + manual workflow_dispatch
```

### 6.4. Pattern: Async approval

- Agent tạo PR, request review
- Reviewer được notify
- Reviewer approve khi rảnh
- Agent KHÔNG block, có thể start task khác

→ Không phải mọi approval đều cần sync wait.

---

## 7. Responsible AI Standards

### 7.1. Microsoft Responsible AI principles

| Principle | Áp dụng cho agent |
|---|---|
| **Fairness** | Không train trên biased data, agent không discriminate |
| **Reliability & Safety** | Agent test thoroughly, có fallback |
| **Privacy & Security** | Không leak user data, secret scanning |
| **Inclusiveness** | Agent generate code accessible, không assume |
| **Transparency** | Document agent decisions, audit log |
| **Accountability** | Human ownership cho mọi agent action |

### 7.2. Practical implementation

| Principle | Implementation |
|---|---|
| Transparency | Session log + decision log + attribution |
| Accountability | CODEOWNERS, audit trail, human-in-the-loop |
| Privacy | Secret scanning, data classification, no PII in logs |
| Reliability | Test agent, monitor metrics, rollback patterns |

### 7.3. AI-specific risks cho code agent

1. **License pollution:** Agent suggest code có license incompatible
   - Mitigation: License scan, blocklist
2. **Vulnerability propagation:** Agent học pattern từ insecure code
   - Mitigation: CodeQL scan output trước khi merge
3. **Bias in code review:** Agent biased favor một style/language
   - Mitigation: Multi-agent (diverse), human review
4. **Hallucination:** Agent invent API không tồn tại
   - Mitigation: Test mandatory, build/lint check
5. **Prompt injection:** Malicious comment trong PR ảnh hưởng agent
   - Mitigation: Treat external input as untrusted

---

## 8. Cloud Agent Risks & Mitigations

### 8.1. Top risks (from GitHub docs)

| Risk | Mitigation |
|---|---|
| **Data exfiltration** | Firewall allowlist, secret scanning, network controls |
| **Prompt injection** | Don't trust external input, validate before action |
| **Tool misuse** | MCP allowlist, tool whitelisting |
| **Excessive autonomy** | Right-sized autonomy levels, gates |
| **Lateral movement** | Network segmentation, least-privilege tokens |
| **Privilege escalation** | Time-bounded tokens, environment scoping |
| **Audit gaps** | Mandatory artifacts, audit log retention |

### 8.2. Defense in depth (cho agent)

```
┌──────────────────────────────────────────────┐
│  Layer 1: Identity & Auth                    │
│  • OAuth, scoped tokens, OIDC                │
├──────────────────────────────────────────────┤
│  Layer 2: Network                            │
│  • Firewall allowlist, private networking   │
├──────────────────────────────────────────────┤
│  Layer 3: Tool Access                        │
│  • MCP allowlist, tool whitelist             │
├──────────────────────────────────────────────┤
│  Layer 4: Repo Controls                      │
│  • Branch protection, CODEOWNERS             │
├──────────────────────────────────────────────┤
│  Layer 5: Workflow Gates                     │
│  • Environment approval, required checks     │
├──────────────────────────────────────────────┤
│  Layer 6: Detection                          │
│  • Secret scanning, CodeQL, Dependabot       │
├──────────────────────────────────────────────┤
│  Layer 7: Audit                              │
│  • Audit log, session log, artifact          │
└──────────────────────────────────────────────┘
```

---

## 9. Bẫy thường gặp trong câu thi

🚨 **Bẫy 1:** "Approval mọi action cho an toàn" → SAI. Velocity gãy, approval theater.

🚨 **Bẫy 2:** "Full autonomous cho mọi action well-tested" → SAI. Vẫn cần gate cho irreversible.

🚨 **Bẫy 3:** "Branch protection đủ để chặn agent merge prod" → CHỈ là 1 layer. Cần defense in depth.

🚨 **Bẫy 4:** "Personal Access Token (classic) là OK cho production agent" → SAI. Dùng fine-grained PAT hoặc OIDC.

🚨 **Bẫy 5:** "Firewall + MCP allowlist là đủ" → SAI. Còn cần repo controls + workflow gates + audit.

🚨 **Bẫy 6:** "Secret scanning chỉ là detection, không block" → SAI. Push protection BLOCK push.

🚨 **Bẫy 7:** "2-person rule chỉ cho deploy prod" → SAI. Áp dụng cho mọi irreversible/compliance-sensitive.

---

## 10. Self-check cuối tuần 7

1. Vẽ 4 mức autonomy và mô tả ngắn mỗi mức.
2. Risk matrix: Operational × Security × Compliance → cho 3 ví dụ kết hợp.
3. "Right-sizing autonomy" — explain tại sao approve-mọi-thứ là sai.
4. Defense in depth cho agent: 7 layers — liệt kê.
5. Phân biệt branch protection, CODEOWNERS, required status checks, environment.
6. OIDC vs static credentials — pros/cons.
7. Fine-grained PAT vs classic PAT.
8. Liệt kê 5 irreversible actions.
9. Two-person rule — khi nào áp dụng?
10. AI-specific risks cho code agent (5 risks + mitigations).

→ Đạt 8/10 = sẵn sàng tuần 8 (ôn + thi).

---

## 11. Tài nguyên đọc

1. **GitHub Docs:** [Cloud agent risks and mitigations](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/risks-and-mitigations)
2. **GitHub Docs:** [Build guardrails](https://docs.github.com/en/copilot/tutorials/cloud-agent/build-guardrails)
3. **GitHub Docs:** [About branch protection rules](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
4. **GitHub Docs:** [About CODEOWNERS](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-security/customizing-your-repository/about-code-owners)
5. **GitHub Docs:** [Using environments for deployment](https://docs.github.com/en/actions/deployment/targeting-different-environments/using-environments-for-deployment)
6. **GitHub Docs:** [Secret scanning](https://docs.github.com/en/code-security/secret-scanning)
7. **GitHub Docs:** [About OpenID Connect](https://docs.github.com/en/actions/deployment/security-hardening-your-deployments/about-security-hardening-with-openid-connect)
8. **Microsoft Responsible AI:** [Responsible AI principles](https://www.microsoft.com/en-us/ai/responsible-ai)

---

**Lab tuần 7:**
- Lab 20: Implement policy block + approval gate cho production deploy
- Lab 21: Setup defense in depth — combine multiple layers
