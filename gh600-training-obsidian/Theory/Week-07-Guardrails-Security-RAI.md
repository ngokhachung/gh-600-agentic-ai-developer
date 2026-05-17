---
title: "Week 07 — Guardrails, Security & RAI"
type: theory
week: 7
skill_cluster: "Security & RAI"
exam_weight: "High"
tags:
  - "#week-07"
  - "#guardrails"
  - "#security"
  - "#rai"
  - "#defense-in-depth"
  - "#oidc"
  - "#theory"
prev: "[[Week-06-Multi-Agent-Orchestration]]"
next: "[[Week-08-Exam-Strategy-Review]]"
related_labs:
  - "[[Lab-20-Approval-Gate-Production-Deploy]]"
  - "[[Lab-21-Defense-In-Depth]]"
---

# WEEK 7 — GUARDRAILS, SECURITY & RESPONSIBLE AI

> **Week 7 objective:** Master the sixth skill cluster (10–15%) — ensure that agents operate within security, compliance, and Responsible AI boundaries.

**Effort:** 10 hours (5 hours theory + 5 hours labs)
**Exam skill cluster:** **Skill 6 — Implement guardrails and accountability (10–15%)**

---

## 1. Autonomy levels — right-sizing

### 1.1. Four autonomy levels

```
Level 0          Level 1            Level 2           Level 3
"Suggest"   →   "Approve-each"  →  "Notify"       →  "Auto"
Agent           Each action         Agent acts,       Agent acts fully
suggests,       requires            human can         autonomously
human acts      human approval      intervene after
```

| Level | Name | Description | Use case |
|---|---|---|---|
| **0** | Suggest only | Agent comments, does not act | Brainstorming, high-risk domains |
| **1** | Human-in-the-loop | Each significant action requires approval first | Production changes, finance, security |
| **2** | Human-on-the-loop | Agent acts, notifies human, who may intervene | New rollouts, learning agents |
| **3** | Fully autonomous | Agent acts without human approval | Routine, low-risk, well-tested |

### 1.2. Classify actions by risk

To choose the right autonomy level, classify actions along three axes:

| Risk axis | Question | HIGH-risk examples |
|---|---|---|
| **Operational** | Can it break production? | Deploy, migrate, restart service |
| **Security** | Can it exfiltrate or compromise? | Touch a secret, change permission |
| **Compliance** | Does it violate regulation? | Delete user data, alter audit log |

### 1.3. Risk matrix → autonomy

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

> 📌 **Important:** Do not over-approve or under-approve.

❌ **Over-approval (everything needs a human):**
- Velocity collapses
- Developers rubber-stamp approvals
- Agent value decreases

❌ **Under-approval (full auto for everything):**
- High-risk actions are uncontrolled
- Compliance violations
- Potential for catastrophic failure

✅ **Right-sized:**
- High-risk actions: tight gates (L0/L1)
- Low-risk actions: fast (L2/L3)
- Approvals must materially reduce risk, not be ceremony

---

## 2. Human-in-the-loop patterns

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

A GitHub Environment with required reviewers creates a natural gate.

### 2.2. Pattern: Required reviewer for paths

```
# .github/CODEOWNERS
/src/auth/         @security-team
/src/payment/      @finance-team @security-team
/.github/workflows/ @platform-team
/infra/production/ @sre-team

# The agent can open PRs but cannot merge alone
```

Combine with branch protection: **Require review from CODEOWNERS** + **Require X approvals**.

### 2.3. Pattern: Manual workflow dispatch

High-risk actions only run when a human triggers them:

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

Production changes must go through PR review:

1. The agent opens a PR with the change
2. CI runs; security scan
3. CODEOWNERS must approve
4. Manual `/approve` comment from a senior
5. PR merge triggers the deploy

---

## 3. Block actions that violate policy

### 3.1. Policy categories

| Category | Example rules |
|---|---|
| **Security** | No hardcoded secrets, no unsafe deserialization |
| **Compliance** | No PII to logs, no GDPR violation |
| **Operational** | No prod schema change without a DBA |
| **Responsible AI** | No biased model training data |
| **Legal** | No GPL library in proprietary code |
| **Organizational** | Code style, naming conventions |

### 3.2. How to enforce

#### Layer 1: Pre-commit (agent profile)

```markdown
# In .agent.md
## Forbidden actions
- Never commit files containing API keys, tokens, or passwords
- Never modify .env files in any form
- Never delete .github/CODEOWNERS or .github/workflows/*
- Never push to main, develop, or release/* branches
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

- **Branch protection** blocks direct push
- **CODEOWNERS** requires review
- **Required status checks** block merge when CI fails
- **Push rulesets** (Enterprise) block by pattern
- **Repository rulesets** scope by branch/tag

#### Layer 4: Security scans

- **Secret scanning:** GitHub auto-detects and can block push
- **Push protection:** real-time block when pushing a secret
- **Code scanning (CodeQL):** required check, block merge on HIGH severity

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

> 📌 Do not rely on any single layer. Combine:
> - Layer 1 (agent prompt): voluntary compliance
> - Layer 3 (branch protection): technical enforcement
> - Layer 4 (scan): detection
>
> Together = robust.

---

## 4. Least-privilege access

### 4.1. Principle

> "Grant the **minimum permissions** required to complete the task — no more."

In the agent context:
- Narrow token scopes
- Per-workflow permissions
- Network access with an allowlist
- Scoped secret access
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
  # default for everything else: none
```

**Best practice:** Set the org-level default to `permissions: read`, and have each workflow elevate as needed.

### 4.3. Fine-grained PAT

Replace classic PATs (broad token) with fine-grained PATs:
- Scope to specific repositories
- Scope to specific APIs (Issues read, PR write)
- Short expiration (≤ 90 days)

### 4.4. OIDC instead of static credentials

For cloud providers (AWS, Azure, GCP):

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
        # No AWS_ACCESS_KEY required in secrets
```

### 4.5. Secret scoping

| Secret level | Scope | When to use |
|---|---|---|
| Repository secret | One repo | Repo-specific config |
| Environment secret | One environment in a repo | Per-environment (dev/staging/prod) |
| Organization secret | Selected repos | Shared across the team |
| Personal | One user | DO NOT use for production |

**Best practice:** Production secrets → Environment secrets with required reviewers.

### 4.6. Time-bounded access

```yaml
# JWT/OIDC tokens auto-expire
# Personal Access Tokens:
- Default: never expires (RISKY)
- Recommended: 30–90 days max
- Critical secrets: rotate every 30 days
```

---

## 5. Irreversible and compliance-sensitive actions

### 5.1. Actions requiring explicit authorization

**Irreversible (cannot be undone):**
- Production deploy
- Database migration (especially DROP, schema change)
- Force push (history loss)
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

Each such action must go through a **controlled path**:

```
[Agent proposes] → [PR with change] → [CI/scan pass] → [CODEOWNERS approve]
    → [Environment gate with required reviewer] → [Audit log entry] → [Execute]
```

**Never:**
- Agent executes directly
- Bypass review
- Skip audit log

### 5.3. Two-person rule

For extremely critical actions:
- Require **2 reviewers** from CODEOWNERS
- The reviewer must be different from the PR author
- The two reviewers must be different from each other (not the same person)

```yaml
# Branch protection
require_pull_request_reviews:
  required_approving_review_count: 2
  require_code_owner_reviews: true
  dismiss_stale_reviews: true
```

---

## 6. Preserve execution velocity

### 6.1. The problem: "Approval theater"

When every action requires approval:
- Developers rubber-stamp (no real review)
- Approval becomes ceremony, providing no value
- Slowness causes resentment

→ **Solution:** Approve only when it materially reduces risk.

### 6.2. Approval-worthy criteria

An action is APPROVAL-WORTHY if it:
- ✅ Is irreversible (prod deploy, data deletion)
- ✅ Affects production users (UX, performance)
- ✅ Has security/compliance impact
- ✅ Has a large blast radius (broad code change)
- ✅ Is new or rare (no reliable pattern yet)

Actions NOT requiring approval:
- ❌ Format code, fix typo
- ❌ Update internal docs
- ❌ Add unit tests for existing functions
- ❌ Routine dependency bumps (no breaking changes)
- ❌ Comment-only changes

### 6.3. Pattern: Smart approval routing

```yaml
# Auto-classify PR and route approval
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

- Agent opens a PR and requests review
- Reviewers are notified
- Reviewers approve when available
- The agent is NOT blocked and can start other tasks

→ Not every approval requires a synchronous wait.

---

## 7. Responsible AI standards

### 7.1. Microsoft Responsible AI principles

| Principle | Applied to agents |
|---|---|
| **Fairness** | Do not train on biased data; the agent does not discriminate |
| **Reliability & Safety** | Test the agent thoroughly; have fallbacks |
| **Privacy & Security** | No leakage of user data; secret scanning |
| **Inclusiveness** | The agent generates accessible code; does not assume |
| **Transparency** | Document agent decisions; audit log |
| **Accountability** | Human ownership for every agent action |

### 7.2. Practical implementation

| Principle | Implementation |
|---|---|
| Transparency | Session log + decision log + attribution |
| Accountability | CODEOWNERS, audit trail, human-in-the-loop |
| Privacy | Secret scanning, data classification, no PII in logs |
| Reliability | Test the agent, monitor metrics, rollback patterns |

### 7.3. AI-specific risks for a code agent

1. **License pollution:** The agent suggests code with an incompatible license
   - Mitigation: License scan, blocklist
2. **Vulnerability propagation:** The agent learns patterns from insecure code
   - Mitigation: CodeQL scan output before merge
3. **Bias in code review:** The agent is biased toward a particular style/language
   - Mitigation: Multi-agent diversity, human review
4. **Hallucination:** The agent invents APIs that do not exist
   - Mitigation: Mandatory tests, build/lint checks
5. **Prompt injection:** Malicious comments in a PR influence the agent
   - Mitigation: Treat external input as untrusted

---

## 8. Cloud Agent risks and mitigations

### 8.1. Top risks (from GitHub docs)

| Risk | Mitigation |
|---|---|
| **Data exfiltration** | Firewall allowlist, secret scanning, network controls |
| **Prompt injection** | Do not trust external input, validate before action |
| **Tool misuse** | MCP allowlist, tool whitelisting |
| **Excessive autonomy** | Right-sized autonomy levels, gates |
| **Lateral movement** | Network segmentation, least-privilege tokens |
| **Privilege escalation** | Time-bounded tokens, environment scoping |
| **Audit gaps** | Mandatory artifacts, audit log retention |

### 8.2. Defense in depth (for agents)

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

## 9. Common exam traps

🚨 **Trap 1:** "Approve every action for safety" → INCORRECT. Velocity collapses, approval theater.

🚨 **Trap 2:** "Full autonomy for every well-tested action" → INCORRECT. Irreversible actions still need gates.

🚨 **Trap 3:** "Branch protection is enough to prevent the agent from merging to prod" → It is ONLY one layer. Defense in depth is required.

🚨 **Trap 4:** "Classic Personal Access Tokens are OK for a production agent" → INCORRECT. Use fine-grained PAT or OIDC.

🚨 **Trap 5:** "Firewall + MCP allowlist is sufficient" → INCORRECT. You also need repo controls, workflow gates, and audit.

🚨 **Trap 6:** "Secret scanning is detection only, it does not block" → INCORRECT. Push protection BLOCKS push.

🚨 **Trap 7:** "The two-person rule is only for prod deploys" → INCORRECT. It applies to all irreversible/compliance-sensitive actions.

---

## 10. End-of-week 7 self-check

1. Draw the four autonomy levels and briefly describe each.
2. Risk matrix: Operational × Security × Compliance → provide three combination examples.
3. "Right-sizing autonomy" — explain why approve-everything is incorrect.
4. Defense in depth for agents: list the seven layers.
5. Distinguish branch protection, CODEOWNERS, required status checks, environments.
6. OIDC versus static credentials — pros/cons.
7. Fine-grained PAT versus classic PAT.
8. List five irreversible actions.
9. Two-person rule — when does it apply?
10. AI-specific risks for a code agent (five risks + mitigations).

→ A score of 8/10 indicates readiness for Week 8 (review + exam).

---

## 11. Reading resources

1. **GitHub Docs:** [Cloud agent risks and mitigations](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/risks-and-mitigations)
2. **GitHub Docs:** [Build guardrails](https://docs.github.com/en/copilot/tutorials/cloud-agent/build-guardrails)
3. **GitHub Docs:** [About branch protection rules](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
4. **GitHub Docs:** [About CODEOWNERS](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-security/customizing-your-repository/about-code-owners)
5. **GitHub Docs:** [Using environments for deployment](https://docs.github.com/en/actions/deployment/targeting-different-environments/using-environments-for-deployment)
6. **GitHub Docs:** [Secret scanning](https://docs.github.com/en/code-security/secret-scanning)
7. **GitHub Docs:** [About OpenID Connect](https://docs.github.com/en/actions/deployment/security-hardening-your-deployments/about-security-hardening-with-openid-connect)
8. **Microsoft Responsible AI:** [Responsible AI principles](https://www.microsoft.com/en-us/ai/responsible-ai)

---

**Week 7 labs:**
- Lab 20: Implement policy block + approval gate for production deploy
- Lab 21: Set up defense in depth — combine multiple layers


---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** What does 'Strictest wins' mean in Defense in Depth?
**A:** When two policy layers conflict, the more restrictive policy is applied. Registry-only overrides allow-all; Include administrators overrides admin bypass.


---

## Navigation

| | |
|---|---|
| ← Prev | [[Week-06-Multi-Agent-Orchestration|← Week 06 Multi Agent Orchestration]] |
| → Next | [[Week-08-Exam-Strategy-Review|Week 08 Exam Strategy Review →]] |
| 🔬 Related labs | [[Lab-20-Approval-Gate-Production-Deploy]] · [[Lab-21-Defense-In-Depth]] |
| 🏠 Index | [[_INDEX]] |
