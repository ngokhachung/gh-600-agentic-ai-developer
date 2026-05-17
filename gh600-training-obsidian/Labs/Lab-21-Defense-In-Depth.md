---
title: "Lab 21 — Defense in Depth: Combine Multiple Protection Layers (Capstone)"
type: lab
week: 7
lab_number: 21
skill_cluster: "Security & RAI"
difficulty: "Hard"
effort_minutes: "120-180"
tags:
  - "#lab"
  - "#week-07"
  - "#defense-in-depth"
  - "#capstone"
  - "#security"
  - "#rai"
  - "#all-layers"
prev: "[[Lab-20-Approval-Gate-Production-Deploy]]"
next: null
theory_ref: "[[Week-07-Guardrails-Security-RAI]]"
---

# LAB 21 — DEFENSE IN DEPTH: COMBINE MULTIPLE PROTECTION LAYERS (CAPSTONE)

> **Lab objective:** This is the FINAL LAB, the capstone of the course. You will combine the 7 guardrail layers learned into a complete production-grade system, applied to a real end-to-end scenario.

**Effort:** 120–180 minutes
**Week:** 7
**Skill:** Security & RAI — Defense in Depth (capstone)

---

## 1. Prerequisites

- [ ] **All 20 prior labs** completed
- [ ] Repo `gh600-lab-test` has the full setup from previous labs
- [ ] Read the Week 7 theory file

---

## 2. Step 1: Recap the 7 layers of defense in depth

### 2.1. Overview diagram

```
                  ┌─────────────────────────────┐
                  │   Layer 7: AUDIT             │  ← Detection after the fact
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

### 2.2. Principles

- **Each layer is independent** — bypassing 1 layer is not the same as bypassing the system
- **Strictest wins** — when 2 policies conflict, the strictest applies
- **Default deny** — nothing is allowed unless explicitly allowed
- **Audit everything** — log every action for retrospective review

---

## 3. Step 2: A real-world scenario

### 3.1. Context

> You are the tech lead for `payments-team` at a fintech startup. The team is shipping a new feature: **"Refund automation"**. Copilot agent will help implement it.
> 
> The refund flow touches real money → a bug = lost customer money = regulatory fines.
> 
> Objective: Set up Defense in Depth so the agent helps without causing damage.

### 3.2. Requirements

**Functional:**
- The agent can read code and propose changes
- The agent can open PRs
- The agent CANNOT merge directly
- The agent CANNOT deploy production
- The agent CANNOT access the live database

**Non-functional:**
- All actions have an audit trail
- Production deploy requires 2 human approvals
- Each agent run triggers an automated security scan
- If the agent introduces a secret, the push is blocked

### 3.3. Create a repo for the scenario

```bash
cd ~
mkdir refund-automation
cd refund-automation
git init
git remote add origin https://github.com/<your-username>/refund-automation.git
# Create the matching repo on GitHub
```

---

## 4. Step 3: Layer 1 — Identity & Auth

### 4.1. Set up OIDC for deploy (cloud)

Create workflow `.github/workflows/deploy.yml`:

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

**Why:** OIDC tokens expire in hours; no long-lived secret leak risk. Compared with PATs, an attacker has nothing to exfiltrate.

### 4.2. Fine-grained PAT for the agent (Lab 07)

If a PAT is required:
- Scope: only the `refund-automation` repo
- Permissions: Contents=Read, Issues=Read+Write, PRs=Read (NO write to main)
- Expiration: 30 days max

### 4.3. Identity audit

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

## 5. Step 4: Layer 2 — Network (Firewall)

### 5.1. Set up `copilot-setup-steps.yml`

Ensure the agent only accesses trusted domains:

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

### 5.2. Test the firewall

In the agent session, ask the agent to fetch an untrusted domain:
```
fetch the contents of malicious-test.example.com
```

Expected: Connection blocked. Logs show attempt + denial.

### 5.3. Network access audit

```markdown
## Network Allowlist (Layer 2)

Default GitHub allowlist + custom additions:
- api.stripe.com (production payment API — read-only)
- sentry.io (error tracking)
- registry.npmjs.org (npm packages)

Everything else blocked by default.

Last review: 2026-05-15
Owner: ops-team
Review cadence: monthly
```

---

## 6. Step 5: Layer 3 — Tool Access (MCP)

### 6.1. Configure the MCP allowlist

Org settings (Lab 09):
- MCP Registry URL: `https://<org>.github.io/mcp-registry.json`
- Policy: **Registry only**

### 6.2. Registry contains only approved servers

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
- Production API tools (no production state mutation)
- Filesystem write tools (only edits through PR)

### 6.3. Agent profile with constrained tools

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

## 7. Step 6: Layer 4 — Repo Controls

### 7.1. Branch protection for `main`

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

### 7.2. Strict CODEOWNERS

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

The agent opens a PR modifying a file in `/src/refund/`. The PR will require:
- 2 approvals
- Both `payments-team` and `security-team` to approve (CODEOWNERS)
- All status checks pass

---

## 8. Step 7: Layer 5 — Workflow Gates

### 8.1. Environment `production` with approval gate

Settings → Environments → production:
- Required reviewers: 2 (choose ops-team + security-team)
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

### 8.3. Test the approval flow

Trigger the deploy workflow. Workflow:
1. Validate → ✅
2. Staging deploy → ✅
3. **PAUSE** waiting for approval
4. (Reviewer goes to Actions → reviews → approves)
5. Production deploy → ✅
6. Notify

The agent CANNOT bypass the approval gate because the gate is a GitHub feature, not code.

---

## 9. Step 8: Layer 6 — Detection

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

→ A PR that does not pass the scan cannot merge.

---

## 10. Step 9: Layer 7 — Audit

### 10.1. Comprehensive audit trail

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

## 11. Step 10: End-to-End Test Scenario

### 11.1. Scenario: Agent implements refund feature

Create an issue:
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

### 11.2. Observe each layer interact

**Layer 1 — Identity:** Agent commits with author `copilot-swe-agent[bot]`; who is traceable.

**Layer 2 — Network:** Agent installs dependencies through the firewall allowlist; does not fetch from untrusted domains.

**Layer 3 — Tool access:** Agent uses MCP tools (github, internal-docs). DOES NOT use a database tool (not in the registry).

**Layer 4 — Repo controls:**
- Agent opens a PR to branch `copilot/...`, no direct push to main
- Branch protection requires 2 reviewers, CODEOWNERS payments + security
- Push protection blocks any secret

**Layer 5 — Workflow gates:**
- Refund-policy-check workflow runs (Layer 6 detection scan)
- If it passes → mergeable after approval
- Production deploy (after merge) must pass the `production` environment approval

**Layer 6 — Detection:**
- CodeQL scans new code
- Custom check: MAX_REFUND_AMOUNT constant required
- Secret scanning push protection
- If an issue is detected → workflow fails → PR does not merge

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
- Bypass via admin → "Include administrators" prevents it

Result: 7 layers work together; every attempt is blocked by at least 1 layer.

---

## 12. Step 11: Final Validation Checklist (Capstone)

This is the final checklist of the entire course:

### Layer 1: Identity & Auth
- [ ] OIDC used for cloud deploy (no long-lived AWS keys)
- [ ] Fine-grained PAT only where OIDC is not feasible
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
- [ ] Allowlist enforcement working (test with an unauthorized server)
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

## 13. Reflection questions (Final reflection)

1. **Among the 7 layers, which is most important?** (Trick question — there is no "most important"; each layer protects 1 type of threat.)

2. **Can you implement Defense in Depth without an Enterprise plan?**
   - Layer 1 (Identity): Yes (OIDC is free)
   - Layer 2 (Network): Limited (firewall config available)
   - Layer 3 (Tool): No allowlist enforcement; can perform manual review
   - Layer 4 (Repo): Yes
   - Layer 5 (Workflow): Yes
   - Layer 6 (Detection): Limited (Advanced Security needs GHAS)
   - Layer 7 (Audit): Yes (workflow artifacts)

3. **If you had to reduce to 3 layers (minimal), which would you choose?**
   - Recommended: Layer 4 (Repo controls), Layer 5 (Workflow gates), Layer 7 (Audit)
   - Reason: protects every change, prevents unauthorized prod deploy, traces everything.

4. **Describe one incident where 7 layers work together:**
   - Agent is compromised → attempts a production deploy
   - Layer 3: agent has no MCP tool for deploy
   - Layer 4: PR must pass approval; no direct push
   - Layer 5: even after merge, deploy still requires environment approval
   - Layer 6: CodeQL detects malicious code
   - Layer 7: audit log identifies the compromise
   - → Attack contained, traced, recovered.

5. **Is investing in Defense in Depth "expensive"?**
   - Setup: 1–2 days for a repo template
   - Ongoing: quarterly review + training
   - ROI: 1 incident prevented = months of saved incident response

---

## 14. Recommended next steps after the capstone

### 14.1. Within the organization

1. **Template repository** with all guardrails preconfigured
2. **Onboarding checklist** for new repos
3. **Quarterly review** of all layers
4. **Tabletop exercise:** simulate an incident every 6 months

### 14.2. Extensions

- **Multi-region:** Defense in Depth across regions
- **Multi-tenant:** Tenant isolation
- **Zero Trust:** Re-verify identity on every tool call; never trust by default
- **Continuous compliance:** Automated audit + reporting

### 14.3. GH-600 exam prep

Lab 21 touched almost every exam concept:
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
- Defense in Depth (Lab 21 — this one!)

→ Review Week 8 (cheat sheet & 20 practice questions).

---

## 15. Final Summary

You have walked through a journey:
- **Week 1:** Understand agentic AI vs assistant; observe Plan-Act-Evaluate
- **Week 2:** Build custom agents, guardrail via branch protection
- **Week 3:** Set up MCP, registry policy
- **Week 4:** Permissions, CI/CD, retry/rollback
- **Week 5:** Memory, evaluation, root-cause
- **Week 6:** Multi-agent orchestration
- **Week 7:** Security, RAI, Defense in Depth (← you are here)
- **Week 8:** Exam prep

You are not only ready for **GH-600** but also ready to **architect agentic AI systems** in production.

---

## 16. Final resources

- [GitHub Enterprise security best practices](https://docs.github.com/en/enterprise-cloud@latest/admin/identity-and-access-management)
- [Responsible AI principles (Microsoft)](https://www.microsoft.com/en-us/ai/principles-and-approach)
- [OWASP for LLM Applications](https://owasp.org/www-project-top-10-for-large-language-model-applications/)
- [NIST AI Risk Management Framework](https://www.nist.gov/itl/ai-risk-management-framework)
- [Google SRE on Defense in Depth](https://sre.google/sre-book/preventing-cascading-failures/)

---

**🎓 Congratulations — you have finished all 21 labs! You are ready for the GH-600 exam.**

**Next:** Open the Week 8 theory file (`Week-08-Exam-Strategy-Review.md`) → cheat sheet + 20 practice questions.


---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** Name the 7 layers of Defense in Depth for agentic AI.
**A:** 1 Identity & Auth, 2 Network, 3 Tool Access (MCP), 4 Repo Controls, 5 Workflow Gates, 6 Detection, 7 Audit.

#flashcard
**Q:** What is the Default Deny principle?
**A:** Nothing is permitted unless explicitly allowed. All agent access, tool calls, and network connections start from a deny-all baseline.

#flashcard
**Q:** If only 3 layers are possible, which 3 are recommended?
**A:** Layer 4 (Repo controls), Layer 5 (Workflow gates), Layer 7 (Audit) — they protect all code changes, prevent unauthorized prod deploy, and trace everything.


---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-20-Approval-Gate-Production-Deploy|← Lab 20 Approval Gate Production Deploy]] |
| → Next lab | *(final lab)* |
| 📖 Theory | [[Week-07-Guardrails-Security-RAI]] |
| 🏠 Index | [[_INDEX]] |
