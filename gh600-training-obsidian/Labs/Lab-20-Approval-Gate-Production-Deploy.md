---
title: "Lab 20 — Implement Policy Block + Approval Gate for Production Deploy"
type: lab
week: 7
lab_number: 20
skill_cluster: "Security & RAI"
difficulty: "Hard"
effort_minutes: "90"
tags:
  - "#lab"
  - "#week-07"
  - "#approval-gate"
  - "#two-person-rule"
  - "#oidc"
  - "#layer-5"
  - "#production"
prev: "[[Lab-19-Agent-Lifecycle-Management]]"
next: "[[Lab-21-Defense-In-Depth]]"
theory_ref: "[[Week-07-Guardrails-Security-RAI]]"
---

# LAB 20 — IMPLEMENT POLICY BLOCK + APPROVAL GATE FOR PRODUCTION DEPLOY

> **Lab objective:** Build a deploy pipeline with multi-layered approval gates: GitHub Environments with required reviewers, two-person rule, OIDC for cloud auth, and a complete audit log. This pattern covers layer 5 of defense in depth.

**Effort:** 90 minutes
**Week:** 7
**Skill:** Guardrails & Security — Approval gates

---

## 1. Prerequisites

- [ ] Labs 01–19 completed
- [ ] Repo with a CI workflow running
- [ ] Understand Week 7 sections 6 (autonomy levels) and 8 (defense in depth)

---

## 2. Step 1: Design the deploy flow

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

## 3. Step 2: Set up GitHub Environments

### 3.1. Create environments

Repo Settings → Environments → New environment.

Create 3 environments:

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

If you are solo, you do not have 2 distinct reviewers. Options:
- Create a second GitHub account (account@example.com) and add as reviewer
- Or disable "Prevent self-review" → self-approve for lab purposes
- In production, you MUST have 2 distinct people

---

## 4. Step 3: Create the deploy workflow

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
          
          # Note: Detailed approval audit available via the audit log API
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

## 5. Step 4: Test the full flow

### 5.1. Test dev (no approval)

Go to Actions → Production Deploy Pipeline → Run workflow:
- Environment: `dev`
- Version: `v1.0.0`
- Confirmation: `DEPLOY-dev`

Observe: 
- Validate ✅
- Plan ✅
- (No approval step for dev)
- Execute ✅
- Notify ✅ (no issue created, because env != production)

Total: ~30 seconds.

### 5.2. Test staging (1 approval)

Run workflow:
- Environment: `staging`
- Version: `v1.0.0`
- Confirmation: `DEPLOY-staging`

Observe:
- Validate ✅
- Plan ✅
- `approve-staging` job → **PAUSE** waiting for approval
- Top of the page shows "Review deployments"
- Click → Approve

After approval:
- Execute ✅
- Notify ✅

### 5.3. Test production (2 approvals + 5 min wait)

Run workflow:
- Environment: `production`
- Version: `v1.0.0`
- Confirmation: `DEPLOY-production`

Observe:
- Validate ✅
- Plan ✅
- `approve-production` → **PAUSE**
- Banner: "Review deployments — 5 minute wait, 2 approvers needed"
- Reviewer 1: approve → still pending
- Wait 5 min
- Reviewer 2 (different person): approve
- Execute ✅
- Notify ✅ — audit issue auto-created

---

## 6. Step 5: Test failure scenarios

### 6.1. Wrong confirmation

Run with:
- Environment: production
- Confirmation: `deploy production` (lowercase, wrong format)

Expected: Validate fails immediately, no approval triggered.

### 6.2. Invalid version

```
Version: 1.0.0   (missing 'v')
```

Expected: Validate fails with "Expected: vX.Y.Z".

### 6.3. Approval timeout

Start a production deploy and do not approve. After 30 days (default), the workflow is canceled.

(Do not actually wait — read the docs).

### 6.4. Reject approval

Start a production deploy. The reviewer clicks **Reject** instead of Approve.

Expected: Workflow fails at the approval stage; execute does not run.

---

## 7. Step 6: OIDC setup (production)

### 7.1. Why OIDC over long-lived secrets

| Long-lived PAT/secret | OIDC |
|---|---|
| Stored in GitHub secrets | Short-lived JWT |
| Manual rotation needed | Auto-rotation per run |
| Leak = persistent risk | Leak = expires in minutes |
| Hard to scope | Fine-grained trust policy |

→ OIDC = best practice for cloud auth.

### 7.2. AWS OIDC trust policy (example)

In the AWS Console (or Terraform):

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

→ Only workflow runs from the `production` environment of `my-org/my-repo` can assume the role.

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

→ No secrets needed. The workflow obtains temporary credentials valid for 1 hour.

---

## 8. Step 7: Audit log retention

### 8.1. Built-in audit log

Repo Settings → Audit log (Enterprise) shows:
- All workflow runs
- All approvals (who, when)
- All env changes
- All secret access

Retention: ~90 days for free, 7 years for Enterprise.

### 8.2. Workflow-level audit

In addition, our workflow creates:
- An issue per production deploy (audit issue)
- An artifact `deploy-plan-*` retained 365 days
- Logs in the workflow run (retention same as artifacts)

### 8.3. External audit (compliance)

Forward to a SIEM:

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

## 9. Step 8: Defense in depth summary

### 9.1. Layers active in the workflow

| Layer | Implementation |
|---|---|
| 1. Identity & auth | OIDC, no static credentials |
| 2. Network | (Implicit, runner has network) |
| 3. Tool access | Workflow permissions least-privilege |
| 4. Repo controls | Branch protection, deployment branches |
| 5. **Workflow gates** | **Environment approval, 2-person rule, wait timer** |
| 6. Detection | (Smoke tests, CI before deploy) |
| 7. Audit | Issue, artifact, audit log |

→ Lab 20 is the complete implementation of layer 5 (Workflow gates).

---

## 10. Validation Checklist

- [ ] 3 environments (dev, staging, production) created on GitHub
- [ ] Required reviewers configured for staging (1) and production (2)
- [ ] Wait timer 5 minutes for production
- [ ] Workflow `deploy.yml` runs successfully for dev (no approval)
- [ ] Test staging deploy with 1 approval
- [ ] Test production deploy with 2 approvals + wait
- [ ] Confirmation phrase validation works
- [ ] Version format validation works
- [ ] Audit issue auto-created for production deploy
- [ ] Deploy plan artifact retained 365 days
- [ ] Understand the OIDC trust policy concept
- [ ] (Optional) Set up OIDC with a real cloud provider
- [ ] Concurrency control tested

---

## 11. Troubleshooting

### Environment approval does not trigger

- The job must specify `environment: <name>` 
- The environment must have "Required reviewers" set
- The reviewer must have write permission on the repo

### "Cannot review your own deployments"

- Settings → Environment → ☑ "Prevent self-review"
- Solo dev: temporarily disable this option, or create another account

### Reviewer does not receive notification

- The reviewer must watch the repo
- Or check the Notifications page on GitHub
- Or the workflow notifies via email/Slack

### Workflow runs but skips approval

- Check the job has `environment:`
- Check `needs:` is correct
- Check `if:` does not bypass

### OIDC fails "no identity"

- Set up the OIDC provider in the cloud (AWS/Azure/GCP) first
- The trust policy must match exactly: `repo:OWNER/REPO:environment:ENV`
- `permissions: id-token: write` is declared

---

## 12. Reflection questions

1. Why is the two-person rule important for production?
2. What does a 5-minute wait timer help (besides slowing things down)?
3. Confirmation phrase: is it security theater or does it have real value?
4. OIDC vs long-lived secret: what is the real risk reduction?
5. When rejected, workflow fails — vs paused indefinitely — which is better?

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** How do you implement the two-person rule in GitHub Actions?
**A:** Create a GitHub Environment with 2 Required reviewers + ☑ Prevent self-review. The job referencing `environment: production` pauses until both approve.

#flashcard
**Q:** What is the advantage of OIDC over a long-lived PAT for cloud deployment?
**A:** OIDC tokens are short-lived (auto-expire per run), non-exportable, and scoped to a specific environment/repo. A leaked OIDC token expires in hours; a leaked PAT is valid until manually rotated.


## 13. Resources

- [GitHub Environments documentation](https://docs.github.com/en/actions/deployment/targeting-different-environments/using-environments-for-deployment)
- [Required reviewers](https://docs.github.com/en/actions/deployment/targeting-different-environments/using-environments-for-deployment#required-reviewers)
- [OIDC with cloud providers](https://docs.github.com/en/actions/deployment/security-hardening-your-deployments/about-security-hardening-with-openid-connect)
- [OIDC with AWS](https://docs.github.com/en/actions/deployment/security-hardening-your-deployments/configuring-openid-connect-in-amazon-web-services)
- [Concurrency in workflows](https://docs.github.com/en/actions/using-jobs/using-concurrency)

---

**Next:** [[Lab-21-Defense-In-Depth]]

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-19-Agent-Lifecycle-Management|← Lab 19 Agent Lifecycle Management]] |
| → Next lab | [[Lab-21-Defense-In-Depth|Lab 21 Defense In Depth →]] |
| 📖 Theory | [[Week-07-Guardrails-Security-RAI]] |
| 🏠 Index | [[_INDEX]] |
