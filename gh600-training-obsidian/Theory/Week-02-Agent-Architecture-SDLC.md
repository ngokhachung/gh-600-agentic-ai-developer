---
title: "Week 02 — Agent Architecture & SDLC"
type: theory
week: 2
skill_cluster: "Architecture & SDLC"
exam_weight: "High"
tags:
  - "#week-02"
  - "#architecture"
  - "#sdlc"
  - "#custom-agents"
  - "#branch-protection"
  - "#theory"
prev: "[[Week-01-Agentic-AI-Foundations]]"
next: "[[Week-03-MCP-Deep-Dive]]"
related_labs:
  - "[[Lab-03-Session-Log-Traceability]]"
  - "[[Lab-04-Custom-Agent-Structured-Plan]]"
  - "[[Lab-05-Branch-Protection-CODEOWNERS]]"
  - "[[Lab-06-Observability-Artifacts]]"
---

# WEEK 2 — AGENT ARCHITECTURE & SDLC INTEGRATION

> **Week 2 objective:** Master the first skill cluster of the exam — design correct agent architecture, integrate it into the SDLC, separate planning/reasoning/action, and configure observability.

**Effort:** 10–12 hours (6 hours theory + 4–6 hours labs)
**Exam skill cluster:** **Skill 1 — Prepare agent architecture and SDLC processes (15–20%)**
**Primary Microsoft Learn module:** [Designing Agent Architecture and SDLC Integration](https://learn.microsoft.com/en-us/training/modules/design-agent-architecture-integration/)

---

## 1. Integrating agents into the SDLC

### 1.1. SDLC stages where agents participate

```
Issue/Spec   ──▶  Design  ──▶  Code  ──▶  Review  ──▶  CI/Test  ──▶  Deploy  ──▶  Monitor
   │             │           │          │           │             │            │
   ▼             ▼           ▼          ▼           ▼             ▼            ▼
[Planner    [Architect  [Coding    [Review    [Test agent   [Deploy     [Triage
 agent]      agent]      agent]     agent]     / Security    agent]      agent]
                                              scanner]
```

### 1.2. Determining WHICH steps an agent should handle

> 📌 **Important consideration:** Not every step is appropriate for an agent.

**Suitable for an agent (low-risk, repetitive, well-specified):**
- ✅ Writing unit tests for existing functions
- ✅ Updating documentation to match new code
- ✅ Refactoring variable names and formatting code
- ✅ Triaging issues (applying labels, assigning)
- ✅ Dependency updates following Dependabot
- ✅ Generating boilerplate code
- ✅ Reviewing PRs for style and formatting issues

**NOT suitable for fully autonomous agents (high-risk):**
- 🚫 Modifying production database schemas
- 🚫 Rotating production secrets
- 🚫 Merging PRs to the main branch
- 🚫 Approving security policy changes
- 🚫 Deploying to production
- 🚫 Changing team access permissions

→ For high-risk actions, use the pattern **agent proposes → human approves → agent executes**.

### 1.3. Defining Input/Output/Success criteria

Every agent must have a clear **contract**:

```yaml
# Example contract for a review agent
input:
  - type: pull_request
  - required: changed_files, PR description
  - optional: linked_issue, comments

output:
  - PR comment listing issues found
  - Code suggestions (suggestion blocks)
  - Label: "needs-changes" or "lgtm-by-agent"

success_criteria:
  - Comment posted within 5 minutes
  - Zero false positives for security findings
  - Coverage of at least 80% of changed lines
  - Never approve a PR (comment only)
```

→ Common exam question: "What must be defined before deploying an agent?" → I/O/Success criteria.

---

## 2. Common anti-patterns

> 🚫 These patterns frequently appear as **attractive but incorrect** answer choices on the exam.

### 2.1. Anti-pattern 1: "Big-bang agent"

❌ A single agent doing everything (review + test + deploy + monitor).

**Problems:**
- Difficult to debug when errors occur
- Requires broad permissions, violating least privilege
- Memory bloats easily
- Hard to scale

✅ **Fix:** Decompose into multiple small agents, each with a single clear responsibility.

### 2.2. Anti-pattern 2: "Execute before plan validation"

❌ The agent plans and executes immediately, with no pause to validate.

**Problems:**
- A wrong plan leads to wrong actions, which are hard to roll back
- Eliminates the opportunity for human review

✅ **Fix:** Configure the agent to **emit a plan first**, pause, validate (automatically or by a human), and only then execute.

### 2.3. Anti-pattern 3: "Hidden actions"

❌ The agent performs actions without logging or producing artifacts.

**Problems:**
- Cannot trace incidents
- Violates compliance requirements

✅ **Fix:** Every action must produce an inspectable artifact (log, plan file, scan report).

### 2.4. Anti-pattern 4: "Approval everywhere"

❌ Every action, however small, requires human approval.

**Problems:**
- Velocity drops dramatically
- Developers experience approval fatigue
- Eventually leads to "rubber-stamp approvals" (blind approval)

✅ **Fix:** **Right-size human intervention** — require approval only for actions with real risk.

### 2.5. Anti-pattern 5: "Trust untrusted input"

❌ The agent reads a comment from an external contributor and follows instructions found in it.

**Problems:**
- Prompt injection attack vector
- Can be tricked into exfiltrating secrets

✅ **Fix:** Treat all external input as untrusted. Add guardrails so the agent does not execute instructions found in comments or issue bodies from outsiders.

---

## 3. Separating PLANNING / REASONING / ACTION

This is **one of the most important concepts** on the exam.

### 3.1. Why must they be separated?

| Phase | Purpose | Output |
|---|---|---|
| **Planning** | Decompose the task | Structured plan (YAML/JSON/Markdown) |
| **Reasoning** | Analyze and decide within each step | Decision log, justification |
| **Action** | Execute (invoke tools, modify files) | Side effects (commits, PRs, files) |

**Benefits of separation:**
- The plan can be reviewed and validated before action occurs
- Reasoning can be audited for debugging
- Action permissions can be scoped tightly

### 3.2. Configure the agent to emit a structured plan

In the `.agent.md` file, instruct the agent as follows:

```markdown
---
name: feature-implementer
description: Implement features with structured planning
tools:
  - read_file
  - write_file
  - run_terminal
---

You are a feature implementation agent. Follow this protocol:

## Phase 1: PLAN (mandatory)
Output a YAML plan with this schema:
```yaml
plan:
  goal: <restate the goal>
  steps:
    - id: 1
      action: <what to do>
      files_affected: [list]
      tool: <which tool>
      risk: low|medium|high
      success_criteria: <how to verify>
  estimated_duration: <minutes>
  risks_identified: [list]
```
STOP after emitting the plan. Wait for human approval before Phase 2.

## Phase 2: ACT (only after approval)
Execute each step in order. After each step, output:
```yaml
step_result:
  id: <step id>
  status: completed|failed|skipped
  artifact: <file/log reference>
```

## Phase 3: EVALUATE
Run tests, lint, scans. Report results.
```

### 3.3. Validate the plan before executing

**Three approaches to plan validation:**

1. **Human validation:** Post the plan as a PR comment for reviewer approval.
2. **Automated validation:** Another agent (a validator) reads the plan and checks schema and business rules.
3. **Policy validation:** The plan must pass policy checks (e.g., must not modify `.github/workflows/`).

→ Exam question: "What is the safest way to allow an agent to execute a plan?" → **Validate the plan first, and only run actions after validation passes.**

### 3.4. Prevent action until the plan is approved

Common techniques:

**Option A: Plan file as a gate**
```yaml
# Workflow: only run the action job if plan.yaml exists and is valid
jobs:
  validate-plan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Check plan exists
        run: test -f plan/plan.yaml
      - name: Validate plan schema
        run: yamllint plan/plan.yaml
  
  execute-plan:
    needs: validate-plan
    if: success()
    runs-on: ubuntu-latest
    steps:
      - name: Run agent action
        run: # only after plan approved
```

**Option B: Two-PR pattern**
1. First PR contains `plan.yaml` → human approves and merges
2. Second PR contains the code changes implementing the plan

---

## 4. Observability and control for autonomous agents

### 4.1. Three axes of autonomy

```
        Low autonomy ◀────────────────▶ High autonomy
        
[Suggest only]  [Human-in-loop]  [Human-on-loop]  [Full auto]
     │                │                │                │
  Comment       Approve each    Notify, can           Fully
  suggestions   critical action  intervene            autonomous
                                                      (low risk only)
```

**Right-sizing:** The more risk an action carries, the lower the autonomy.

### 4.2. Configure inspectable artifacts

An agent must produce artifacts at the following tiers:

| Tier | Artifact | Storage location |
|---|---|---|
| **Plan** | `plan.yaml` | PR description + workflow artifact |
| **Execution log** | Step-by-step log | GitHub Actions log + artifact |
| **Output** | Code diff, generated files | Branch + commit history |
| **Evaluation** | Test results, scan reports | Status checks + artifacts |
| **Decision rationale** | Why the agent chose option X | Comment or log file |

→ The goal: anyone opening the PR can trace "what the agent did and why".

### 4.3. Human intervention without slowing delivery

Common patterns:

**Pattern 1: Tiered approval**
- Low-risk actions (formatting, fixing a typo): auto-merge after CI passes
- Medium-risk (logic changes in non-critical paths): require 1 human reviewer
- High-risk (security, payments, auth): require 2 reviewers plus CODEOWNERS

**Pattern 2: Async review**
- The agent creates a draft PR
- Reviewers are automatically requested from CODEOWNERS
- Notifications via Slack/Teams
- Reviewers approve or request changes asynchronously (without blocking the agent)

**Pattern 3: Batch approval**
- The agent groups many micro-changes into a single PR
- Humans review once instead of per commit

---

## 5. Custom Agent Profile — standard structure

The file `.github/agents/<name>.agent.md` contains YAML frontmatter plus a Markdown prompt:

```markdown
---
name: security-reviewer
description: Reviews PRs for security issues without modifying code
tools:
  - read_file
  - github_pr_comment
  - codeql_search
mcp-servers:
  - github
  - microsoft-learn
model: gpt-4o          # optional, IDE only
target: vscode         # optional: vscode | github-copilot | omit for both
---

# Security Reviewer Agent

You are a security-focused code reviewer.

## Scope
- Only analyze code changes in pull requests
- Never modify code directly
- Post findings as PR review comments

## Process
1. List changed files
2. For each file, scan for: SQL injection, XSS, hardcoded secrets, unsafe deserialization
3. For each finding, post a review comment with:
   - Severity (High/Medium/Low)
   - Vulnerable line(s)
   - Suggested fix
   - OWASP/CWE reference

## Constraints
- Maximum 30,000 characters in this prompt
- Do not approve PRs — only comment
- If unsure, mark as "needs human review"
```

**Key properties:**

| Property | Required? | Description |
|---|---|---|
| `name` | ✅ | Display name in the agent dropdown |
| `description` | ✅ | Short description |
| `tools` | ❌ | Tool whitelist. `[]` disables all tools. Omit to use defaults. |
| `mcp-servers` | ❌ | MCP servers the agent may use |
| `model` | ❌ | Model used (IDE only — VS Code, JetBrains, Eclipse, Xcode) |
| `target` | ❌ | `vscode` or `github-copilot` — where the agent is usable |

**Filename rules:**
- Allowed characters only: `. - _ a-z A-Z 0-9`
- Examples: `security-reviewer.agent.md`, `test_writer.agent.md`

**Storage locations:**
- **Repository:** `.github/agents/<name>.agent.md` — usable within this repository
- **User profile (IDE):** usable across all your workspaces

---

## 6. Boundaries between Plan, Reason, Action — concrete patterns

### 6.1. Planner-Executor pattern (recommended)

```
┌──────────────┐         ┌──────────────┐
│              │  plan   │              │
│   PLANNER    │ ──────▶ │   HUMAN      │
│   AGENT      │ ◀────── │   REVIEWER   │
│              │ approve │              │
└──────────────┘         └──────────────┘
       │
       │ approved plan
       ▼
┌──────────────┐
│  EXECUTOR    │
│  AGENT       │
└──────────────┘
```

- **Planner agent:** read-only permissions, analyzes and proposes the plan.
- **Executor agent:** write permissions, but runs strictly according to the approved plan.

### 6.2. Plan-as-Code pattern

The plan is committed as a YAML/JSON file in the repository:
```
.agent-plans/
  └── ISSUE-123-add-rate-limiting.yaml
```

Benefits:
- The plan is version-controlled
- Reviewers review the plan as they would code (via PR)
- Clear audit trail

### 6.3. Checkpoint-Resume pattern

For long-running tasks, divide work into checkpoints:
- After every N steps, persist state to an artifact
- If the agent fails, resume from the latest checkpoint instead of starting over

---

## 7. Sample questions — self-check

### Question 1
**You need to deploy an agent to review PRs. What should be the FIRST step?**

A. Grant the agent full permissions
B. Define input/output/success criteria
C. Run the agent on the main branch as a trial
D. Configure the agent to auto-approve PRs

→ **Answer: B.** You cannot design correctly without a defined contract.

### Question 2
**Which anti-pattern violates the principle of "separation of planning and action"?**

A. The agent emits a YAML plan
B. The agent pauses to wait for human approval of the plan
C. The agent plans and executes in the same step
D. The plan is committed as a file in the repository

→ **Answer: C.**

### Question 3
**What is the best way to allow an agent to perform autonomous actions while staying safe?**

A. Grant the agent admin permissions
B. Allow the agent to merge directly to main
C. Right-size autonomy by risk level and produce inspectable artifacts
D. Disable all branch protection

→ **Answer: C.**

---

## 8. Exam-specific notes

Questions in this cluster frequently use these keywords:
- "MOST appropriate first step"
- "BEST way to integrate agent"
- "Which of these is an anti-pattern"
- "How to balance autonomy and safety"

**Tip:** If an answer option contains phrases such as "full access", "skip review", "merge directly", or "execute without plan" — it is usually INCORRECT.

---

## 9. Reading resources

1. **Microsoft Learn:** [Designing Agent Architecture and SDLC Integration](https://learn.microsoft.com/en-us/training/modules/design-agent-architecture-integration/)
2. **GitHub Docs:** [Prepare for custom agents](https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-for-organization/prepare-for-custom-agents)
3. **GitHub Docs:** [About custom agents](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-custom-agents)
4. **GitHub Docs:** [Custom agents configuration](https://docs.github.com/en/copilot/reference/custom-agents-configuration)
5. **GitHub Docs:** [Implementation planner tutorial](https://docs.github.com/en/copilot/tutorials/customization-library/custom-agents/implementation-planner)
6. **GitHub Docs:** [Your first custom agent](https://docs.github.com/en/copilot/tutorials/customization-library/custom-agents/your-first-custom-agent)

---

## 10. End-of-week 2 self-check

1. List 5 SDLC stages where an agent is appropriate, and 3 stages where full automation is NOT appropriate.
2. Describe 5 key anti-patterns when designing agents.
3. Why must Plan / Reason / Action be separated? Provide 2 concrete benefits.
4. Draw the Planner-Executor pattern and explain each agent's role.
5. What properties exist in an `.agent.md` file? What does `tools: []` mean?
6. What is right-sizing autonomy? Provide one tiered-approval example.
7. What is the "Plan-as-Code" pattern? What are its benefits?

→ A score of 6/7 indicates readiness to proceed to Week 3 (MCP).

---

**Week 2 labs:**
- Lab 04: Create your first custom agent with structured plan output
- Lab 05: Set up branch protection and CODEOWNERS to guardrail an agent
- Lab 06: Configure observability — artifacts for every agent action

---

## Navigation

| | |
|---|---|
| ← Prev | [[Week-01-Agentic-AI-Foundations|← Week 01 Agentic AI Foundations]] |
| → Next | [[Week-03-MCP-Deep-Dive|Week 03 MCP Deep Dive →]] |
| 🔬 Related labs | [[Lab-03-Session-Log-Traceability]] · [[Lab-04-Custom-Agent-Structured-Plan]] · [[Lab-05-Branch-Protection-CODEOWNERS]] · [[Lab-06-Observability-Artifacts]] |
| 🏠 Index | [[_INDEX]] |
