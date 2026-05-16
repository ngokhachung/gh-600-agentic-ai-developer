# LAB 12 — IMPLEMENT RETRY + ROLLBACK PATTERN

> **Mục tiêu lab:** Triển khai resilient agent execution với retry exponential backoff, rollback strategy phù hợp với branch protection, và escalation path khi mọi thứ fail.

**Thời lượng:** 75–90 phút
**Tuần:** 4
**Skill:** Tool Use & CI — Error handling resilience

---

## 1. Prerequisites

- [ ] Labs 01–11 đã xong
- [ ] Repo `gh600-lab-test` với branch protection active
- [ ] Hiểu cơ bản về idempotent operations

---

## 2. Bước 1: Retry với Exponential Backoff

### 2.1. Khi nào retry

| Lỗi | Retry? | Vì sao |
|---|---|---|
| Network timeout (transient) | ✅ Yes | Self-healing |
| 5xx server error | ✅ Yes | Có thể tạm thời |
| Rate limit (429) | ✅ Yes, with backoff | Đợi window mở |
| 401 unauthorized | ❌ No | Token sai, retry vô ích |
| 403 forbidden | ❌ No | Permission, không tự sửa |
| 404 not found | ⚠️ Maybe | Resource có thể đang được tạo |
| 422 validation error | ❌ No | Input sai, retry không sửa |

### 2.2. Workflow với retry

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

Run workflow manually. Quan sát logs cho cả 2 patterns.

---

## 3. Bước 2: Idempotency

### 3.1. Idempotent vs Non-idempotent

**Idempotent (retry an toàn):**
- GET (đọc)
- PUT (replace)
- DELETE (xóa — đã xóa rồi vẫn OK)
- File overwrite

**Non-idempotent (RETRY NGUY HIỂM):**
- POST (tạo resource) — retry có thể tạo duplicate
- INSERT vào DB không có unique constraint
- Send email
- Charge credit card

### 3.2. Make non-idempotent operations safe

**Pattern: Idempotency key**

```yaml
- name: Create issue with idempotency
  env:
    IDEMPOTENCY_KEY: ${{ github.run_id }}-${{ github.job }}
  run: |
    # Check if issue already created (search by key in body)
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
  exit 0  # đã có, skip
fi
do_action
```

---

## 4. Bước 3: Rollback strategies

### 4.1. Strategy A: Git revert (recommended)

```yaml
- name: Rollback via revert
  if: failure()
  env:
    BAD_SHA: ${{ steps.deploy.outputs.commit }}
  run: |
    # Tạo branch mới với revert commit
    git checkout -b "revert-${BAD_SHA:0:7}"
    git revert --no-edit "$BAD_SHA"
    git push -u origin "revert-${BAD_SHA:0:7}"
    
    # Tạo PR revert
    gh pr create \
      --title "Revert: $BAD_SHA" \
      --body "Auto-rollback due to failed deploy" \
      --label "rollback,priority-high"
```

**Pros:**
- Compatible với branch protection (không force push)
- History preserved
- Audit trail rõ ràng

**Cons:**
- Cần PR (có thể chậm hơn nếu cần approval)

### 4.2. Strategy B: Reset (force push) — NOT recommended cho protected branch

```bash
# WARNING: Chỉ dùng nếu branch không protected
git reset --hard $LAST_GOOD_SHA
git push --force-with-lease
```

→ **KHÔNG dùng trên main**. Branch protection sẽ chặn.

### 4.3. Strategy C: Forward fix

```bash
# Thay vì revert, push commit fix
echo "Fix the issue..." > fix.txt
git add fix.txt
git commit -m "Forward fix for issue X"
```

Phù hợp khi:
- Bug nhỏ, fix nhanh
- Revert sẽ undo changes khác chưa fail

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

→ Code vẫn ở main, nhưng running version là cũ.

---

## 5. Bước 4: Workflow tổng hợp Deploy + Rollback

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
          # In real: query deployment API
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
- Run với `target_sha` = SHA bất kỳ (không phải "fail")
- Expected: deploy thành công, không rollback

**Scenario 2: Deploy fail → rollback**
- Run với `target_sha` = `fail`
- Expected: deploy fail sau 3 retries, rollback PR tạo

**Scenario 3: Cả rollback fail → escalate**
- Simulate bằng cách tạm tắt write permission
- Expected: issue incident tạo

---

## 6. Bước 5: Escalation path

### 6.1. 3-tier escalation

```yaml
on_failure:
  tier_1_auto_recover:
    - retry exponential backoff
    - if recover: continue, log warning
  
  tier_2_self_heal:
    - retry exhausted → trigger rollback
    - if rollback success: notify, close as "auto-recovered"
  
  tier_3_human:
    - rollback fail → create incident issue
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

## 7. Bước 6: Test bypass branch protection cho hot fix

### 7.1. Scenario

Production fire, cần emergency hotfix bypass review.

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

# CRITICAL: chỉ specific user mới được run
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
          # Note: chỉ work nếu admin có quyền bypass
          # Trong thực tế: branch protection nên KHÔNG include admin bypass
          # Pattern an toàn hơn: create PR cao priority, auto-approve nếu là on-call
          git push origin main
      
      - name: Post-action: create retroactive PR for review
        run: |
          gh issue create \
            --title "[POST-INCIDENT] Review hotfix: ${{ github.event.inputs.reason }}" \
            --body "Hotfix was applied. Please review retroactively.\nRun: ${{ github.run_url }}" \
            --label "post-incident-review,priority-high"
```

> ⚠️ **Reality check:** Bypass branch protection nên TRÁNH. Pattern tốt hơn:
> - Branch protection KHÔNG include admin
> - "Emergency" = vẫn qua PR, nhưng auto-approve nếu on-call + paged
> - Sau incident, post-mortem retroactively

---

## 8. Validation Checklist

- [ ] Workflow retry với `nick-fields/retry@v3` đã test
- [ ] Manual exponential backoff đã implement
- [ ] Idempotency key pattern hiểu (qua example)
- [ ] Rollback via `git revert` + PR — tested
- [ ] Rollback via force push — hiểu vì sao KHÔNG dùng cho protected branch
- [ ] Workflow deploy + auto-rollback đã chạy
- [ ] Escalation path 3-tier đã setup
- [ ] Incident issue auto-create khi cả deploy + rollback fail
- [ ] (Optional) Slack notify configured
- [ ] Hiểu tradeoff: branch protection vs emergency hotfix

---

## 9. Troubleshooting

### Retry không work — vẫn fail ngay

- Check `retry_on: error` (default), hoặc `timeout`, `any`
- Check `max_attempts` đủ
- Action có exit code != 0 đúng cách không?

### Rollback PR tạo nhưng không merge auto

Đó là **expected**. Rollback PR phải qua review (giữ branch protection). Có thể auto-approve qua workflow nếu setup permissions tốt, nhưng risky.

### Force push fail trên main

Đúng — branch protection chặn. Đây là feature, không phải bug. Dùng git revert.

### Workflow `if: github.actor == 'specific-user'` không trigger

- Check `github.actor` value (case sensitive)
- Action không chạy nếu condition fail, không có lỗi

---

## 10. Câu hỏi suy ngẫm

1. Khi nào retry an toàn, khi nào nguy hiểm?
2. Branch protection ngăn force push — tradeoff giữa "audit history" vs "easy rollback"?
3. Git revert vs reset — chọn cái nào, vì sao?
4. Emergency hotfix: best practice là gì để vừa nhanh vừa audit-able?
5. 3-tier escalation: tại sao quan trọng tách rõ ranh giới?

---

## 11. Tài nguyên

- [nick-fields/retry action](https://github.com/nick-fields/retry)
- [GitHub Actions error handling](https://docs.github.com/en/actions/using-jobs/using-conditions-to-control-job-execution)
- [Conditional jobs](https://docs.github.com/en/actions/learn-github-actions/expressions)
- [`if: failure()` conditions](https://docs.github.com/en/actions/learn-github-actions/expressions#status-check-functions)

---

**Next:** Lab 13 — Setup traceability với artifact retention.
