---
title: "Lab 12 — Implement the Retry + Rollback Pattern"
type: lab
week: 4
lab_number: 12
skill_cluster: "Tool Use & CI"
difficulty: "Medium"
effort_minutes: "75-90"
tags:
  - "#lab"
  - "#week-04"
  - "#retry"
  - "#rollback"
  - "#resilience"
  - "#escalation"
  - "#idempotency"
prev: "[[Lab-11-GitHub-Actions-Agent-Trigger]]"
next: "[[Lab-13-Traceability-Artifact-Retention]]"
theory_ref: "[[Week-04-Tool-Permissions-CI]]"
---

# LAB 12 — IMPLEMENT THE RETRY + ROLLBACK PATTERN

> **Lab objective:** Build resilient agent execution with retry + exponential backoff, a rollback strategy compatible with branch protection, and an escalation path when everything fails.

**Effort:** 75–90 minutes
**Week:** 4
**Skill:** Tool Use & CI — Error handling resilience

---

## 1. Prerequisites

- [ ] Labs 01–11 completed
- [ ] Repo `gh600-lab-test` with active branch protection
- [ ] Basic understanding of idempotent operations

---

## 2. Step 1: Retry with Exponential Backoff

### 2.1. When to retry

| Error | Retry? | Why |
|---|---|---|
| Network timeout (transient) | ✅ Yes | Self-healing |
| 5xx server error | ✅ Yes | May be temporary |
| Rate limit (429) | ✅ Yes, with backoff | Wait for window to open |
| 401 unauthorized | ❌ No | Wrong token; retry is pointless |
| 403 forbidden | ❌ No | Permission issue; cannot self-correct |
| 404 not found | ⚠️ Maybe | Resource may be being created |
| 422 validation error | ❌ No | Bad input; retry won't fix it |

### 2.2. Workflow with retry

File `.github/workflows/retry-pattern.yml`:

```yaml
name: Retry Pattern Demo

on:
  workflow_dispatch:

permissions:
  contents: read

jobs:
  api-call-with-retry:
    runs-on: ubuntu-latest
    steps:
      - name: API call with retry (using nick-fields/retry@v3)
        uses: nick-fields/retry@v3
        with:
          timeout_minutes: 5
          max_attempts: 5
          retry_wait_seconds: 10
          retry_on: error
          command: |
            curl -fsS \
              --retry 3 \
              --retry-delay 5 \
              --max-time 30 \
              https://api.github.com/zen
      
      - name: Exponential backoff manual
        run: |
          for ATTEMPT in 1 2 3 4 5; do
            echo "Attempt $ATTEMPT..."
            
            if curl -fsS https://api.github.com/zen > /tmp/result.txt; then
              echo "✅ Success on attempt $ATTEMPT"
              cat /tmp/result.txt
              exit 0
            fi
            
            # Exponential backoff: 1, 2, 4, 8, 16 seconds
            WAIT=$((2 ** (ATTEMPT - 1)))
            echo "❌ Failed. Waiting ${WAIT}s before retry..."
            sleep $WAIT
          done
          
          echo "💀 All retries exhausted"
          exit 1
```

### 2.3. Test

Run the workflow manually. Observe the logs for both patterns.

---

## 3. Step 2: Idempotency

### 3.1. Idempotent vs Non-idempotent

**Idempotent (safe to retry):**
- GET (read)
- PUT (replace)
- DELETE (already-deleted is still OK)
- File overwrite

**Non-idempotent (RETRY IS DANGEROUS):**
- POST (create resource) — retry may create duplicates
- INSERT into a DB without a unique constraint
- Send email
- Charge credit card

### 3.2. Make non-idempotent operations safe

**Pattern: Idempotency key**

```yaml
- name: Create issue with idempotency
  env:
    IDEMPOTENCY_KEY: ${{ github.run_id }}-${{ github.job }}
  run: |
    # Check if the issue is already created (search by key in body)
    EXISTING=$(gh issue list --search "in:body $IDEMPOTENCY_KEY" --json number --jq '.[0].number')
    
    if [ -n "$EXISTING" ]; then
      echo "Issue already created: #$EXISTING (idempotent)"
      exit 0
    fi
    
    # Create new
    gh issue create \
      --title "Test" \
      --body "$IDEMPOTENCY_KEY: ..."
```

**Pattern: Check before create**

```bash
# Before retry
EXISTS=$(check_if_exists)
if [ "$EXISTS" = "true" ]; then
  exit 0  # already exists, skip
fi
do_action
```

---

## 4. Step 3: Rollback strategies

### 4.1. Strategy A: Git revert (recommended)

```yaml
- name: Rollback via revert
  if: failure()
  env:
    BAD_SHA: ${{ steps.deploy.outputs.commit }}
  run: |
    # Create a new branch containing the revert commit
    git checkout -b "revert-${BAD_SHA:0:7}"
    git revert --no-edit "$BAD_SHA"
    git push -u origin "revert-${BAD_SHA:0:7}"
    
    # Create the revert PR
    gh pr create \
      --title "Revert: $BAD_SHA" \
      --body "Auto-rollback due to failed deploy" \
      --label "rollback,priority-high"
```

**Pros:**
- Compatible with branch protection (no force push)
- History is preserved
- Clear audit trail

**Cons:**
- Requires a PR (may be slower if approval is required)

### 4.2. Strategy B: Reset (force push) — NOT recommended for protected branches

```bash
# WARNING: Only use if the branch is not protected
git reset --hard $LAST_GOOD_SHA
git push --force-with-lease
```

→ **DO NOT use on main**. Branch protection will block it.

### 4.3. Strategy C: Forward fix

```bash
# Instead of revert, push a fix commit
echo "Fix the issue..." > fix.txt
git add fix.txt
git commit -m "Forward fix for issue X"
```

Suitable when:
- The bug is small and a fix is quick
- Revert would undo other changes that have not failed

### 4.4. Strategy D: Application-level rollback

```yaml
- name: Deploy
  id: deploy
  run: ./deploy.sh new-version

- name: Smoke test
  id: smoke
  run: ./smoke-test.sh

- name: Rollback (app-level)
  if: failure() && steps.deploy.outcome == 'success'
  run: |
    # Don't touch git, just redeploy old version
    ./deploy.sh previous-version
    
    # Log incident
    echo "Rolled back from new-version to previous-version" \
      >> rollback-log.txt
```

→ Code remains on main, but the running version is the older one.

---

## 5. Step 4: End-to-end Deploy + Rollback workflow

### 5.1. File `.github/workflows/deploy-with-rollback.yml`:

```yaml
name: Deploy with Rollback

on:
  workflow_dispatch:
    inputs:
      target_sha:
        description: 'Commit SHA to deploy'
        required: true

permissions:
  contents: write
  pull-requests: write
  deployments: write
  issues: write

jobs:
  deploy:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    outputs:
      deploy_status: ${{ steps.deploy.outcome }}
      previous_sha: ${{ steps.snapshot.outputs.previous_sha }}
    
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      
      - name: Snapshot current state
        id: snapshot
        run: |
          # Get current production SHA (simulated)
          # In real use: query the deployment API
          PREV_SHA=$(git rev-parse HEAD~1 2>/dev/null || echo "$(git rev-parse HEAD)")
          echo "previous_sha=$PREV_SHA" >> $GITHUB_OUTPUT
          echo "Snapshot SHA: $PREV_SHA"
      
      - name: Deploy with retry
        id: deploy
        uses: nick-fields/retry@v3
        with:
          timeout_minutes: 15
          max_attempts: 3
          retry_wait_seconds: 30
          command: |
            echo "Deploying SHA ${{ github.event.inputs.target_sha }}..."
            # Simulate deploy
            sleep 5
            # Simulate occasional failure for testing
            if [ "${{ github.event.inputs.target_sha }}" = "fail" ]; then
              echo "❌ Deploy failed"
              exit 1
            fi
            echo "✅ Deploy succeeded"
      
      - name: Smoke test
        id: smoke
        if: steps.deploy.outcome == 'success'
        run: |
          echo "Running smoke tests..."
          sleep 3
          echo "✅ Smoke tests passed"
  
  rollback:
    needs: deploy
    if: always() && needs.deploy.outputs.deploy_status == 'failure'
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      
      - name: Create revert PR
        env:
          BAD_SHA: ${{ github.event.inputs.target_sha }}
          GOOD_SHA: ${{ needs.deploy.outputs.previous_sha }}
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        run: |
          # Generate revert branch name
          BRANCH="rollback/${BAD_SHA:0:7}-$(date +%s)"
          git checkout -b "$BRANCH"
          
          # Create rollback documentation
          mkdir -p .agent
          cat > .agent/rollback-log.md <<EOF
          # Rollback Log
          
          - **Bad SHA:** $BAD_SHA
          - **Rollback to:** $GOOD_SHA
          - **Triggered by:** ${{ github.actor }}
          - **Time:** $(date -u --iso-8601=seconds)
          - **Workflow run:** ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}
          EOF
          
          git add .agent/rollback-log.md
          git commit -m "Rollback: revert $BAD_SHA, restore $GOOD_SHA"
          git push -u origin "$BRANCH"
          
          # Create PR
          gh pr create \
            --title "🚨 ROLLBACK: deploy failure at ${BAD_SHA:0:7}" \
            --body "Auto-rollback triggered.

          Bad SHA: \`$BAD_SHA\`
          Rolling back to: \`$GOOD_SHA\`
          
          See: \`.agent/rollback-log.md\`" \
            --label "rollback,priority-high"
  
  escalate:
    needs: [deploy, rollback]
    if: always() && needs.rollback.result == 'failure'
    runs-on: ubuntu-latest
    
    steps:
      - name: Create incident issue
        uses: actions/github-script@v7
        with:
          script: |
            await github.rest.issues.create({
              owner: context.repo.owner,
              repo: context.repo.repo,
              title: '🚨 [INCIDENT] Deploy + Rollback both failed',
              body: `Both deploy and auto-rollback failed.
              
              **Workflow run:** ${context.serverUrl}/${context.repo.owner}/${context.repo.repo}/actions/runs/${context.runId}
              
              **Action required:** Manual investigation needed.
              
              **Bad SHA:** ${{ github.event.inputs.target_sha }}
              
              cc: @${{ github.actor }}`,
              labels: ['incident', 'priority-critical', 'needs-human']
            });
```

### 5.2. Test 3 scenarios

**Scenario 1: Happy path**
- Run with `target_sha` = any SHA (not "fail")
- Expected: deploy succeeds, no rollback

**Scenario 2: Deploy fails → rollback**
- Run with `target_sha` = `fail`
- Expected: deploy fails after 3 retries, rollback PR created

**Scenario 3: Rollback also fails → escalate**
- Simulate by temporarily disabling write permission
- Expected: incident issue created

---

## 6. Step 5: Escalation path

### 6.1. 3-tier escalation

```yaml
on_failure:
  tier_1_auto_recover:
    - retry exponential backoff
    - if recover: continue, log warning
  
  tier_2_self_heal:
    - retry exhausted → trigger rollback
    - if rollback succeeds: notify, close as "auto-recovered"
  
  tier_3_human:
    - rollback fails → create incident issue
    - notify on-call (Slack/PagerDuty via webhook)
    - pause downstream workflows
```

### 6.2. Notify via Slack (optional)

```yaml
- name: Slack notify on incident
  if: failure()
  uses: slackapi/slack-github-action@v1
  with:
    payload: |
      {
        "text": "🚨 Deploy failed for ${{ github.repository }}",
        "blocks": [
          {
            "type": "section",
            "text": {
              "type": "mrkdwn",
              "text": "*Deploy failed* in ${{ github.repository }}\nRun: ${{ github.run_url }}"
            }
          }
        ]
      }
  env:
    SLACK_WEBHOOK_URL: ${{ secrets.SLACK_WEBHOOK_URL }}
```

---

## 7. Step 6: Test bypassing branch protection for a hotfix

### 7.1. Scenario

Production fire; emergency hotfix needs to bypass review.

### 7.2. Pattern: Emergency bypass workflow

File `.github/workflows/emergency-hotfix.yml`:

```yaml
name: Emergency Hotfix

on:
  workflow_dispatch:
    inputs:
      reason:
        description: 'Reason (will be in audit log)'
        required: true
      
      patch_url:
        description: 'URL to patch file'
        required: true

# CRITICAL: only a specific user may run this
permissions:
  contents: write
  issues: write

jobs:
  bypass-and-fix:
    runs-on: ubuntu-latest
    if: github.actor == 'on-call-engineer'   # restrict to specific person
    environment: emergency-hotfix   # required approval
    
    steps:
      - name: Audit log entry
        run: |
          echo "🚨 EMERGENCY HOTFIX TRIGGERED"
          echo "Actor: ${{ github.actor }}"
          echo "Reason: ${{ github.event.inputs.reason }}"
          echo "Time: $(date -u)"
      
      - uses: actions/checkout@v4
      
      - name: Apply patch
        run: |
          curl -L "${{ github.event.inputs.patch_url }}" -o /tmp/patch.diff
          git apply /tmp/patch.diff
          git config user.email "emergency@example.com"
          git config user.name "Emergency Hotfix"
          git add -A
          git commit -m "EMERGENCY: ${{ github.event.inputs.reason }}"
      
      - name: Push (assumes admin bypass enabled)
        run: |
          # Note: only works if admin has bypass permission
          # In practice: branch protection should NOT include admin bypass
          # Safer pattern: create a high-priority PR, auto-approve if on-call
          git push origin main
      
      - name: Post-action: create retroactive PR for review
        run: |
          gh issue create \
            --title "[POST-INCIDENT] Review hotfix: ${{ github.event.inputs.reason }}" \
            --body "Hotfix was applied. Please review retroactively.\nRun: ${{ github.run_url }}" \
            --label "post-incident-review,priority-high"
```

> ⚠️ **Reality check:** Bypassing branch protection should be AVOIDED. Better pattern:
> - Branch protection does NOT include admin
> - "Emergency" = still via PR, but auto-approved if on-call + paged
> - After the incident, conduct a retroactive post-mortem

---

## 8. Validation Checklist

- [ ] Retry workflow with `nick-fields/retry@v3` tested
- [ ] Manual exponential backoff implemented
- [ ] Idempotency key pattern understood (via example)
- [ ] Rollback via `git revert` + PR — tested
- [ ] Rollback via force push — understand why NOT used for protected branches
- [ ] Deploy + auto-rollback workflow has run
- [ ] 3-tier escalation path set up
- [ ] Incident issue auto-created when both deploy + rollback fail
- [ ] (Optional) Slack notify configured
- [ ] Understand trade-off: branch protection vs emergency hotfix

---

## 9. Troubleshooting

### Retry does not work — fails immediately

- Check `retry_on: error` (default), or `timeout`, `any`
- Check `max_attempts` is sufficient
- Does the action exit with a non-zero exit code correctly?

### Rollback PR is created but does not auto-merge

That is **expected**. The rollback PR must pass review (branch protection). It can be auto-approved via a workflow if permissions are set up well, but that is risky.

### Force push fails on main

Correct — branch protection blocks it. This is a feature, not a bug. Use git revert.

### Workflow `if: github.actor == 'specific-user'` does not trigger

- Check the `github.actor` value (case sensitive)
- The action does not run if the condition fails, with no error

---

## 10. Reflection questions

1. When is retry safe, and when is it dangerous?
2. Branch protection blocks force push — trade-off between "audit history" vs "easy rollback"?
3. Git revert vs reset — which do you choose and why?
4. Emergency hotfix: what is the best practice to be both fast and audit-able?
5. 3-tier escalation: why is it important to clearly separate boundaries?

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** Which HTTP error codes are safe to retry, and which are not?
**A:** Safe: 429 (rate limit), 5xx (server error), network timeout. NOT safe: 401 (auth), 403 (forbidden), 422 (validation).

#flashcard
**Q:** Why is `git reset --hard` + force push NOT recommended for production rollback?
**A:** Branch protection blocks force pushes to protected branches. Use `git revert` + PR instead — preserves history and is audit-friendly.

#flashcard
**Q:** Describe the 3-tier escalation pattern.
**A:** Tier 1: auto-retry. Tier 2: auto-rollback. Tier 3: human escalation via incident issue + on-call alert.


## 11. Resources

- [nick-fields/retry action](https://github.com/nick-fields/retry)
- [GitHub Actions error handling](https://docs.github.com/en/actions/using-jobs/using-conditions-to-control-job-execution)
- [Conditional jobs](https://docs.github.com/en/actions/learn-github-actions/expressions)
- [`if: failure()` conditions](https://docs.github.com/en/actions/learn-github-actions/expressions#status-check-functions)

---

**Next:** [[Lab-13-Traceability-Artifact-Retention]]

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-11-GitHub-Actions-Agent-Trigger|← Lab 11 GitHub Actions Agent Trigger]] |
| → Next lab | [[Lab-13-Traceability-Artifact-Retention|Lab 13 Traceability Artifact Retention →]] |
| 📖 Theory | [[Week-04-Tool-Permissions-CI]] |
| 🏠 Index | [[_INDEX]] |
