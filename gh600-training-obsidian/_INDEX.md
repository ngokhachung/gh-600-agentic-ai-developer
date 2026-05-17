---
title: "GH-600 Exam Prep — Vault Index"
tags:
  - "index"
  - "gh600"
cssclass: gh600-index
---

# GH-600 Agentic AI Developer — Study Vault

> **Beta exam discount:** `GH600Flanders` — 80% off, valid until **31 May 2026**

---

## Quick navigation

| Section | Files | Status |
|---|---|---|
| [[Theory/Week-01-Agentic-AI-Foundations\|Week 1 — Foundations]] | Theory + Labs 01–02 | Week 1 |
| [[Theory/Week-02-Agent-Architecture-SDLC\|Week 2 — Architecture]] | Theory + Labs 03–06 | Week 2 |
| [[Theory/Week-03-MCP-Deep-Dive\|Week 3 — MCP]] | Theory + Labs 07–10 | Week 3 |
| [[Theory/Week-04-Tool-Permissions-CI\|Week 4 — Permissions & CI]] | Theory + Labs 11–13 | Week 4 |
| [[Theory/Week-05-Memory-State-Evaluation\|Week 5 — Memory & Eval]] | Theory + Labs 14–16 | Week 5 |
| [[Theory/Week-06-Multi-Agent-Orchestration\|Week 6 — Multi-Agent]] | Theory + Labs 17–19 | Week 6 |
| [[Theory/Week-07-Guardrails-Security-RAI\|Week 7 — Security & RAI]] | Theory + Labs 20–21 | Week 7 |
| [[Theory/Week-08-Exam-Strategy-Review\|Week 8 — Exam Prep ⭐]] | Cheat sheet + 20 Qs | Week 8 |

---

## All Theory files

```dataview
TABLE
  week AS "Week",
  skill_cluster AS "Skill Cluster",
  exam_weight AS "Exam Weight",
  length(related_labs) AS "# Labs"
FROM "Theory"
SORT week ASC
```

---

## All Labs

```dataview
TABLE
  week AS "Week",
  skill_cluster AS "Cluster",
  difficulty AS "Difficulty",
  effort_minutes AS "Effort (min)"
FROM "Labs"
SORT lab_number ASC
```

---

## Labs by difficulty

### 🟥 Hard
```dataview
TABLE
  lab_number AS "#",
  skill_cluster AS "Cluster",
  effort_minutes AS "Effort"
FROM "Labs"
WHERE difficulty = "Hard"
SORT lab_number ASC
```

### 🟧 Medium
```dataview
TABLE
  lab_number AS "#",
  skill_cluster AS "Cluster",
  effort_minutes AS "Effort"
FROM "Labs"
WHERE difficulty = "Medium"
SORT lab_number ASC
```

### 🟩 Easy
```dataview
TABLE
  lab_number AS "#",
  skill_cluster AS "Cluster"
FROM "Labs"
WHERE difficulty = "Easy"
SORT lab_number ASC
```

---

## Browse by skill cluster

### Foundations
- [[Theory/Week-01-Agentic-AI-Foundations]]
- [[Labs/Lab-01-Setup-Environment]]
- [[Labs/Lab-02-Observe-Plan-Act-Evaluate]]

### Architecture & SDLC
- [[Theory/Week-02-Agent-Architecture-SDLC]]
- [[Labs/Lab-03-Session-Log-Traceability]]
- [[Labs/Lab-04-Custom-Agent-Structured-Plan]]
- [[Labs/Lab-05-Branch-Protection-CODEOWNERS]]
- [[Labs/Lab-06-Observability-Artifacts]]

### Tool Use & MCP
- [[Theory/Week-03-MCP-Deep-Dive]]
- [[Labs/Lab-07-GitHub-MCP-VSCode]]
- [[Labs/Lab-08-Microsoft-Learn-MCP-Grounding]]
- [[Labs/Lab-09-MCP-Registry-Policy]]
- [[Labs/Lab-10-Build-MCP-Server-TypeScript]]

### Tool Use & CI
- [[Theory/Week-04-Tool-Permissions-CI]]
- [[Labs/Lab-11-GitHub-Actions-Agent-Trigger]]
- [[Labs/Lab-12-Retry-Rollback-Pattern]]
- [[Labs/Lab-13-Traceability-Artifact-Retention]]

### Memory & Evaluation
- [[Theory/Week-05-Memory-State-Evaluation]]
- [[Labs/Lab-14-Memory-Expiration-Rules]]
- [[Labs/Lab-15-Evaluation-Harness]]
- [[Labs/Lab-16-Failure-Root-Cause]]

### Multi-Agent Orchestration
- [[Theory/Week-06-Multi-Agent-Orchestration]]
- [[Labs/Lab-17-Multi-Agent-Workflow]]
- [[Labs/Lab-18-Supervisor-Pattern-Handoff]]
- [[Labs/Lab-19-Agent-Lifecycle-Management]]

### Security & RAI
- [[Theory/Week-07-Guardrails-Security-RAI]]
- [[Labs/Lab-20-Approval-Gate-Production-Deploy]]
- [[Labs/Lab-21-Defense-In-Depth]]

### Exam Prep
- [[Theory/Week-08-Exam-Strategy-Review]]

---

## Defense in Depth — 7 Layers quick reference

| Layer | What it controls | Key labs |
|---|---|---|
| 1 — Identity & Auth | Who can act; OIDC, scoped tokens | [[Labs/Lab-20-Approval-Gate-Production-Deploy]] |
| 2 — Network | Where agent can connect; firewall allowlist | [[Labs/Lab-21-Defense-In-Depth]] |
| 3 — Tool Access | What tools agent can call; MCP registry-only | [[Labs/Lab-09-MCP-Registry-Policy]] |
| 4 — Repo Controls | Branch protection, CODEOWNERS, push protection | [[Labs/Lab-05-Branch-Protection-CODEOWNERS]] |
| 5 — Workflow Gates | Environment approval, two-person rule, wait timer | [[Labs/Lab-20-Approval-Gate-Production-Deploy]] |
| 6 — Detection | CodeQL, secret scanning, Dependabot | [[Labs/Lab-21-Defense-In-Depth]] |
| 7 — Audit | Session logs, artifact retention, daily snapshot | [[Labs/Lab-13-Traceability-Artifact-Retention]] |

> 📌 **Strictest wins · Default deny · Audit everything · Each layer is independent**

---

## Exam hot topics

> Quickly reviewable before the exam. Each link goes directly to the relevant file.

- **Plan-Act-Evaluate cycle** → [[Labs/Lab-02-Observe-Plan-Act-Evaluate]]
- **Custom agent `.agent.md` frontmatter fields** → [[Labs/Lab-04-Custom-Agent-Structured-Plan]]
- **Branch protection rules** (required approvals, CODEOWNERS, include admins) → [[Labs/Lab-05-Branch-Protection-CODEOWNERS]]
- **MCP transport types** (stdio / HTTP / SSE) → [[Theory/Week-03-MCP-Deep-Dive]]
- **Registry-only policy + which plans** → [[Labs/Lab-09-MCP-Registry-Policy]]
- **Least-privilege permissions** → [[Labs/Lab-11-GitHub-Actions-Agent-Trigger]]
- **Retry safe vs unsafe** (401 vs 429) → [[Labs/Lab-12-Retry-Rollback-Pattern]]
- **Artifact retention 90d vs forever** → [[Labs/Lab-13-Traceability-Artifact-Retention]]
- **3 memory tiers** → [[Labs/Lab-14-Memory-Expiration-Rules]]
- **6 root cause categories** → [[Labs/Lab-16-Failure-Root-Cause]]
- **Supervisor pattern + handoff doc** → [[Labs/Lab-18-Supervisor-Pattern-Handoff]]
- **Shadow → canary → active lifecycle** → [[Labs/Lab-19-Agent-Lifecycle-Management]]
- **Two-person rule + OIDC** → [[Labs/Lab-20-Approval-Gate-Production-Deploy]]
- **7 layers Defense in Depth** → [[Labs/Lab-21-Defense-In-Depth]]
- **Cheat sheet + 20 practice Qs** → [[Theory/Week-08-Exam-Strategy-Review]]
