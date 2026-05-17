---
title: "Lab 13 — Set Up Traceability: Artifact Upload for Every Agent Action"
type: lab
week: 4
lab_number: 13
skill_cluster: "Tool Use & CI"
difficulty: "Medium"
effort_minutes: "60-75"
tags:
  - "#lab"
  - "#week-04"
  - "#traceability"
  - "#artifacts"
  - "#retention"
  - "#audit"
  - "#compliance"
prev: "[[Lab-12-Retry-Rollback-Pattern]]"
next: "[[Lab-14-Memory-Expiration-Rules]]"
theory_ref: "[[Week-04-Tool-Permissions-CI]]"
---

# LAB 13 — SET UP TRACEABILITY: ARTIFACT UPLOAD FOR EVERY AGENT ACTION

> **Lab objective:** Complete a traceability system with 90-day artifact retention, standard attribution, and a centralized audit dashboard. This is a production-ready setup for compliance.

**Effort:** 60–75 minutes
**Week:** 4
**Skill:** Tool Use & CI — Traceability layer

---

## 1. Prerequisites

- [ ] Lab 06 (basic observability) completed
- [ ] Repo with multiple agent actions to generate data
- [ ] Understand the `.agent/` directory structure from Lab 06

---

## 2. Step 1: Strengthened artifact upload

### 2.1. Create a reusable workflow

File `.github/workflows/upload-agent-artifacts.yml`:

```yaml
name: Upload Agent Artifacts (Reusable)

on:
  workflow_call:
    inputs:
      agent_name:
        required: true
        type: string
      session_id:
        required: true
        type: string
      task_ref:
        required: false
        type: string
    outputs:
      artifact_name:
        description: "Name of uploaded artifact"
        value: ${{ jobs.upload.outputs.artifact_name }}

jobs:
  upload:
    runs-on: ubuntu-latest
    outputs:
      artifact_name: ${{ steps.name.outputs.value }}
    
    steps:
      - uses: actions/checkout@v4
      
      - name: Generate artifact name
        id: name
        run: |
          NAME="agent-${{ inputs.agent_name }}-${{ inputs.session_id }}"
          echo "value=$NAME" >> $GITHUB_OUTPUT
      
      - name: Validate required artifacts present
        run: |
          set -e
          MISSING=()
          
          if [ ! -d ".agent/plans" ] || [ -z "$(ls .agent/plans 2>/dev/null)" ]; then
            MISSING+=("plan")
          fi
          
          if [ ! -d ".agent/decisions" ]; then
            MISSING+=("decisions")
          fi
          
          if [ ${#MISSING[@]} -gt 0 ]; then
            echo "❌ Missing artifacts: ${MISSING[*]}"
            exit 1
          fi
          
          echo "✅ All required artifacts present"
      
      - name: Generate metadata
        run: |
          mkdir -p .agent/metadata
          cat > .agent/metadata/session-${{ inputs.session_id }}.json <<EOF
          {
            "session_id": "${{ inputs.session_id }}",
            "agent_name": "${{ inputs.agent_name }}",
            "task_ref": "${{ inputs.task_ref }}",
            "workflow_run_id": "${{ github.run_id }}",
            "workflow_url": "${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}",
            "commit_sha": "${{ github.sha }}",
            "actor": "${{ github.actor }}",
            "timestamp": "$(date -u --iso-8601=seconds)",
            "branch": "${{ github.ref_name }}"
          }
          EOF
      
      - name: Generate checksum
        run: |
          # SHA256 for integrity verification
          find .agent -type f -name "*.yaml" -o -name "*.md" -o -name "*.json" -o -name "*.jsonl" \
            | sort \
            | xargs sha256sum > .agent/metadata/checksums.txt
          
          echo "=== Checksums generated ==="
          cat .agent/metadata/checksums.txt
      
      - name: Upload artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${{ steps.name.outputs.value }}
          path: |
            .agent/plans/
            .agent/decisions/
            .agent/tool-calls/
            .agent/outputs/
            .agent/metadata/
          retention-days: 90
          if-no-files-found: warn
          compression-level: 9
```

### 2.2. Use from another workflow

```yaml
# .github/workflows/agent-task-example.yml
name: Agent Task

on: workflow_dispatch

jobs:
  agent-work:
    runs-on: ubuntu-latest
    outputs:
      session_id: ${{ steps.start.outputs.session_id }}
    steps:
      - uses: actions/checkout@v4
      
      - name: Start session
        id: start
        run: |
          SESSION="$(date +%Y%m%d-%H%M%S)-$(uuidgen | cut -c1-8)"
          echo "session_id=$SESSION" >> $GITHUB_OUTPUT
      
      - name: Agent does work (simulated)
        run: |
          # Create sample artifacts
          mkdir -p .agent/{plans,decisions,tool-calls,outputs}
          
          cat > .agent/plans/$(date +%Y-%m-%d)-task.yaml <<EOF
          plan:
            goal: "Simulated task"
            steps:
              - id: 1
                action: "Step 1"
          EOF
          
          echo "# Decisions" > .agent/decisions/$(date +%Y-%m-%d)-task.md
  
  upload-artifacts:
    needs: agent-work
    uses: ./.github/workflows/upload-agent-artifacts.yml
    with:
      agent_name: feature-implementer
      session_id: ${{ needs.agent-work.outputs.session_id }}
      task_ref: ${{ github.event.issue.number || 'manual' }}
```

---

## 3. Step 2: Long-term archive for critical artifacts

### 3.1. The problem: 90 days is not enough

Compliance usually requires keeping artifacts ≥ 1–7 years. Workflow artifacts allow at most ~400 days. Long-term storage is required.

### 3.2. Strategy A: Commit into the repo

```yaml
- name: Archive critical artifacts to repo
  if: contains(github.event.pull_request.labels.*.name, 'production')
  run: |
    YEAR_MONTH=$(date +%Y/%m)
    ARCHIVE_DIR=".archive/$YEAR_MONTH/${{ inputs.session_id }}"
    mkdir -p "$ARCHIVE_DIR"
    
    # Copy critical files
    cp -r .agent/plans/ "$ARCHIVE_DIR/"
    cp -r .agent/decisions/ "$ARCHIVE_DIR/"
    
    # Commit
    git config user.email "agent-archive@example.com"
    git config user.name "Agent Archive Bot"
    git add .archive/
    git commit -m "Archive agent artifacts for session ${{ inputs.session_id }}"
    git push
```

### 3.3. Strategy B: External storage (S3/Azure Blob)

```yaml
- name: Upload to S3 long-term
  env:
    AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
    AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
    AWS_REGION: us-east-1
  run: |
    BUCKET="my-org-agent-archive"
    PREFIX="$(date +%Y/%m/%d)/${{ inputs.session_id }}"
    
    aws s3 sync .agent/ "s3://$BUCKET/$PREFIX/" \
      --storage-class GLACIER \
      --metadata "retention=7years,session=${{ inputs.session_id }}"
```

### 3.4. Strategy C: OIDC + Azure Blob (recommended)

```yaml
permissions:
  id-token: write   # OIDC

steps:
  - uses: azure/login@v2
    with:
      client-id: ${{ secrets.AZURE_CLIENT_ID }}
      tenant-id: ${{ secrets.AZURE_TENANT_ID }}
      subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
  
  - name: Upload to Azure Blob
    run: |
      az storage blob upload-batch \
        --destination "agent-archive" \
        --source ".agent" \
        --destination-path "$(date +%Y/%m/%d)/${{ inputs.session_id }}" \
        --account-name myagentarchive
```

---

## 4. Step 3: Standard attribution for commits

### 4.1. Workflow: enforce attribution

File `.github/workflows/validate-attribution.yml`:

```yaml
name: Validate Commit Attribution

on:
  pull_request:
    types: [opened, synchronize]

permissions:
  contents: read
  pull-requests: write

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
          ref: ${{ github.event.pull_request.head.sha }}
      
      - name: Check commit attribution
        run: |
          BASE=${{ github.event.pull_request.base.sha }}
          HEAD=${{ github.event.pull_request.head.sha }}
          
          MISSING=0
          
          # For each commit in PR, check author/co-author
          for SHA in $(git rev-list "$BASE..$HEAD"); do
            AUTHOR=$(git log -1 --format="%ae" "$SHA")
            BODY=$(git log -1 --format="%B" "$SHA")
            
            # If author is bot, must have Agent-Profile trailer
            if [[ "$AUTHOR" == *"copilot"* ]] || [[ "$AUTHOR" == *"bot"* ]]; then
              if ! echo "$BODY" | grep -q "Agent-Profile:"; then
                echo "❌ Commit $SHA: bot commit missing 'Agent-Profile:' trailer"
                MISSING=$((MISSING + 1))
              fi
              
              if ! echo "$BODY" | grep -q "Agent-Session:"; then
                echo "❌ Commit $SHA: bot commit missing 'Agent-Session:' trailer"
                MISSING=$((MISSING + 1))
              fi
              
              if ! echo "$BODY" | grep -q "Plan-Reference:"; then
                echo "⚠️ Commit $SHA: bot commit missing 'Plan-Reference:' trailer (warning)"
              fi
            fi
          done
          
          if [ $MISSING -gt 0 ]; then
            echo "❌ $MISSING attribution issues found"
            exit 1
          fi
          
          echo "✅ All bot commits properly attributed"
```

### 4.2. In the agent prompt, require attribution

Update the agent profile to include:

```markdown
## Commit attribution (MANDATORY)

When committing, always include these trailers:

```
Co-authored-by: copilot-swe-agent[bot] <198982749+Copilot@users.noreply.github.com>
Agent-Profile: <your name>
Agent-Session: <session id>
Plan-Reference: .agent/plans/<plan file>
```

If a trailer is missing, the commit will be rejected.
```

---

## 5. Step 4: Centralized audit dashboard

### 5.1. Create the report-generation script

File `scripts/agent-audit-report.py`:

```python
#!/usr/bin/env python3
"""Generate agent audit report from .agent/ directory."""

import json
import os
import sys
from pathlib import Path
from datetime import datetime, timedelta
from collections import defaultdict

def scan_artifacts(root="."):
    """Scan .agent/ directory and gather stats."""
    agent_dir = Path(root) / ".agent"
    if not agent_dir.exists():
        print(f"No .agent/ directory at {root}")
        return
    
    stats = {
        "total_plans": 0,
        "total_decisions": 0,
        "total_tool_calls": 0,
        "total_outputs": 0,
        "by_month": defaultdict(int),
        "by_agent": defaultdict(int),
        "recent_sessions": []
    }
    
    # Plans
    for plan in (agent_dir / "plans").glob("*.yaml") if (agent_dir / "plans").exists() else []:
        stats["total_plans"] += 1
        # Extract date from filename: YYYY-MM-DD-...
        try:
            date_str = plan.stem[:10]
            month = date_str[:7]
            stats["by_month"][month] += 1
        except:
            pass
    
    # Decisions
    decisions_dir = agent_dir / "decisions"
    if decisions_dir.exists():
        stats["total_decisions"] = len(list(decisions_dir.glob("*.md")))
    
    # Tool calls
    tool_calls_dir = agent_dir / "tool-calls"
    if tool_calls_dir.exists():
        for jsonl in tool_calls_dir.glob("*.jsonl"):
            with open(jsonl) as f:
                stats["total_tool_calls"] += sum(1 for _ in f)
    
    # Outputs (sessions)
    outputs_dir = agent_dir / "outputs"
    if outputs_dir.exists():
        for output in sorted(outputs_dir.glob("*.json"), key=os.path.getmtime, reverse=True)[:10]:
            try:
                with open(output) as f:
                    data = json.load(f)
                    stats["recent_sessions"].append({
                        "session_id": data.get("session_id"),
                        "files_modified": len(data.get("files_modified", [])),
                        "status": data.get("status"),
                        "duration_min": data.get("duration_minutes")
                    })
                    stats["by_agent"][data.get("agent_name", "unknown")] += 1
            except Exception as e:
                print(f"Skipping {output}: {e}")
    
    return stats

def print_report(stats):
    print("=" * 60)
    print("AGENT AUDIT REPORT")
    print(f"Generated: {datetime.utcnow().isoformat()}Z")
    print("=" * 60)
    
    print(f"\n📊 OVERVIEW")
    print(f"  Total plans:       {stats['total_plans']}")
    print(f"  Total decisions:   {stats['total_decisions']}")
    print(f"  Total tool calls:  {stats['total_tool_calls']}")
    
    print(f"\n📅 BY MONTH")
    for month in sorted(stats['by_month'].keys()):
        bar = "█" * stats['by_month'][month]
        print(f"  {month}: {bar} ({stats['by_month'][month]})")
    
    print(f"\n🤖 BY AGENT")
    for agent, count in sorted(stats['by_agent'].items(), key=lambda x: -x[1]):
        print(f"  {agent:30} {count}")
    
    print(f"\n🕐 RECENT SESSIONS (top 10)")
    for sess in stats['recent_sessions']:
        status_icon = "✅" if sess['status'] == 'completed' else "❌"
        print(f"  {status_icon} {sess['session_id']:30} "
              f"files={sess['files_modified']:3} "
              f"duration={sess['duration_min']}min")
    
    print("=" * 60)

if __name__ == "__main__":
    root = sys.argv[1] if len(sys.argv) > 1 else "."
    stats = scan_artifacts(root)
    if stats:
        print_report(stats)
```

### 5.2. Run the report

```bash
chmod +x scripts/agent-audit-report.py
./scripts/agent-audit-report.py .
```

### 5.3. Schedule the report as a workflow

```yaml
# .github/workflows/weekly-audit.yml
name: Weekly Agent Audit

on:
  schedule:
    - cron: '0 9 * * MON'  # Every Monday at 9am UTC
  workflow_dispatch:

permissions:
  contents: read
  issues: write

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - uses: actions/setup-python@v5
        with:
          python-version: '3.x'
      
      - name: Generate report
        run: |
          python3 scripts/agent-audit-report.py . > weekly-report.txt
          cat weekly-report.txt
      
      - name: Create issue with report
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            const report = fs.readFileSync('weekly-report.txt', 'utf8');
            
            await github.rest.issues.create({
              owner: context.repo.owner,
              repo: context.repo.repo,
              title: `📊 Weekly Agent Audit Report — ${new Date().toISOString().slice(0,10)}`,
              body: '```\n' + report + '\n```',
              labels: ['audit', 'agent-stats']
            });
```

---

## 6. Step 5: Verify integrity with checksums

### 6.1. Generate checksums when committing artifacts

```bash
#!/bin/bash
# scripts/checksum-artifacts.sh
cd .agent
find . -type f \( -name "*.yaml" -o -name "*.md" -o -name "*.json" -o -name "*.jsonl" \) \
  | sort \
  | xargs sha256sum > checksums.txt

# Commit checksum file along with artifacts
git add checksums.txt
```

### 6.2. Verify integrity

```bash
#!/bin/bash
# scripts/verify-checksums.sh
cd .agent
sha256sum -c checksums.txt
```

Output:
```
plans/2026-05-15-task.yaml: OK
decisions/2026-05-15-task.md: OK
...
```

→ If a file is modified after commit, the checksum fails → tampering is detected.

---

## 7. Step 6: Compliance retention policies

### 7.1. Define the retention matrix

```yaml
# .agent/RETENTION.yaml
retention_policies:
  - artifact_type: plans
    minimum_retention: forever  # committed to repo
    pii_check: not_required
    
  - artifact_type: decisions
    minimum_retention: forever
    pii_check: required
    
  - artifact_type: tool-calls
    minimum_retention: 90_days   # workflow artifact
    pii_check: required          # may contain user data
    
  - artifact_type: outputs
    minimum_retention: forever
    pii_check: required

  - artifact_type: production_actions
    minimum_retention: 7_years   # SOX, GDPR audit
    archive_location: s3://audit/

  - artifact_type: security_events
    minimum_retention: 7_years
    archive_location: external_siem

  - artifact_type: prompt_logs
    minimum_retention: 30_days   # short — may contain user prompts
    pii_check: required
    auto_redact: required
```

### 7.2. Enforcement workflow

```yaml
# Periodic cleanup
- name: Enforce retention
  run: |
    # Delete prompt logs > 30 days
    find .agent/prompts -name "*.log" -mtime +30 -delete
    
    # Move tool-calls > 90 days to archive
    find .agent/tool-calls -name "*.jsonl" -mtime +90 \
      -exec mv {} .archive/tool-calls/ \;
```

---

## 8. Validation Checklist

- [ ] Reusable workflow `upload-agent-artifacts.yml` created
- [ ] Validation step checks required artifacts present
- [ ] Metadata JSON auto-generated with full session info
- [ ] Checksums (SHA256) generated for integrity
- [ ] (Optional) Long-term archive strategy chosen (commit/S3/Azure)
- [ ] Attribution validation workflow on PR
- [ ] Bot commits REQUIRE `Agent-Profile`, `Agent-Session` trailers
- [ ] Script `agent-audit-report.py` runs and produces a report
- [ ] Weekly audit workflow scheduled
- [ ] Retention policy defined in RETENTION.yaml
- [ ] Understand when 90 days is sufficient vs forever

---

## 9. Troubleshooting

### Workflow `workflow_call` not found

- Path correct: `./.github/workflows/<filename>.yml`
- The file must contain `on: workflow_call:`
- The reusable workflow must be merged into the default branch

### Artifact upload is skipped "no files found"

- The `path:` is correct
- Do the files exist at the checkout SHA?
- Use `if-no-files-found: warn` instead of error

### Audit report is empty

- Is the `.agent/` structure correct?
- Correct file extensions (.yaml, .md, .json, .jsonl)?
- Read permissions OK?

### Checksum verification fails

Causes:
- The file was actually modified
- The file was renamed without updating checksum
- Different line endings (CRLF vs LF) when verifying on a different OS

---

## 10. Reflection questions

1. 90 days vs forever retention — when to use each?
2. SHA256 checksum helps detect what? Does it prevent tampering?
3. Attribution trailer helps how in an audit 6 months later?
4. Compliance: GDPR requires deleting user data; how do you handle agent artifacts that contain PII?
5. Centralized dashboard vs distributed log — trade-off?

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** What commit trailers should agent commits include for full attribution?
**A:** `Co-authored-by:`, `Agent-Profile:`, `Agent-Session:`, `Plan-Reference:`.

#flashcard
**Q:** When is 90-day artifact retention NOT enough?
**A:** For PCI-DSS (1 year), SOC2 (1 year), GDPR audits. Production deploy artifacts and security events typically require 1–7 year retention.


## 11. Resources

- [Storing workflow artifacts](https://docs.github.com/en/actions/using-workflows/storing-workflow-data-as-artifacts)
- [Reusable workflows](https://docs.github.com/en/actions/using-workflows/reusing-workflows)
- [Audit log retention](https://docs.github.com/en/enterprise-cloud@latest/admin/monitoring-activity-in-your-enterprise/reviewing-audit-logs-for-your-enterprise/about-the-audit-log-for-your-enterprise)
- [Azure Storage from GitHub Actions (OIDC)](https://docs.github.com/en/actions/deployment/security-hardening-your-deployments/configuring-openid-connect-in-azure)

---

**Next:** Week 5, Lab 14 — Custom agent with memory expiration rules.

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-12-Retry-Rollback-Pattern|← Lab 12 Retry Rollback Pattern]] |
| → Next lab | [[Lab-14-Memory-Expiration-Rules|Lab 14 Memory Expiration Rules →]] |
| 📖 Theory | [[Week-04-Tool-Permissions-CI]] |
| 🏠 Index | [[_INDEX]] |
