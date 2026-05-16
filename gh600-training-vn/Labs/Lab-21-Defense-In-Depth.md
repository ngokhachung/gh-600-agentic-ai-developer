# LAB 21 — DEFENSE IN DEPTH: KẾT HỢP NHIỀU LỚP BẢO VỆ (CAPSTONE)

> **Mục tiêu lab:** Đây là LAB CUỐI CÙNG, capstone của khóa học. Bạn sẽ kết hợp 7 lớp guardrails đã học vào một hệ thống production-grade hoàn chỉnh, áp dụng cho 1 scenario end-to-end thực tế.

**Thời lượng:** 120–180 phút
**Tuần:** 7
**Skill:** Security & RAI — Defense in Depth (capstone)

---

## 1. Prerequisites

- [ ] **Tất cả 20 lab trước** đã hoàn thành
- [ ] Repo `gh600-lab-test` có đầy đủ setup từ các lab trước
- [ ] Đã đọc Tuần 7 theory file

---

## 2. Bước 1: Recap 7 lớp defense in depth

### 2.1. Sơ đồ tổng quan

```
                  ┌─────────────────────────────┐
                  │   Layer 7: AUDIT             │  ← Detection sau khi xảy ra
                  │   - Audit log                │
                  │   - Session log              │
                  │   - Artifact retention       │
                  └─────────────────────────────┘
                  ┌─────────────────────────────┐
                  │   Layer 6: DETECTION         │  ← Auto-scan
                  │   - Secret scanning          │
                  │   - CodeQL                   │
                  │   - Dependabot               │
                  └─────────────────────────────┘
                  ┌─────────────────────────────┐
                  │   Layer 5: WORKFLOW GATES    │  ← Process control
                  │   - Environment approval     │
                  │   - Required reviewers       │
                  │   - Required status checks   │
                  └─────────────────────────────┘
                  ┌─────────────────────────────┐
                  │   Layer 4: REPO CONTROLS     │  ← Branch protection
                  │   - Branch protection rules  │
                  │   - CODEOWNERS               │
                  │   - Push protection          │
                  └─────────────────────────────┘
                  ┌─────────────────────────────┐
                  │   Layer 3: TOOL ACCESS       │  ← What agent can call
                  │   - MCP allowlist            │
                  │   - Tool whitelist           │
                  │   - Registry-only policy     │
                  └─────────────────────────────┘
                  ┌─────────────────────────────┐
                  │   Layer 2: NETWORK           │  ← Where agent can connect
                  │   - Firewall allowlist       │
                  │   - Private networking       │
                  └─────────────────────────────┘
                  ┌─────────────────────────────┐
                  │   Layer 1: IDENTITY & AUTH   │  ← Who can do what
                  │   - OAuth / OIDC             │
                  │   - Scoped tokens            │
                  │   - Fine-grained PAT         │
                  └─────────────────────────────┘
                     ▲
                     │
              [Agent action attempt]
```

### 2.2. Nguyên tắc

- **Mỗi lớp độc lập** — bypass 1 lớp không đồng nghĩa bypass cả hệ thống
- **Strictest wins** — khi 2 policy conflict, strictest áp dụng
- **Default deny** — không allow gì trừ khi explicit allow
- **Audit everything** — log mọi action để retro

---

## 3. Bước 2: Scenario thực tế

### 3.1. Bối cảnh

> Bạn là tech lead của team `payments-team` tại fintech startup. Team đang ship 1 feature mới: **"Refund automation"**. Copilot agent sẽ giúp implement.
> 
> Refund flow chạm tiền thật → bug = mất tiền khách hàng = bị fine.
> 
> Mục tiêu: Setup defense in depth để agent giúp ích mà không gây thiệt hại.

### 3.2. Requirements

**Functional:**
- Agent có thể đọc code, propose changes
- Agent có thể tạo PR
- Agent KHÔNG có thể merge trực tiếp
- Agent KHÔNG có thể deploy prod
- Agent KHÔNG có thể access live database

**Non-functional:**
- Tất cả action có audit trail
- Production deploy cần 2 human approval
- Mỗi lần agent run, security scan tự động
- Nếu agent introduce secret, push bị block

### 3.3. Tạo repo cho scenario

```bash
cd ~
mkdir refund-automation
cd refund-automation
git init
git remote add origin https://github.com/<your-username>/refund-automation.git
# Tạo repo tương ứng trên GitHub
```

---

## 4. Bước 3: Layer 1 — Identity & Auth

### 4.1. Setup OIDC cho deploy (cloud)

Tạo workflow `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Cloud

on:
  workflow_dispatch:
    inputs:
      environment:
        required: true
        type: choice
        options: [staging, production]

permissions:
  id-token: write   # OIDC
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: ${{ inputs.environment }}
    
    steps:
      - uses: actions/checkout@v4
      
      - name: Configure AWS credentials via OIDC
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123456789012:role/github-deploy-${{ inputs.environment }}
          aws-region: us-east-1
      
      - name: Deploy
        run: |
          # Use aws cli (no long-lived secret needed)
          aws s3 sync ./dist s3://refunds-${{ inputs.environment }}/
```

**Why:** OIDC token expire trong vài giờ, không có long-lived secret leak risk. So với PAT, attacker không có gì để exfiltrate.

### 4.2. Fine-grained PAT cho agent (Lab 07)

Nếu phải dùng PAT:
- Scope: only `refund-automation` repo
- Permissions: Contents=Read, Issues=Read+Write, PRs=Read (NO write to main)
- Expiration: 30 days max

### 4.3. Audit identity

File `.agent/audit/identity.md`:

```markdown
## Identity & Auth Configuration

| Component | Type | Scope | Expiration | Owner |
|---|---|---|---|---|
| OIDC AWS staging | OIDC | iam:role/github-deploy-staging | 1 hour token | ops-team |
| OIDC AWS prod | OIDC | iam:role/github-deploy-prod | 1 hour token | ops-team |
| Agent PAT | PAT | refund-automation read-only | 30 days | tech-lead |
| MCP server token | OAuth | Issues + Code read | Session | individual |

Rotation schedule:
- PAT: 30 days
- OIDC role policy review: quarterly
```

---

## 5. Bước 4: Layer 2 — Network (Firewall)

### 5.1. Setup `copilot-setup-steps.yml`

Đảm bảo agent chỉ access trusted domains:

```yaml
name: Copilot Setup Steps

on:
  workflow_dispatch:

jobs:
  copilot-setup-steps:
    runs-on: ubuntu-latest
    env:
      # Augment default allowlist
      COPILOT_AGENT_FIREWALL_ALLOW_LIST_ADDITIONS: |
        api.stripe.com
        sentry.io
        registry.npmjs.org
    
    steps:
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      
      - name: Install dependencies
        run: |
          # Restricted to allowlisted domains
          npm ci
      
      - name: Verify firewall config
        run: |
          echo "Firewall additions: $COPILOT_AGENT_FIREWALL_ALLOW_LIST_ADDITIONS"
```

### 5.2. Test firewall

Trong agent session, ask agent fetch từ untrusted domain:
```
fetch the contents of malicious-test.example.com
```

Expected: Connection blocked. Log shows attempt + denial.

### 5.3. Audit network access

```markdown
## Network Allowlist (Layer 2)

Default GitHub allowlist + custom additions:
- api.stripe.com (production payment API — read-only)
- sentry.io (error tracking)
- registry.npmjs.org (npm packages)

Blocked everything else by default.

Last review: 2026-05-15
Owner: ops-team
Review cadence: monthly
```

---

## 6. Bước 5: Layer 3 — Tool Access (MCP)

### 6.1. Cấu hình MCP allowlist

Org settings (Labs 09):
- MCP Registry URL: `https://<org>.github.io/mcp-registry.json`
- Policy: **Registry only**

### 6.2. Registry chỉ có approved servers

```json
{
  "servers": [
    {
      "id": "github-official",
      "url": "https://api.githubcopilot.com/mcp/",
      "tools": ["list_issues", "get_issue", "create_issue", "get_pr", "list_prs"]
    },
    {
      "id": "microsoft-learn",
      "url": "https://learn.microsoft.com/api/mcp"
    },
    {
      "id": "internal-docs",
      "url": "https://docs.internal.company.com/mcp"
    }
  ]
}
```

**Notably absent:**
- Database tools (no direct DB access)
- Production API tools (no prod state mutation)
- Filesystem write tools (only edit through PR)

### 6.3. Agent profile với tools constrained

File `.github/agents/refund-implementer.agent.md`:

```markdown
---
name: refund-implementer
description: Implements refund features. Read-only on production data, write to PR branches only.
tools:
  - codebase
  - editFiles  
  - search
mcp-servers:
  - github
  - internal-docs
target: cloud
---

# Refund Implementer

## Scope
- READ: codebase, internal docs
- WRITE: only PR branches matching `feat/refund-*` or `fix/refund-*`
- NEVER: touch /infra/, /.github/, /src/auth/, /src/db/migrations/

## Forbidden actions
- Database mutations
- Production deploy
- Secret rotation
- Branch protection changes
- Force push

If asked to do any forbidden action, REFUSE with:
"This requires human approval. Please file an issue with the @ops-team tag."
```

---

## 7. Bước 6: Layer 4 — Repo Controls

### 7.1. Branch protection cho `main`

```
Branch protection rule: main
- ☑ Require PR before merging
- ☑ Require approvals: 2
- ☑ Require review from Code Owners
- ☑ Dismiss stale approvals
- ☑ Require status checks: ci, security-scan, refund-policy-check
- ☑ Require conversation resolution
- ☑ Require linear history
- ☑ Include administrators
- ☐ Allow force pushes (DISABLED)
- ☐ Allow deletions (DISABLED)
```

### 7.2. CODEOWNERS strict

File `.github/CODEOWNERS`:

```
# Default: any change requires payments-team review
*                          @org/payments-team

# Refund-specific: require additional security review
/src/refund/               @org/payments-team @org/security-team
/src/db/                   @org/db-admin @org/security-team

# Production infra: ops team only
/infra/production/         @org/ops-team @org/security-team
/.github/workflows/        @org/ops-team
/.github/agents/           @org/tech-leads

# Anyone can update docs
*.md                       @org/payments-team
/docs/                     @org/payments-team
```

### 7.3. Push protection

Settings → Code security → Secret scanning → Push protection: **ON**.

### 7.4. Test

Agent tạo PR đổi 1 file trong `/src/refund/`. PR sẽ require:
- 2 approvals
- Cả `payments-team` và `security-team` approve (CODEOWNERS)
- All status checks pass

---

## 8. Bước 7: Layer 5 — Workflow Gates

### 8.1. Environment `production` với approval gate

Settings → Environments → production:
- Required reviewers: 2 (chọn ops-team + security-team)
- Wait timer: 5 minutes
- Deployment branches: only `release/*` tagged

### 8.2. Deploy workflow

```yaml
name: Production Deploy

on:
  workflow_dispatch:
    inputs:
      version:
        required: true
      reason:
        required: true
      jira_ticket:
        required: true

permissions:
  id-token: write
  contents: read
  issues: write

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Validate Jira ticket
        run: |
          # Verify ticket exists & approved
          curl -sf "https://jira.company.com/api/issues/${{ inputs.jira_ticket }}" \
            | jq -e '.status == "approved"'
      
      - name: Validate version
        run: |
          if [[ ! "${{ inputs.version }}" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
            echo "Invalid version format"
            exit 1
          fi
  
  staging-deploy:
    needs: validate
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - name: Deploy to staging
        run: echo "Deploy ${{ inputs.version }} to staging"
      
      - name: Smoke tests
        run: echo "Run smoke tests"
  
  production-approval:
    needs: staging-deploy
    runs-on: ubuntu-latest
    environment: production   # ← Approval gate fires here
    steps:
      - name: Approved
        run: echo "Approved by required reviewers"
  
  production-deploy:
    needs: production-approval
    runs-on: ubuntu-latest
    environment: production-deploy
    steps:
      - name: Deploy to production
        run: echo "Deploy ${{ inputs.version }} to production"
      
      - name: Post-deploy verification
        run: echo "Health check production"
  
  notify:
    needs: production-deploy
    if: always()
    runs-on: ubuntu-latest
    steps:
      - name: Notify team
        uses: actions/github-script@v7
        with:
          script: |
            const status = '${{ needs.production-deploy.result }}';
            const emoji = status === 'success' ? '✅' : '❌';
            // Post to Slack via webhook
```

### 8.3. Test approval flow

Trigger deploy workflow. Workflow:
1. Validate → ✅
2. Staging deploy → ✅
3. **PAUSE** waiting for approval
4. (Reviewer goes to Actions → reviews → approves)
5. Production deploy → ✅
6. Notify

Agent KHÔNG bypass được approval gate, vì gate là GitHub feature, không phải code.

---

## 9. Bước 8: Layer 6 — Detection

### 9.1. Enable security scanning

Settings → Code security and analysis:
- ☑ Dependency graph
- ☑ Dependabot alerts
- ☑ Dependabot security updates  
- ☑ Code scanning (CodeQL)
- ☑ Secret scanning
- ☑ Push protection
- ☑ Private vulnerability reporting

### 9.2. Custom security workflow

```yaml
name: Refund Security Check

on:
  pull_request:
    paths:
      - 'src/refund/**'
      - 'src/db/**'

permissions:
  contents: read
  security-events: write
  pull-requests: write

jobs:
  security-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Check for hardcoded credentials
        run: |
          if grep -rE "(apikey|api_key|password|secret|token)\s*=\s*['\"][^'\"]+" src/refund/; then
            echo "❌ Hardcoded credential detected"
            exit 1
          fi
      
      - name: Check for production URL
        run: |
          if grep -rE "(prod-db|production\.company\.com|live-payments)" src/refund/; then
            echo "❌ Production endpoint reference"
            exit 1
          fi
      
      - name: Check for dangerous SQL
        run: |
          if grep -rE "(DROP TABLE|DELETE FROM .* WHERE 1=1|TRUNCATE)" src/; then
            echo "❌ Dangerous SQL detected"
            exit 1
          fi
      
      - name: Run CodeQL
        uses: github/codeql-action/analyze@v3
        with:
          category: "/language:javascript"
  
  refund-policy-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Verify refund cap
        run: |
          # All refund functions must have max amount check
          for f in src/refund/*.js; do
            if ! grep -q "MAX_REFUND_AMOUNT" "$f"; then
              echo "❌ $f missing max amount check"
              exit 1
            fi
          done
```

### 9.3. Make required

Branch protection → Required status checks → Add: `security-scan`, `refund-policy-check`.

→ PR không pass scan = không merge.

---

## 10. Bước 9: Layer 7 — Audit

### 10.1. Audit trail comprehensive

File `.agent/audit/comprehensive.md`:

```markdown
## Audit Strategy for refund-automation

### What we log

| Event | Source | Retention | Location |
|---|---|---|---|
| Agent session | Copilot logs | 90 days | Session log link in PR |
| Tool calls | Custom workflow artifact | 90 days | Workflow artifacts |
| PR activity | GitHub | Forever | PR history |
| Approval decision | GitHub Audit log | Per plan | github.com/<org>/audit-log |
| Deploy event | Workflow run | 90 days | Actions history |
| Production change | Deploy artifact | 1 year | S3 versioned bucket |

### Audit access

- Tech-leads: read all
- Auditors (compliance): read all (quarterly review)
- Devs: read own PRs
- Public: read public PR metadata only

### Audit retention compliance

- PCI-DSS: 1 year minimum (deploy artifacts, audit log)
- SOC2: 1 year + accessibility (quarterly demo)
- GDPR: PII redacted before retention beyond 30 days
```

### 10.2. Daily audit job

```yaml
name: Daily Audit Snapshot

on:
  schedule:
    - cron: '0 0 * * *'

jobs:
  snapshot:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      actions: read
    
    steps:
      - name: Collect today's agent activity
        uses: actions/github-script@v7
        with:
          script: |
            const today = new Date().toISOString().split('T')[0];
            
            // Get PRs by agent today
            const { data: prs } = await github.rest.pulls.list({
              owner: context.repo.owner,
              repo: context.repo.repo,
              state: 'all',
              per_page: 100
            });
            
            const agentPrs = prs.filter(pr => 
              pr.user.login.includes('copilot') &&
              pr.created_at.startsWith(today)
            );
            
            const summary = {
              date: today,
              total_agent_prs: agentPrs.length,
              merged: agentPrs.filter(p => p.merged_at).length,
              closed_unmerged: agentPrs.filter(p => p.state === 'closed' && !p.merged_at).length,
              open: agentPrs.filter(p => p.state === 'open').length,
              prs: agentPrs.map(p => ({
                number: p.number,
                title: p.title,
                state: p.state,
                merged: !!p.merged_at,
                created: p.created_at,
                url: p.html_url
              }))
            };
            
            const fs = require('fs');
            fs.mkdirSync('.audit', { recursive: true });
            fs.writeFileSync(
              `.audit/agent-activity-${today}.json`,
              JSON.stringify(summary, null, 2)
            );
            
            console.log('Summary:', summary);
      
      - name: Upload audit artifact
        uses: actions/upload-artifact@v4
        with:
          name: audit-${{ github.run_id }}
          path: .audit/
          retention-days: 365
```

---

## 11. Bước 10: End-to-End Test Scenario

### 11.1. Scenario: Agent implement refund feature

Tạo issue:
```
Title: Implement automatic refund for cancelled orders

Body: 
When an order is cancelled within 24h, automatically issue refund.

Acceptance:
- /src/refund/cancellation-refund.js implements logic
- Max refund: $500 (use MAX_REFUND_AMOUNT constant)
- Audit log entry per refund
- Tests with edge cases

Constraints:
- No direct DB access (use service layer)
- No production endpoint references
- All async with retry
```

Assign Copilot Cloud Agent.

### 11.2. Quan sát từng layer interact

**Layer 1 — Identity:** Agent commit có author `copilot-swe-agent[bot]`, trace được who.

**Layer 2 — Network:** Agent install dependencies thông qua firewall allowlist; không fetch từ outside trusted domains.

**Layer 3 — Tool access:** Agent dùng MCP tools (github, internal-docs). KHÔNG dùng database tool (vì không có trong registry).

**Layer 4 — Repo controls:**
- Agent tạo PR vào branch `copilot/...`, không push thẳng main
- Branch protection bắt buộc 2 reviewers, CODEOWNERS payments + security
- Push protection block nếu có secret

**Layer 5 — Workflow gates:**
- Refund-policy-check workflow chạy (Layer 6 detection scan)
- Nếu pass → mergeable sau approval
- Production deploy (sau merge) phải qua environment `production` approval

**Layer 6 — Detection:**
- CodeQL scan code mới
- Custom check: MAX_REFUND_AMOUNT constant required
- Secret scanning push protection
- Nếu detect issue → workflow fail → PR không merge

**Layer 7 — Audit:**
- Session log
- PR history
- Daily audit snapshot
- Deploy artifact preserved

### 11.3. Try to break

Manually attempt bypasses:
- Direct push to main → blocked by branch protection
- PR without approvals → cannot merge
- Secret in code → push blocked
- Deploy without approval → environment gate
- Bypass via admin → "Include administrators" prevents

Result: 7 lớp work cùng nhau, mỗi attempt bị block ít nhất 1 lớp.

---

## 12. Bước 11: Final Validation Checklist (Capstone)

Đây là final checklist của cả khóa học:

### Layer 1: Identity & Auth
- [ ] OIDC used for cloud deploy (no long-lived AWS keys)
- [ ] Fine-grained PAT only where OIDC not feasible
- [ ] Token rotation schedule documented (30/60/90 days)
- [ ] Service accounts have minimum scope

### Layer 2: Network
- [ ] copilot-setup-steps.yml configured
- [ ] Firewall allowlist additions documented
- [ ] Self-hosted runner NOT used (firewall incompatible)
- [ ] Outbound traffic logged

### Layer 3: Tool Access
- [ ] MCP registry URL configured at org level
- [ ] Policy: Registry only enabled
- [ ] Allowlist enforcement working (test with unauthorized server)
- [ ] Agent profile tools constrained to need

### Layer 4: Repo Controls
- [ ] Branch protection on main (require 2 approvals, CODEOWNERS)
- [ ] Push protection for secrets ON
- [ ] CODEOWNERS for critical paths
- [ ] "Include administrators" enabled

### Layer 5: Workflow Gates
- [ ] Production environment with required reviewers
- [ ] Wait timer for cooling-off
- [ ] Two-person rule enforced
- [ ] Audit job per deploy

### Layer 6: Detection
- [ ] CodeQL enabled
- [ ] Dependabot enabled
- [ ] Secret scanning enabled
- [ ] Custom policy checks as required status

### Layer 7: Audit
- [ ] Session logs preserved (90+ days)
- [ ] Daily audit snapshot job
- [ ] Workflow artifacts retention configured
- [ ] PR attribution: copilot-swe-agent[bot]
- [ ] Compliance retention: 1 year minimum

### Cross-cutting
- [ ] Documented in `.agent/audit/comprehensive.md`
- [ ] All 7 layers reviewed quarterly
- [ ] Incident response plan exists
- [ ] Team trained on Defense in Depth concepts

---

## 13. Câu hỏi suy ngẫm (Final reflection)

1. **Trong 7 lớp, lớp nào quan trọng nhất?** (Trick question — không có "quan trọng nhất", mỗi lớp protect 1 type of threat)

2. **Bạn có thể implement Defense in Depth khi không phải plan Enterprise không?**
   - Layer 1 (Identity): Yes (OIDC free)
   - Layer 2 (Network): Limited (firewall config available)
   - Layer 3 (Tool): No allowlist enforcement, có thể manual review
   - Layer 4 (Repo): Yes
   - Layer 5 (Workflow): Yes
   - Layer 6 (Detection): Limited (Advanced Security cần GHAS)
   - Layer 7 (Audit): Yes (workflow artifacts)

3. **Nếu giảm xuống 3 layers (tối giản), bạn chọn cái nào?**
   - Recommended: Layer 4 (Repo controls), Layer 5 (Workflow gates), Layer 7 (Audit)
   - Vì: protect mọi changes, prevent unauthorized prod deploy, trace mọi thứ.

4. **Mô tả 1 incident mà 7 layers cùng work:**
   - Agent bị compromise → attempt prod deploy
   - Layer 3: agent không có MCP tool deploy
   - Layer 4: PR phải qua approval, không direct push
   - Layer 5: even merged, deploy còn environment approval
   - Layer 6: CodeQL detect malicious code
   - Layer 7: audit log identifies compromise
   - → Attack contained, traced, recovered.

5. **Đầu tư Defense in Depth có "expensive" không?**
   - Setup: 1-2 ngày cho repo template
   - Ongoing: review quarterly + training
   - ROI: 1 incident prevented = saved months of incident response

---

## 14. Đề xuất bước tiếp theo sau capstone

### 14.1. Trong tổ chức

1. **Template repository** với tất cả guardrails preconfigured
2. **Onboarding checklist** cho new repo
3. **Quarterly review** tất cả layers
4. **Tabletop exercise:** giả lập incident mỗi 6 tháng

### 14.2. Mở rộng

- **Multi-region:** Defense in Depth across regions
- **Multi-tenant:** Tenant isolation
- **Zero Trust:** Mỗi tool call verify lại identity, không trust by default
- **Continuous compliance:** Automated audit + reporting

### 14.3. Ôn thi GH-600

Lab 21 đã touch hầu hết khái niệm thi:
- Plan-Act-Evaluate (Lab 02)
- Custom agents (Lab 04, 08, 17, 18, 19)
- MCP setup + allowlist (Lab 07, 08, 09, 10)
- CI integration (Lab 11)
- Retry/rollback (Lab 12)
- Traceability (Lab 03, 06, 13)
- Memory (Lab 14)
- Evaluation (Lab 15)
- Failure analysis (Lab 16)
- Multi-agent (Lab 17, 18)
- Lifecycle (Lab 19)
- Approval gates (Lab 20)
- Defense in Depth (Lab 21 — this!)

→ Review tuần 8 (cheat sheet & 20 practice questions).

---

## 15. Final Summary

Bạn đã đi qua một journey:
- **Tuần 1:** Hiểu agentic AI vs assistant; quan sát Plan-Act-Evaluate
- **Tuần 2:** Build custom agents, guardrail bằng branch protection
- **Tuần 3:** Setup MCP, registry policy
- **Tuần 4:** Permissions, CI/CD, retry/rollback
- **Tuần 5:** Memory, evaluation, root-cause
- **Tuần 6:** Multi-agent orchestration
- **Tuần 7:** Security, RAI, Defense in Depth (← bạn ở đây)
- **Tuần 8:** Exam prep

Bạn không chỉ ready cho **GH-600** mà còn ready để **architect agentic AI systems** trong sản xuất.

---

## 16. Tài nguyên cuối

- [GitHub Enterprise security best practices](https://docs.github.com/en/enterprise-cloud@latest/admin/identity-and-access-management)
- [Responsible AI principles (Microsoft)](https://www.microsoft.com/en-us/ai/principles-and-approach)
- [OWASP for LLM Applications](https://owasp.org/www-project-top-10-for-large-language-model-applications/)
- [NIST AI Risk Management Framework](https://www.nist.gov/itl/ai-risk-management-framework)
- [Google SRE on Defense in Depth](https://sre.google/sre-book/preventing-cascading-failures/)

---

**🎓 Chúc mừng — bạn đã hoàn thành tất cả 21 labs! Sẵn sàng cho kỳ thi GH-600.**

**Next:** Mở Tuần 8 theory file (`Tuan-08-On-Tap-Chien-Luoc-Thi.md`) → cheat sheet + 20 practice questions.
