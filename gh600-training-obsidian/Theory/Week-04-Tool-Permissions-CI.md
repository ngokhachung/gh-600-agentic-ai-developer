---
title: "Week 04 — Tool Permissions & CI Integration"
type: theory
week: 4
skill_cluster: "Tool Use & CI"
exam_weight: "High"
tags:
  - "#week-04"
  - "#permissions"
  - "#ci"
  - "#github-actions"
  - "#retry"
  - "#rollback"
  - "#theory"
prev: "[[Week-03-MCP-Deep-Dive]]"
next: "[[Week-05-Memory-State-Evaluation]]"
related_labs:
  - "[[Lab-11-GitHub-Actions-Agent-Trigger]]"
  - "[[Lab-12-Retry-Rollback-Pattern]]"
  - "[[Lab-13-Traceability-Artifact-Retention]]"
---

# WEEK 4 — TOOL PERMISSIONS, CI INTEGRATION & SAFE EXECUTION

> **Week 4 objective:** Complete the second skill cluster (Tool Use & Environment Interaction). Focus on permissions, CI workflows, repository and branch scope, and error handling (retry/rollback/escalation).

**Effort:** 11 hours (5 hours theory + 6 hours labs)
**Exam skill cluster:** **Skill 2 (Part 2) — Implement tool use and environment interaction (20–25%)**

---

## 1. Agent execution context

### 1.1. Copilot Cloud Agent environment

The Copilot Coding Agent runs in an **ephemeral development environment** on GitHub Actions:
- Each task = a fresh runner (Ubuntu Linux by default)
- After the task completes, the environment is destroyed
- It has access to: repository code, configured tools, allowed MCP servers
- It does NOT have access to state from prior tasks (unless persisted via artifacts)

### 1.2. Customizing the environment

File: `.github/workflows/copilot-setup-steps.yml`

Used to:
- Preinstall tools and dependencies (Node, Python, Docker, custom CLIs)
- Configure proxy servers for internet access
- Disable or customize the firewall
- Set up self-hosted runners or larger runners
- Install private dependencies that require special tokens

**Basic structure:**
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

> ⚠️ Setup steps **run WITHOUT the firewall**. Use this phase to install dependencies before the agent's task begins.

### 1.3. Runner types

| Runner | When to use |
|---|---|
| **GitHub-hosted Ubuntu** (default) | Most tasks; the firewall is built in |
| **Larger GitHub-hosted runner** | CPU- or RAM-intensive tasks, large builds |
| **Self-hosted runner (ARC)** | Needs intranet access or special environment. **The firewall will be disabled.** |
| **Windows runner** | Building Windows applications. The firewall is NOT compatible with Windows. |

> ⚠️ Common exam question: "Does the firewall still operate on a self-hosted runner?" → **NO**. You must disable the agent firewall and implement network control at the perimeter (for example, Azure private networking).

---

## 2. Agent Firewall — internet access control

### 2.1. Mechanism

The Copilot Cloud Agent has a **built-in firewall**, enabled by default, to prevent data exfiltration.

**How it works:**
- The agent issues network requests through the **Bash tool**
- The firewall checks whether the destination is in the allowlist
- If not → blocked; a warning is recorded in the PR body or comment

### 2.2. Two allowlist layers

| Layer | Description | Toggle |
|---|---|---|
| **Recommended allowlist** | Default: package registries (npm, PyPI, Maven, Cargo, ...), container registries (Docker Hub, ACR, ECR), CAs, common OS package repos | Enable/Disable |
| **Custom allowlist** | Domains you add yourself | Add/remove entries |

### 2.3. Custom allowlist format

```
# Domain (allows the domain and all subdomains)
packages.contoso.corp

# URL (restricts to a specific path)
https://packages.contoso.corp/project-1/

# Comma-separated when using an env var
packages.contoso.corp,artifacts.contoso.corp
```

**Two ways to add:**

1. **UI:** Repo Settings → Code & automation → Copilot → Cloud agent → Custom allowlist
2. **Env var (a variable, not a secret):**
   - Name: `COPILOT_AGENT_FIREWALL_ALLOW_LIST_ADDITIONS` (adds to the recommended list)
   - Name: `COPILOT_AGENT_FIREWALL_ALLOW_LIST` (replaces the recommended list)

### 2.4. Configuration at each level

| Level | Authority | Settings location |
|---|---|---|
| **Enterprise** | Top-level policy | AI Controls |
| **Organization** | Covers all repos in the org | Org Settings → Copilot → Cloud agent |
| **Repository** | Only if the org allows "Let repositories decide" | Repo Settings → Copilot → Cloud agent |

> ⚠️ An org owner can lock the setting to `Enabled` or `Disabled`, after which repo admins cannot change it.

### 2.5. Important: what the firewall does NOT cover

> 🚨 **This is a frequent exam trick:**

The firewall applies only to:
- ✅ Processes the agent starts via the Bash tool
- ✅ Inside the GitHub Actions appliance

The firewall does NOT apply to:
- ❌ MCP servers (these require a separate MCP allowlist)
- ❌ Processes started during Copilot setup steps
- ❌ Sophisticated bypass attacks

→ An answer claiming "the firewall is sufficient to protect all agent network calls" is INCORRECT.

---

## 3. Tool permissions in detail

### 3.1. Tools classified by risk

| Risk | Representative tool | Permission strategy |
|---|---|---|
| **Read-only** | `get_file_contents`, `search_code`, `list_issues` | Grant broadly |
| **Write to PR/Issue** | `create_pull_request`, `create_review`, `add_comment` | Grant as needed, per agent |
| **Write to code** | File edit tools, branch creation | Controlled; scope by branch |
| **Destructive** | Delete file, force push, delete branch | Require human approval |
| **Production-impacting** | Deploy, rotate secret, IAM change | Do NOT grant to agents, or require a mandatory gate |

### 3.2. Whitelisting tools in the agent profile

```yaml
---
name: docs-updater
description: Updates documentation based on code changes
tools:
  # Read-only
  - github.get_file_contents
  - github.search_code
  - github.list_pull_requests
  
  # Limited write — docs only
  - github.create_or_update_file  # scope further via branch protection
  - github.create_pull_request
  
  # NOT included:
  # - github.delete_file       (destructive)
  # - github.merge_pull_request (irreversible)
---

# Constraints in prompt
Only modify files under /docs/ directory. Do not touch /src/.
```

### 3.3. Combine with GitHub-level controls

The agent profile is only **one layer**. Add:

| Control | Level | Purpose |
|---|---|---|
| Branch protection | Repo | Prevent agents from pushing directly to main |
| CODEOWNERS | Repo | Require reviewers for specific paths |
| Required status checks | Repo | CI/scans must pass |
| Path-based rules | Org/Enterprise rulesets | Block modification of sensitive files |
| Secret scanning | Repo/Org | Block commits that contain secrets |

---

## 4. Repository and branch scope

### 4.1. Repository scope

A custom agent at the **repo level** (`.github/agents/`) is only usable in that repository.

**Benefits:**
- The agent specializes for the project (knows the stack and conventions)
- Permissions do not leak across repositories

### 4.2. Branch scope

Agents can be restricted by branch:

**Method 1: Branch protection rules**
```
main branch:
  - Require PR review (blocks direct push)
  - Require status checks (CI must pass)
  - Restrict who can push (excludes the agent)
```

**Method 2: In the agent prompt**
```markdown
You may only create branches with the prefix `agent/` or `copilot/`.
You may NOT push to: main, develop, release/*.
```

**Method 3: GitHub Actions conditional**
```yaml
jobs:
  agent-task:
    if: github.ref != 'refs/heads/main'
    runs-on: ubuntu-latest
```

### 4.3. File path scope

```yaml
# .github/CODEOWNERS
# Agents cannot merge alone — they need security team review
/src/auth/      @security-team
/src/payment/   @security-team @payment-team
/.github/       @platform-team

# Agents can self-merge for docs-only changes (after CI passes)
/docs/          @docs-team
*.md            @docs-team
```

---

## 5. Invoking the agent in a CI workflow

### 5.1. Trigger from a GitHub event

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
      contents: read           # Read code
      pull-requests: write     # Comment on PR
      # NOT granted: write to contents, deploy, secrets
    
    steps:
      - uses: actions/checkout@v4
      
      - name: Invoke security review agent
        uses: github/copilot-action@v1  # example
        with:
          agent: security-reviewer
          context: ${{ github.event.pull_request.html_url }}
```

### 5.2. Permissions for `GITHUB_TOKEN`

**Least-privilege principle:**

```yaml
permissions:
  contents: read         # default to read
  pull-requests: write   # grant when needed
  issues: write          # grant when needed
  # DO NOT leave the default 'write-all'
```

**Common permission scopes:**

| Permission | When the agent needs it |
|---|---|
| `contents: read` | Read code |
| `contents: write` | Modify code, push commits |
| `pull-requests: write` | Create PRs, comments, reviews |
| `issues: write` | Create/edit issues |
| `security-events: read` | Read CodeQL alerts |
| `actions: read` | Read workflow run logs |
| `id-token: write` | OIDC for cloud providers |

### 5.3. Invoke from issue or comment

A common pattern:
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

## 6. Error handling patterns

### 6.1. Retry with exponential backoff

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
- Retry ONLY idempotent operations (GET, PUT, DELETE — never POST that creates duplicate resources)
- Max 3–5 attempts to avoid runaway cost
- Exponential backoff: 1s → 2s → 4s → 8s; do not retry continuously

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
> ⚠️ Force push is usually BLOCKED by branch protection. This is a trade-off: protection prevents force push (good for audit) but makes rollback more complex. Workaround: open a revert PR.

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

### 6.3. Escalation paths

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

## 7. Traceability and accountability

### 7.1. Mandatory artifacts per agent run

| Artifact | Contents | Retention |
|---|---|---|
| **Plan** | YAML/JSON plan proposed by the agent | ≥ 90 days |
| **Execution log** | Step-by-step output | Workflow run retention (default 90d) |
| **Tool call log** | Each tool call: tool name, args, result | ≥ 90 days |
| **Decision log** | Reasoning behind each decision | ≥ 90 days |
| **Diff/output** | File changes, PR diff | In git history (forever) |
| **Test/scan results** | CI artifacts | ≥ 90 days |

### 7.2. Upload artifact pattern

```yaml
- name: Upload agent artifacts
  if: always()  # even on failure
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

Every agent commit should include:

```
Co-authored-by: copilot-swe-agent[bot] <198982749+Copilot@users.noreply.github.com>
Agent-Profile: security-reviewer
Agent-Session: abc123def456
Plan-Reference: .agent/plans/2026-05-15-issue-42.yaml
```

→ Three months later, the source can still be traced during audit.

---

## 8. Common exam traps

🚨 **Trap 1:** "Grant `permissions: write-all` for simplicity" → INCORRECT. Apply least privilege.

🚨 **Trap 2:** "The firewall covers MCP servers" → INCORRECT. MCP requires its own allowlist.

🚨 **Trap 3:** "Disable the firewall for a Windows runner" → CORRECT (the firewall is not compatible with Windows), but you must implement alternative network controls.

🚨 **Trap 4:** "Retry indefinitely until success" → INCORRECT. There must be a max attempts limit.

🚨 **Trap 5:** "Rollback via force push" → Problem: branch protection usually blocks force push.

🚨 **Trap 6:** "Agent setup steps are also blocked by the firewall" → INCORRECT. Setup steps run WITHOUT the firewall (this is the distinction).

🚨 **Trap 7:** "Self-hosted runners still have the agent firewall" → INCORRECT. The firewall only operates inside the GitHub Actions appliance.

---

## 9. End-of-week 4 self-check

1. Are agent setup steps subject to firewall control? Why or why not?
2. Distinguish `COPILOT_AGENT_FIREWALL_ALLOW_LIST_ADDITIONS` from `COPILOT_AGENT_FIREWALL_ALLOW_LIST`.
3. What does the agent firewall cover, and what does it NOT cover?
4. Why are self-hosted runners incompatible with the built-in agent firewall?
5. List four mechanisms for scoping an agent by branch.
6. The least-privilege principle for `GITHUB_TOKEN` permissions — give an example.
7. Retry pattern: why should only idempotent operations be retried? Give an example of an operation that should NOT be retried.
8. Rolling back with `git revert` versus `git reset --hard` + force push — which fits better with branch protection?
9. What should be done in the escalation path when all retries/rollbacks fail?
10. List the six mandatory artifacts that must be produced per agent run.

→ A score of 8/10 indicates readiness for Week 5.

---

## 10. Reading resources

1. **GitHub Docs:** [Configure the development environment](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/customize-the-agent-environment)
2. **GitHub Docs:** [Customizing or disabling the firewall](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/customize-the-agent-firewall)
3. **GitHub Docs:** [Copilot allowlist reference](https://docs.github.com/en/copilot/reference/copilot-allowlist-reference)
4. **GitHub Docs:** [Configure secrets and variables for Copilot cloud agent](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/configure-secrets)
5. **GitHub Docs:** [GITHUB_TOKEN permissions](https://docs.github.com/en/actions/security-guides/automatic-token-authentication)
6. **GitHub Docs:** [About branch protection rules](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)

---

**Week 4 labs:**
- Lab 11: Create a GitHub Actions workflow that invokes an agent from a PR
- Lab 12: Implement a retry + rollback pattern
- Lab 13: Set up traceability — artifacts for every agent action

---

## Navigation

| | |
|---|---|
| ← Prev | [[Week-03-MCP-Deep-Dive|← Week 03 MCP Deep Dive]] |
| → Next | [[Week-05-Memory-State-Evaluation|Week 05 Memory State Evaluation →]] |
| 🔬 Related labs | [[Lab-11-GitHub-Actions-Agent-Trigger]] · [[Lab-12-Retry-Rollback-Pattern]] · [[Lab-13-Traceability-Artifact-Retention]] |
| 🏠 Index | [[_INDEX]] |
