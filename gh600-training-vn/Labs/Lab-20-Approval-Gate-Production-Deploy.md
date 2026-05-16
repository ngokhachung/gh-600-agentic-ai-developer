# LAB 20 — IMPLEMENT POLICY BLOCK + APPROVAL GATE CHO PRODUCTION DEPLOY

> **Mục tiêu lab:** Xây dựng deploy pipeline với multi-layered approval gates: GitHub Environments với required reviewers, two-person rule, OIDC cho cloud auth, audit log đầy đủ. Pattern này cover lớp 5 của defense in depth.

**Thời lượng:** 90 phút
**Tuần:** 7
**Skill:** Guardrails & Security — Approval gates

---

## 1. Prerequisites

- [ ] Labs 01–19 đã xong
- [ ] Repo có CI workflow đang chạy
- [ ] Hiểu Tuần 7 sections 6 (autonomy levels) và 8 (defense in depth)

---

## 2. Bước 1: Thiết kế deploy flow

### 2.1. 5 stages

```
[Source push] 
    │
    ▼
[1. VALIDATE]  ← automated checks
    │
    ▼
[2. PLAN]      ← agent generates plan
    │
    ▼
[3. APPROVAL]  ← HUMAN required (2-person rule)
    │
    ▼
[4. EXECUTE]   ← deploy with OIDC auth
    │
    ▼
[5. NOTIFY]    ← audit log + notification
```

### 2.2. Risk by environment

| Env | Approvers | Wait | OIDC | Audit |
|---|---|---|---|---|
| dev | 0 | 0 | optional | basic |
| staging | 1 | 0 | required | full |
| production | 2 | 5 min | required | full + alert |

---

## 3. Bước 2: Setup GitHub Environments

### 3.1. Create environments

Repo Settings → Environments → New environment.

Tạo 3 environments:

**Environment 1: `dev`**
- Required reviewers: none
- Wait timer: 0
- Deployment branches: any
- Save

**Environment 2: `staging`**
- Required reviewers: yourself (1)
- Wait timer: 0
- Deployment branches: `main` only
- Save

**Environment 3: `production`**
- Required reviewers: 2 reviewers (need to add 2 distinct users — for solo: workaround later)
- Wait timer: 5 minutes
- Deployment branches: `main` only AND tag pattern `v*.*.*`
- ☑ Prevent self-review
- Save

### 3.2. Solo dev workaround

Nếu bạn solo: không có 2 reviewers riêng biệt. Options:
- Tạo GitHub account thứ 2 (account@example.com), add làm reviewer
- Hoặc bỏ "Prevent self-review" → tự approve cho lab purposes
- Trong production, BẮT BUỘC 2 người riêng biệt

---

## 4. Bước 3: Tạo deploy workflow

### 4.1. File `.github/workflows/deploy.yml`

```yaml
name: Production Deploy Pipeline

on:
  workflow_dispatch:
    inputs:
      environment:
        description: 'Target environment'
        required: true
        type: choice
        options:
          - dev
          - staging
          - production
      
      version:
        description: 'Version tag (e.g., v1.2.3)'
        required: true
        type: string
      
      confirmation:
        description: 'Type DEPLOY-<env> to confirm (e.g., DEPLOY-production)'
        required: true
        type: string

# Default: least-privilege
permissions:
  contents: read

# Concurrency: only 1 deploy per env at a time
concurrency:
  group: deploy-${{ github.event.inputs.environment }}
  cancel-in-progress: false  # don't cancel mid-deploy

jobs:
  # =========================================================
  # STAGE 1: VALIDATE INPUT
  # =========================================================
  validate:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    outputs:
      version: ${{ steps.parse.outputs.version }}
      env: ${{ steps.parse.outputs.env }}
    
    steps:
      - name: Validate confirmation phrase
        run: |
          EXPECTED="DEPLOY-${{ github.event.inputs.environment }}"
          ACTUAL="${{ github.event.inputs.confirmation }}"
          
          if [ "$EXPECTED" != "$ACTUAL" ]; then
            echo "❌ Confirmation mismatch"
            echo "Expected: $EXPECTED"
            echo "Got:      $ACTUAL"
            exit 1
          fi
          
          echo "✅ Confirmation valid"
      
      - name: Validate version format
        id: parse
        run: |
          VERSION="${{ github.event.inputs.version }}"
          
          if [[ ! "$VERSION" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
            echo "❌ Invalid version format: $VERSION"
            echo "Expected: vX.Y.Z (e.g., v1.2.3)"
            exit 1
          fi
          
          echo "✅ Version: $VERSION"
          echo "version=$VERSION" >> $GITHUB_OUTPUT
          echo "env=${{ github.event.inputs.environment }}" >> $GITHUB_OUTPUT
      
      - name: Audit log entry — deploy initiated
        run: |
          echo "=== DEPLOY INITIATED ==="
          echo "Time: $(date -u --iso-8601=seconds)"
          echo "Actor: ${{ github.actor }}"
          echo "Environment: ${{ github.event.inputs.environment }}"
          echo "Version: ${{ github.event.inputs.version }}"
          echo "Workflow run: ${{ github.run_id }}"
  
  # =========================================================
  # STAGE 2: AGENT GENERATES PLAN
  # =========================================================
  plan:
    needs: validate
    runs-on: ubuntu-latest
    timeout-minutes: 10
    
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ needs.validate.outputs.version }}
      
      - name: Generate deploy plan
        run: |
          mkdir -p .deploy/plans
          PLAN_FILE=".deploy/plans/$(date +%Y%m%d-%H%M%S)-${{ needs.validate.outputs.env }}.yaml"
          
          cat > "$PLAN_FILE" <<EOF
          deploy_plan:
            environment: ${{ needs.validate.outputs.env }}
            version: ${{ needs.validate.outputs.version }}
            triggered_by: ${{ github.actor }}
            timestamp: $(date -u --iso-8601=seconds)
            
            steps:
              - id: 1
                action: "Pull container image for ${{ needs.validate.outputs.version }}"
                risk: low
                rollback: skip if image not pulled
              
              - id: 2
                action: "Run pre-deploy migration"
                risk: medium
                rollback: revert migration
              
              - id: 3
                action: "Deploy to ${{ needs.validate.outputs.env }}"
                risk: ${{ needs.validate.outputs.env == 'production' && 'high' || 'medium' }}
                rollback: redeploy previous version
              
              - id: 4
                action: "Run smoke tests"
                risk: low
                rollback: trigger rollback if fail
              
              - id: 5
                action: "Update routing (drain → live)"
                risk: high
                rollback: route back to previous
            
            estimated_duration_minutes: 12
            
            rollback_strategy: |
              If any step fails:
              - Revert to previous version
              - Notify on-call
              - Create incident issue
          EOF
          
          cat "$PLAN_FILE"
      
      - name: Upload plan
        uses: actions/upload-artifact@v4
        with:
          name: deploy-plan-${{ needs.validate.outputs.env }}-${{ github.run_id }}
          path: .deploy/plans/
          retention-days: 365  # 1 year for compliance
  
  # =========================================================
  # STAGE 3: HUMAN APPROVAL GATE
  # =========================================================
  approve-staging:
    needs: [validate, plan]
    if: needs.validate.outputs.env == 'staging'
    runs-on: ubuntu-latest
    environment: staging   # Required: 1 reviewer
    
    steps:
      - name: Approval granted
        run: |
          echo "✅ Staging deploy approved"
          echo "Approver: see GitHub deployment record"
  
  approve-production:
    needs: [validate, plan]
    if: needs.validate.outputs.env == 'production'
    runs-on: ubuntu-latest
    environment: production   # Required: 2 reviewers, 5 min wait
    
    steps:
      - name: Approval granted
        run: |
          echo "✅ Production deploy approved"
          echo "Approvers: see GitHub deployment record (should be 2 distinct)"
      
      - name: Verify 2 approvers (post-approval check)
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        run: |
          # Get deployment record
          DEPLOY_ID=$(gh api repos/${{ github.repository }}/deployments?ref=${{ needs.validate.outputs.version }} \
            --jq '.[0].id')
          
          # Note: Detailed approval audit available via audit log API
          echo "Deploy ID: $DEPLOY_ID"
          echo "Full approval audit in Settings → Environment → production → deployment history"
  
  # =========================================================
  # STAGE 4: EXECUTE DEPLOY (with OIDC)
  # =========================================================
  execute:
    needs: [validate, plan]
    runs-on: ubuntu-latest
    timeout-minutes: 30
    
    # Conditional dependency on approval job for relevant env
    if: |
      always() && needs.plan.result == 'success' && (
        needs.validate.outputs.env == 'dev' ||
        (needs.validate.outputs.env == 'staging' && !cancelled()) ||
        (needs.validate.outputs.env == 'production' && !cancelled())
      )
    
    permissions:
      contents: read
      id-token: write   # OIDC for cloud
      deployments: write
    
    environment:
      name: ${{ needs.validate.outputs.env }}
      url: https://${{ needs.validate.outputs.env }}.example.com
    
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ needs.validate.outputs.version }}
      
      # Example: AWS OIDC (uncomment in real use)
      # - uses: aws-actions/configure-aws-credentials@v4
      #   with:
      #     role-to-assume: arn:aws:iam::ACCOUNT:role/github-deploy-${{ needs.validate.outputs.env }}
      #     aws-region: us-east-1
      
      # Example: Azure OIDC
      # - uses: azure/login@v2
      #   with:
      #     client-id: ${{ secrets.AZURE_CLIENT_ID }}
      #     tenant-id: ${{ secrets.AZURE_TENANT_ID }}
      #     subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
      
      - name: Execute deploy (simulated)
        run: |
          echo "🚀 Deploying ${{ needs.validate.outputs.version }} to ${{ needs.validate.outputs.env }}"
          
          # Step 1: Pull image
          echo "Step 1: Pulling image..."
          sleep 3
          echo "✅ Image pulled"
          
          # Step 2: Pre-deploy migration
          echo "Step 2: Running migration..."
          sleep 3
          echo "✅ Migration complete"
          
          # Step 3: Deploy
          echo "Step 3: Deploying..."
          sleep 5
          echo "✅ Deployed"
          
          # Step 4: Smoke test
          echo "Step 4: Smoke tests..."
          sleep 3
          echo "✅ Smoke tests passed"
          
          # Step 5: Route traffic
          echo "Step 5: Routing traffic..."
          sleep 2
          echo "✅ Traffic routed"
          
          echo "🎉 DEPLOY COMPLETE"
      
      - name: Record deployment
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        run: |
          # Mark deployment success
          echo "Deployment ${{ needs.validate.outputs.version }} to ${{ needs.validate.outputs.env }} succeeded"
  
  # =========================================================
  # STAGE 5: NOTIFY & AUDIT
  # =========================================================
  notify:
    needs: [validate, execute]
    if: always()
    runs-on: ubuntu-latest
    permissions:
      issues: write
      contents: read
    
    steps:
      - name: Audit log entry — deploy complete
        run: |
          echo "=== DEPLOY COMPLETED ==="
          echo "Status: ${{ needs.execute.result }}"
          echo "Time: $(date -u --iso-8601=seconds)"
          echo "Environment: ${{ needs.validate.outputs.env }}"
          echo "Version: ${{ needs.validate.outputs.version }}"
          echo "Actor: ${{ github.actor }}"
          echo "Workflow: ${{ github.run_url }}"
      
      - name: Create audit issue (production only)
        if: needs.validate.outputs.env == 'production'
        uses: actions/github-script@v7
        with:
          script: |
            const status = '${{ needs.execute.result }}';
            const icon = status === 'success' ? '✅' : '❌';
            
            await github.rest.issues.create({
              owner: context.repo.owner,
              repo: context.repo.repo,
              title: `${icon} [DEPLOY] ${{ needs.validate.outputs.env }} ${{ needs.validate.outputs.version }} — ${status}`,
              body: `## Production Deployment Audit
              
              - **Environment:** ${{ needs.validate.outputs.env }}
              - **Version:** ${{ needs.validate.outputs.version }}
              - **Status:** ${status}
              - **Triggered by:** @${{ github.actor }}
              - **Time:** ${new Date().toISOString()}
              - **Workflow run:** ${context.serverUrl}/${context.repo.owner}/${context.repo.repo}/actions/runs/${context.runId}
              
              ${status !== 'success' ? '⚠️ **DEPLOY FAILED — investigation needed**' : '✅ All steps completed successfully.'}`,
              labels: ['deploy', 'audit', status === 'success' ? 'deploy-success' : 'deploy-failure', 'production']
            });
      
      - name: Notify Slack (optional)
        if: vars.SLACK_WEBHOOK_URL != ''
        env:
          SLACK_WEBHOOK: ${{ secrets.SLACK_WEBHOOK_URL }}
        run: |
          # Skip in lab if no webhook configured
          echo "Slack notification would be sent here"
```

### 4.2. Commit

```bash
git add .github/workflows/deploy.yml
git commit -m "Add production deploy workflow with approval gates"
git push
```

---

## 5. Bước 4: Test the full flow

### 5.1. Test dev (no approval)

Vào Actions → Production Deploy Pipeline → Run workflow:
- Environment: `dev`
- Version: `v1.0.0`
- Confirmation: `DEPLOY-dev`

Quan sát: 
- Validate ✅
- Plan ✅
- (No approval step for dev)
- Execute ✅
- Notify ✅ (không tạo issue, vì env != production)

Total: ~30 seconds.

### 5.2. Test staging (1 approval)

Run workflow:
- Environment: `staging`
- Version: `v1.0.0`
- Confirmation: `DEPLOY-staging`

Quan sát:
- Validate ✅
- Plan ✅
- `approve-staging` job → **PAUSE** waiting for approval
- Top of page có notification "Review deployments"
- Click → Approve

Sau approve:
- Execute ✅
- Notify ✅

### 5.3. Test production (2 approvals + 5 min wait)

Run workflow:
- Environment: `production`
- Version: `v1.0.0`
- Confirmation: `DEPLOY-production`

Quan sát:
- Validate ✅
- Plan ✅
- `approve-production` → **PAUSE**
- Banner: "Review deployments — 5 minute wait, 2 approvers needed"
- Reviewer 1: approve → still pending
- Wait 5 min
- Reviewer 2 (different person): approve
- Execute ✅
- Notify ✅ — issue audit tự tạo

---

## 6. Bước 5: Test failure scenarios

### 6.1. Wrong confirmation

Run với:
- Environment: production
- Confirmation: `deploy production` (lowercase, wrong format)

Expected: Validate fails immediately, không trigger approval.

### 6.2. Invalid version

```
Version: 1.0.0   (missing 'v')
```

Expected: Validate fails với message "Expected: vX.Y.Z".

### 6.3. Approval timeout

Start production deploy, không approve. Sau 30 ngày (default), workflow cancel.

(Don't actually wait — đọc docs).

### 6.4. Reject approval

Start production deploy, reviewer click **Reject** thay vì Approve.

Expected: Workflow fail at approval stage, execute không chạy.

---

## 7. Bước 6: OIDC setup (production)

### 7.1. Why OIDC over long-lived secrets

| Long-lived PAT/secret | OIDC |
|---|---|
| Stored in GitHub secrets | Short-lived JWT |
| Manual rotation needed | Auto-rotation per run |
| Leak = persistent risk | Leak = expires in minutes |
| Hard to scope | Fine-grained trust policy |

→ OIDC = best practice for cloud auth.

### 7.2. AWS OIDC trust policy (example)

In AWS Console (or Terraform):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::ACCOUNT:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
        },
        "StringLike": {
          "token.actions.githubusercontent.com:sub": "repo:my-org/my-repo:environment:production"
        }
      }
    }
  ]
}
```

→ Only workflow runs from `production` environment of `my-org/my-repo` can assume role.

### 7.3. Workflow side

```yaml
permissions:
  id-token: write
  contents: read

steps:
  - uses: aws-actions/configure-aws-credentials@v4
    with:
      role-to-assume: arn:aws:iam::ACCOUNT:role/github-deploy-prod
      aws-region: us-east-1
  
  - run: aws s3 sync ./build/ s3://prod-bucket/
```

→ No secrets needed. Workflow gets temporary credentials valid for 1 hour.

---

## 8. Bước 7: Audit log retention

### 8.1. Built-in audit log

Repo Settings → Audit log (Enterprise) shows:
- All workflow runs
- All approvals (who, when)
- All env changes
- All secret access

Retention: ~90 days for free, 7 years for Enterprise.

### 8.2. Workflow-level audit

Plus, our workflow creates:
- Issue per production deploy (audit issue)
- Artifact `deploy-plan-*` retained 365 days
- Logs in workflow run (retention same as artifacts)

### 8.3. External audit (compliance)

Send to SIEM:

```yaml
- name: Send to SIEM
  if: needs.validate.outputs.env == 'production'
  env:
    SIEM_TOKEN: ${{ secrets.SIEM_TOKEN }}
  run: |
    curl -X POST https://siem.example.com/api/events \
      -H "Authorization: Bearer $SIEM_TOKEN" \
      -H "Content-Type: application/json" \
      -d "{
        \"event_type\": \"production_deploy\",
        \"actor\": \"${{ github.actor }}\",
        \"environment\": \"${{ needs.validate.outputs.env }}\",
        \"version\": \"${{ needs.validate.outputs.version }}\",
        \"timestamp\": \"$(date -u --iso-8601=seconds)\",
        \"workflow_run_id\": \"${{ github.run_id }}\",
        \"status\": \"${{ needs.execute.result }}\"
      }"
```

---

## 9. Bước 8: Defense in depth tổng kết

### 9.1. Layers active trong workflow

| Layer | Implementation |
|---|---|
| 1. Identity & auth | OIDC, no static credentials |
| 2. Network | (Implicit, runner has network) |
| 3. Tool access | Workflow permissions least-privilege |
| 4. Repo controls | Branch protection, deployment branches |
| 5. **Workflow gates** | **Environment approval, 2-person rule, wait timer** |
| 6. Detection | (Smoke tests, CI before deploy) |
| 7. Audit | Issue, artifact, audit log |

→ Lab 20 chính là implementation lớp 5 (Workflow gates) đầy đủ.

---

## 10. Validation Checklist

- [ ] 3 environments (dev, staging, production) tạo trên GitHub
- [ ] Required reviewers configured cho staging (1) và production (2)
- [ ] Wait timer 5 minutes cho production
- [ ] Workflow `deploy.yml` chạy thành công cho dev (no approval)
- [ ] Test staging deploy với 1 approval
- [ ] Test production deploy với 2 approvals + wait
- [ ] Confirmation phrase validation hoạt động
- [ ] Version format validation hoạt động
- [ ] Audit issue tự tạo cho production deploy
- [ ] Deploy plan artifact retained 365 days
- [ ] Hiểu OIDC trust policy concept
- [ ] (Optional) Setup OIDC với cloud provider thật
- [ ] Concurrency control tested

---

## 11. Troubleshooting

### Environment approval không trigger

- Job phải có `environment: <name>` 
- Environment phải có "Required reviewers" set
- Reviewer phải có quyền write trên repo

### "Cannot review your own deployments"

- Settings → Environment → ☑ "Prevent self-review"
- Solo dev: tạm tắt option này, hoặc tạo account khác

### Reviewer không nhận notification

- Reviewer phải watch repo
- Hoặc check Notifications page on GitHub
- Hoặc workflow notify via email/Slack

### Workflow chạy mà skip approval

- Check job có `environment:` không
- Check `needs:` correct
- Check `if:` không bypass

### OIDC fail "no identity"

- Setup OIDC provider in cloud (AWS/Azure/GCP) trước
- Trust policy match exactly: `repo:OWNER/REPO:environment:ENV`
- `permissions: id-token: write` declared

---

## 12. Câu hỏi suy ngẫm

1. Tại sao two-person rule quan trọng cho production?
2. Wait timer 5 phút giúp ích gì (ngoài việc chậm)?
3. Confirmation phrase: là form theatre hay có giá trị thực?
4. OIDC vs long-lived secret: real risk reduction là gì?
5. Khi rejected, workflow fail — vs paused indefinitely — cái nào tốt hơn?

---

## 13. Tài nguyên

- [GitHub Environments documentation](https://docs.github.com/en/actions/deployment/targeting-different-environments/using-environments-for-deployment)
- [Required reviewers](https://docs.github.com/en/actions/deployment/targeting-different-environments/using-environments-for-deployment#required-reviewers)
- [OIDC with cloud providers](https://docs.github.com/en/actions/deployment/security-hardening-your-deployments/about-security-hardening-with-openid-connect)
- [OIDC with AWS](https://docs.github.com/en/actions/deployment/security-hardening-your-deployments/configuring-openid-connect-in-amazon-web-services)
- [Concurrency in workflows](https://docs.github.com/en/actions/using-jobs/using-concurrency)

---

**Next:** Lab 21 (final) — Defense in depth capstone, combining all 7 layers.
