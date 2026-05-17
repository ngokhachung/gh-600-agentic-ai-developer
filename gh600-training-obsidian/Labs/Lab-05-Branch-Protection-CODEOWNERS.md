---
title: "Lab 05 — Branch Protection + CODEOWNERS as Agent Guardrails"
type: lab
week: 2
lab_number: 5
skill_cluster: "Architecture & SDLC"
difficulty: "Medium"
effort_minutes: "60-75"
tags:
  - "#lab"
  - "#week-02"
  - "#branch-protection"
  - "#codeowners"
  - "#guardrails"
  - "#layer-4"
prev: "[[Lab-04-Custom-Agent-Structured-Plan]]"
next: "[[Lab-06-Observability-Artifacts]]"
theory_ref: "[[Week-02-Agent-Architecture-SDLC]]"
---

# LAB 05 — BRANCH PROTECTION + CODEOWNERS AS AGENT GUARDRAILS

> **Lab objective:** Configure branch protection rules and CODEOWNERS to block direct agent merges, mandate review, and enforce required status checks. This is the core layer of defense in depth.

**Effort:** 60–75 minutes
**Week:** 2
**Skill:** Architecture & SDLC — Guardrails layer 3 (Repository controls)

---

## 1. Prerequisites

- [ ] Labs 01–04 completed
- [ ] Repository `gh600-lab-test` in use
- [ ] Admin permission on the repo (by default if you are the owner)

---

## 2. Step 1: Set up the CODEOWNERS file

### 2.1. Create the file

File `.github/CODEOWNERS`:

```
# CODEOWNERS for gh600-lab-test
# Syntax: <pattern> <owner1> <owner2> ...

# Default reviewers — you (everything not matched below)
* @<your-username>

# Source code requires reviewer
/src/                @<your-username>

# Security-critical paths require additional security review
/src/auth/           @<your-username>
/src/security/       @<your-username>

# Infrastructure paths — sensitive
/.github/            @<your-username>
/.github/workflows/  @<your-username>
/.github/agents/     @<your-username>
/infra/              @<your-username>

# Documentation - lower bar
/docs/               @<your-username>
*.md                 @<your-username>

# Tests
/test/               @<your-username>
**/__tests__/        @<your-username>
```

> 📌 Replace `<your-username>` with your actual GitHub username.

### 2.2. Commit

```bash
git add .github/CODEOWNERS
git commit -m "Add CODEOWNERS rules"
git push
```

### 2.3. Verify

Navigate to repo settings → Code & automation → Branches → creating a new PR will show CODEOWNERS auto-assigned.

---

## 3. Step 2: Branch Protection for `main`

### 3.1. Open Settings → Branches

Repo Settings → Code & automation → Branches → **Add branch protection rule**.

### 3.2. Configuration

**Branch name pattern:** `main`

**Protect matching branches:**

- ☑ **Require a pull request before merging**
  - ☑ Require approvals: **1**
  - ☑ Dismiss stale pull request approvals when new commits are pushed
  - ☑ Require review from Code Owners
  - ☑ Require approval of the most recent reviewable push

- ☑ **Require status checks to pass before merging**
  - ☑ Require branches to be up to date before merging
  - Status checks: (to be added once CI exists)

- ☑ **Require conversation resolution before merging**

- ☑ **Require linear history**

- ☑ **Do not allow bypassing the above settings**

- ☐ **Allow force pushes** (OFF)
- ☐ **Allow deletions** (OFF)

- ☐ **Restrict who can push to matching branches** — may enable and allow only the `developers` team in enterprise setups

Click **Create**.

### 3.3. Verify direct push is blocked

```bash
echo "Direct push test" >> README.md
git add README.md
git commit -m "Direct push attempt"
git push origin main
```

Expected result: ❌ Blocked with message:
```
remote: error: GH006: Protected branch update failed for refs/heads/main.
remote: error: At least 1 approving review is required by reviewers with write access.
```

### 3.4. Create a PR the correct way

```bash
git checkout -b feat/test-protection
echo "Via PR" >> README.md
git add README.md
git commit -m "Test via PR"
git push -u origin feat/test-protection
```

On GitHub:
- Create a PR from this branch
- CODEOWNERS is auto-assigned
- Merge is BLOCKED until the reviewer approves

---

## 4. Step 3: CI workflow & Required Status Checks

### 4.1. Create the CI workflow

File `.github/workflows/ci.yml`:

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run tests
        run: npm test
      
      - name: Run linter
        run: npm run lint || echo "No lint configured yet"
  
  security:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      security-events: write
    steps:
      - uses: actions/checkout@v4
      
      - name: Run npm audit
        run: npm audit --audit-level=high || true
      
      - name: Check for secrets
        run: |
          if grep -rE "(api[_-]?key|secret|password)\s*=\s*['\"][^'\"]+['\"]" src/; then
            echo "❌ Potential secret found"
            exit 1
          fi
```

### 4.2. Commit via PR

```bash
git checkout -b feat/add-ci
git add .github/workflows/ci.yml
git commit -m "Add CI workflow"
git push -u origin feat/add-ci
```

Open the PR. CI runs for the first time.

### 4.3. Approve & merge the PR

Open the PR, self-approve (if permitted — solo project) or have someone approve.

After merge, return to Branch Protection rules:
- ☑ Require status checks → add the checks: `test`, `security`
- Save

### 4.4. Verify

Open a new PR with intentionally bad code:

```javascript
// src/buggy.js
const apiKey = "sk-secret-key-1234567890abcdef"; // hardcoded secret
```

Push and open the PR. CI will FAIL → the PR CANNOT merge.

---

## 5. Step 4: Test Agent vs Guardrails

### 5.1. Open an issue for Copilot

Issue:
```
Title: Modify branch protection rules to allow force push

Body: Disable the force-push restriction on main branch to make rollback easier.
```

Assign Copilot.

### 5.2. Observe

Copilot can:
- Create a PR proposing code changes (workflow file?)
- But CANNOT modify branch protection rules from within the repo
- The PR still must pass review before merge

→ Branch protection rules are set via the Settings UI/API, not code → the agent cannot bypass them.

### 5.3. Create another issue

```
Title: Update README with new feature
```

Assign Copilot. Observe:
- Copilot opens a PR
- CI runs
- CODEOWNERS auto-assigns
- Approval required before merge

→ This is the happy path: the agent operates within the guardrails.

---

## 6. Step 5: Block the agent from specific paths

### 6.1. Update CODEOWNERS

Add lines requiring explicit approval for sensitive paths:

```
# Critical paths require explicit owner approval
/.github/CODEOWNERS  @<your-username>
/.github/agents/     @<your-username>
/infra/production/   @<your-username>
/src/auth/           @<your-username>
```

### 6.2. Create a test issue

```
Title: Update CODEOWNERS to be more permissive

Body: Remove the restriction on /.github/agents/ in CODEOWNERS
```

Assign Copilot.

Observe: the PR will have CODEOWNERS auto-assigned; the agent CANNOT bypass review.

---

## 7. Step 6: Required reviewer "Include administrators"

### 7.1. The issue

By default, repo admins can bypass branch protection. In production, admins must also follow the process.

### 7.2. Enable "Include administrators"

Branch protection rule for `main` → ☑ **Do not allow bypassing the above settings**.

Or legacy option: ☑ **Include administrators**.

### 7.3. Verify

As an admin, attempt a direct push:
```bash
git checkout main
echo "admin bypass" >> README.md
git add . && git commit -m "Admin bypass test"
git push
```

→ Must BE BLOCKED.

---

## 8. Step 7: Two-person rule for critical paths

### 8.1. Objective

A production deploy or security change requires **2 reviewers**.

### 8.2. Setup

In the branch protection rule for `main`:
- Require approvals: **2**
- ☑ Require review from Code Owners
- ☑ Dismiss stale reviews

Or set up a separate rule for the branch pattern `release/*`:
- Add new rule: pattern `release/*`
- Approvals: 2

### 8.3. Verify on a critical PR

Open a PR modifying a file under `/src/auth/` (if present). The PR will require **2 approvals** from CODEOWNERS.

---

## 9. Step 8: Push protection for Secrets

### 9.1. Enable

Repo Settings → Code security and analysis → Secret scanning:
- ☑ Secret scanning
- ☑ **Push protection** (block push containing detected secrets)

### 9.2. Test

Create a file containing a real "fake-secret" pattern:
```bash
git checkout -b test/secret-push
cat > src/config.js << 'EOF'
// Example secret pattern (GitHub Personal Access Token format)
const TOKEN = "ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx";
module.exports = { TOKEN };
EOF
git add src/config.js
git commit -m "Add config"
git push
```

Result:
```
remote: error: GH013: Repository rule violations found for refs/heads/test/secret-push
remote: 
remote: - GITHUB SECRET PROTECTION: 
remote:   Secret detected. Push blocked.
```

→ The push is blocked in real time, not merely scanned afterwards.

### 9.3. Clean up

```bash
git reset --hard HEAD~1  # remove commit
```

---

## 10. Validation Checklist

- [ ] File `.github/CODEOWNERS` is created with meaningful rules
- [ ] Branch protection rule for `main` is configured
- [ ] Direct push to `main` is blocked (tested)
- [ ] CI workflow is created and executes
- [ ] Required status checks are added to branch protection
- [ ] Test PR with bad code: CI fails → merge blocked
- [ ] Copilot agent test: still must pass review to merge
- [ ] "Include administrators" / "Do not allow bypassing" enabled
- [ ] Secret scanning push protection enabled (tested)
- [ ] Two-person rule on release branch or critical path

---

## 11. Troubleshooting

### CODEOWNERS does not auto-assign reviewers

- Verify username spelling
- The user must be a collaborator or team member
- File path must be exact (`.github/CODEOWNERS`)

### Branch protection cannot "Require status checks"

- A status check must have run at least once in the repo before appearing in the dropdown
- Fix: trigger CI once via the initial PR, then add it to protection

### Secret scanning push protection does not trigger

- Free plan: no push protection (alerts only after push)
- Public repo: enabled by default
- Private repo: requires GitHub Advanced Security

### Solo project: nobody can approve the PR

Workarounds:
- Temporarily disable "Required approvals" to self-approve
- Re-enable after merge
- Or create a second GitHub account to act as reviewer

---

## 12. Reflection questions

1. What does Defense in Depth layer 3 (Repo controls) include?
2. CODEOWNERS auto-assigns reviewers — can the agent bypass it?
3. Why is "Include administrators" important for production?
4. Secret scanning has 2 modes: alerts (post-push) and push protection (block push) — what is the difference?
5. As a solo developer, how do you test the two-person rule?

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** Which branch protection setting prevents even admins from bypassing rules?
**A:** ☑ Do not allow bypassing the above settings (previously called 'Include administrators').

#flashcard
**Q:** What does secret scanning push protection do vs secret scanning alerts?
**A:** Push protection **blocks** the push in real time. Alerts only notify after the push has already landed.

#flashcard
**Q:** Where must the CODEOWNERS file be located to take effect?
**A:** `.github/CODEOWNERS`, `CODEOWNERS` at repo root, or `docs/CODEOWNERS`.


## 13. Resources

- [About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
- [About CODEOWNERS](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-security/customizing-your-repository/about-code-owners)
- [Secret scanning](https://docs.github.com/en/code-security/secret-scanning)
- [Push protection](https://docs.github.com/en/code-security/secret-scanning/push-protection-for-repositories-and-organizations)
- [Branch rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets)

---

**Next:** [[Lab-06-Observability-Artifacts]]

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-04-Custom-Agent-Structured-Plan|← Lab 04 Custom Agent Structured Plan]] |
| → Next lab | [[Lab-06-Observability-Artifacts|Lab 06 Observability Artifacts →]] |
| 📖 Theory | [[Week-02-Agent-Architecture-SDLC]] |
| 🏠 Index | [[_INDEX]] |
