---
title: "Week 01 — Agentic AI Foundations"
type: theory
week: 1
skill_cluster: "Foundations"
exam_weight: "High"
tags:
  - "#week-01"
  - "#foundations"
  - "#plan-act-evaluate"
  - "#agentic-ai"
  - "#theory"
prev: null
next: "[[Week-02-Agent-Architecture-SDLC]]"
related_labs:
  - "[[Lab-01-Setup-Environment]]"
  - "[[Lab-02-Observe-Plan-Act-Evaluate]]"
---

# WEEK 1 — GITHUB COPILOT & AGENTIC AI FOUNDATIONS

> **Week 1 objective:** Build a foundational mental model for agentic AI, clearly distinguish an agent from an assistant, understand the `plan → act → evaluate` cycle, and recognize GitHub's role as the **system of record and control plane** for agent workflows.

**Effort:** 10 hours (6 hours theory + 4 hours observational practice)
**Exam skill cluster:** Foundational — applies to all 6 clusters
**Primary Microsoft Learn module:** [Foundations of Agentic AI in GitHub](https://learn.microsoft.com/en-us/training/modules/foundations-agentic-ai/)

---

## 1. What is agentic AI?

### 1.1. Definition

**Agentic AI** is AI capable of **proactively** planning, executing actions, evaluating results, and self-correcting — rather than only responding passively to each question.

In the software development context:
- An **AI assistant** (such as classic Copilot autocomplete) suggests code based on the current context — the developer makes the final decision.
- An **AI agent** (such as Copilot Coding Agent or Agent Mode) receives an **objective** (issue or task), decomposes it into steps, invokes tools, modifies files, runs tests, and opens a pull request — the developer becomes the **supervisor and approver**.

### 1.2. Assistant vs. Agent comparison

| Criterion | AI Assistant | AI Agent |
|---|---|---|
| **Input** | A question or code snippet | A goal or task |
| **Scope of action** | Reply, suggest | Multi-step execution, tool invocation |
| **Access** | Read context | Read + Write (code, PR, branches) |
| **Autonomy** | Low — single-turn interaction | High — multi-turn execution |
| **Developer role** | Decision-maker | Supervisor and reviewer |
| **Output** | Text, code suggestion | Pull request, commits, artifacts |

### 1.3. Concrete example

- **Assistant:** "Write a function to validate an email" → Copilot suggests code → you accept or reject.
- **Agent:** Assign the issue "Add rate limiting to the `/login` API endpoint" to the Copilot Coding Agent → the agent:
  1. Reads the codebase and finds the existing middleware
  2. Produces a plan: add new middleware, write tests, update documentation
  3. Creates a branch and commits code
  4. Runs tests
  5. Opens a pull request and requests review

---

## 2. The Plan → Act → Evaluate cycle

This is the **core loop** that every agent follows. Understanding this loop is essential for the exam.

```
┌─────────────────────────────────────────────────────────┐
│                                                         │
│   ┌────────┐      ┌────────┐       ┌──────────┐         │
│   │  PLAN  │ ───▶ │  ACT   │ ────▶ │ EVALUATE │         │
│   └────────┘      └────────┘       └──────────┘         │
│        ▲                                  │             │
│        └──────────────────────────────────┘             │
│             (loop or terminate based on results)        │
└─────────────────────────────────────────────────────────┘
```

### 2.1. PLAN phase

The agent analyzes the objective and decomposes it into actionable steps. The output of this phase is a **structured plan** — a reviewable, inspectable plan.

**Characteristics of a good plan:**
- Discrete, numbered steps
- Each step has explicit success criteria
- Lists the tools and files involved
- Flags high-risk steps that require human approval

### 2.2. ACT phase

The agent executes each step in the plan, using tools (file editor, shell, MCP servers) to interact with the environment.

**Characteristics of safe execution:**
- Tools are scoped via least privilege
- Each action is logged for traceability
- Includes error handling: retry, rollback, escalation

### 2.3. EVALUATE phase

The agent (or another agent or human) verifies the result: did tests pass? did the linter pass? is the security scan clean?

**Evaluation signals:**
- **Quantitative:** test coverage, scan results, build status
- **Qualitative:** code review comments, human approvals

---

## 3. GitHub as the System of Record + Control Plane

This is the **most important concept** in Week 1. Exam questions repeatedly return to this idea.

### 3.1. What does "system of record" mean?

GitHub is the **official, audit-logged storage location** for every agent action:
- Commits have **author = agent** (e.g., `copilot-swe-agent[bot]`)
- Pull requests include a full **session log**
- Artifacts (build, scan, test reports) are attached to workflow runs
- Branch protection rules define who can merge

→ When you need to audit or demonstrate compliance, you do not need to gather logs from ten separate systems. GitHub is the **single source of truth**.

### 3.2. What does "control plane" mean?

GitHub is where you **configure and enforce** agent behavior:
- Custom agent profiles (`.github/agents/*.agent.md`) — define agent behavior
- Branch protection — prevent agents from merging directly
- CODEOWNERS — require reviewers for sensitive files
- Required status checks — CI and security scans must pass
- Repository rulesets — policy enforced at the organization or enterprise level
- MCP allowlist — agents can only use approved MCP servers
- Firewall allowlist — agents can only reach approved domains

→ All guardrails are configurable from the GitHub UI or API.

### 3.3. Why does this matter?

On the exam, when you see answer options such as:
- "Configure this in an external system outside GitHub" — usually INCORRECT
- "Configure this in GitHub repository or organization settings" — usually CORRECT

The rationale: GitHub intends for GitHub itself to be the sole control plane so that all rules are enforced consistently and produce a single audit trail.

---

## 4. Responsibilities, risks, and anti-patterns

### 4.1. Developer and team responsibilities when agents are involved

When an agent does the work, your responsibilities do not disappear — they shift:

| Responsibility | Description |
|---|---|
| **Define intent** | Write clear issues and specifications for the agent |
| **Set guardrails** | Configure permissions, allowlists, branch protection |
| **Review output** | Read PRs, inspect the plan, evaluate the code |
| **Maintain quality** | Maintain tests, security scans, lint rules |
| **Audit** | Periodically review session logs and artifacts |

### 4.2. Primary risks

| Risk | Consequence | Mitigation |
|---|---|---|
| **Data exfiltration** | Code or secrets leak externally | Firewall allowlist, secret scanning |
| **Prompt injection** | Agent is tricked into harmful actions | MCP allowlist, do not trust untrusted input |
| **Over-autonomous action** | Agent merges directly to main | Branch protection, required reviewers |
| **Drift** | Long-running agent diverges from original spec | Re-validate plan, checkpoint state |
| **Context bloat** | Memory fills, agent forgets objective | Memory scoping, expiration rules |
| **Tool misuse** | Agent calls the wrong tool or wrong parameters | Tool permissions, schema validation |

### 4.3. Anti-patterns to AVOID

> 🚫 **These patterns frequently appear in "what NOT to do" questions on the exam.**

1. **Allowing the agent to act before its plan is approved**
   → Loss of control, difficult to debug.

2. **Granting the agent admin or full access from the start**
   → Violates least privilege. Start with minimum permissions and expand as needed.

3. **Ignoring agent artifacts**
   → Loss of traceability. Every session must produce logs and artifacts for review and audit.

4. **One giant agent doing everything**
   → Hard to debug, hard to isolate failures. Split into multiple narrowly scoped agents.

5. **No human approval for irreversible changes**
   → Production deploys, migrations, and key rotation must have a human gate.

6. **Trusting agent output without evaluation**
   → Requires automated scans (CodeQL, Dependabot) plus human review.

7. **Allowing the agent to persist memory indefinitely**
   → Stale context leads to incorrect decisions. Requires expiration and pruning rules.

8. **Disabling the agent firewall to "simplify"**
   → Opens the door to data exfiltration. Keep the allowlist and add specific domains as needed.

---

## 5. The Contributor Model applied to agents

GitHub recommends treating an agent as a **junior contributor**:

| Junior developer joining a team | AI Agent |
|---|---|
| Cannot merge directly to main | Branch protection prevents it |
| Code must pass PR review | CODEOWNERS requires reviewers |
| Tests must pass | Required status checks |
| No access to production secrets | Least-privilege secret scope |
| Has a mentor for supervision | Human-in-the-loop for risky actions |
| Gains experience and improves over time | Tune the agent based on evaluation results |

A common exam question: "What is the best way to onboard an agent into a repository?" → Apply the contributor model — do not grant full access immediately.

---

## 6. Traceability — a mandatory requirement

Every agent action must be **traceable**. GitHub provides several mechanisms:

- **Commit metadata:** `Co-authored-by:` identifies which agent committed
- **PR session log:** every PR includes a detailed log of the agent's steps
- **Workflow artifacts:** save the plan, logs, and output as downloadable artifacts
- **Audit log (Enterprise):** every configuration change is recorded
- **Branch history:** disallow force-push to preserve history

When designing an agent, always ask: "**If this PR causes a problem three months from now, can I trace it back?**"

---

## 7. Special notes for the GH-600 exam

Week 1 provides the **common vocabulary** for the entire exam. The following terms appear repeatedly:

- **SDLC integration** — embedding the agent in the code lifecycle (dev → review → CI → deploy)
- **System of record** — GitHub is the authoritative storage location
- **Control plane** — GitHub is where rules are configured
- **Plan / Act / Evaluate** — the standard loop
- **Inspectable artifact** — reviewable output (not a hidden result)
- **Human-in-the-loop** — human approval before risky actions
- **Contributor model** — treat the agent as a junior developer
- **Least privilege** — minimum permissions needed to complete the task
- **Traceability** — every action has an audit trail

---

## 8. Further reading

### Required (read carefully)

1. **Microsoft Learn module:** [Foundations of Agentic AI in GitHub](https://learn.microsoft.com/en-us/training/modules/foundations-agentic-ai/) — 8 units
2. **GitHub Docs:** [About GitHub Copilot Coding Agent](https://docs.github.com/en/copilot/concepts/agents/cloud-agent)
3. **GitHub Docs:** [About custom agents](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-custom-agents)
4. **GitHub Blog:** [New GitHub Certified: Agentic AI Developer](https://techcommunity.microsoft.com/blog/skills-hub-blog/new-github-certified-agentic-ai-developer/4517571)

### Reference

5. **Video:** GitHub YouTube — search "Copilot Coding Agent", "Agent Mode"
6. **Official Study Guide:** [GH-600 Study Guide](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/gh-600)

---

## 9. End-of-week self-check

Answer the following questions (without referring to materials) before moving on to Week 2:

1. State three core differences between an AI assistant and an AI agent.
2. Describe the Plan → Act → Evaluate cycle with a concrete example.
3. Why is GitHub called the "system of record and control plane" for agents?
4. List five anti-patterns when deploying agents.
5. Why is the "contributor model" a good way to onboard an agent?
6. State four traceability mechanisms GitHub provides for agent actions.
7. When an exam question contrasts "configure in GitHub" with "configure in an external system" — which is usually correct, and why?

→ If you can answer at least 6/7, you are ready to proceed to Week 2.

---

**Week 1 labs:**
- Lab 01: Setup the environment and try GitHub Copilot Agent Mode
- Lab 02: Observe the Plan → Act → Evaluate cycle on a real repository
- Lab 03: Explore session logs and traceability artifacts


---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** What is the key difference between an AI assistant and an agentic AI?
**A:** An assistant responds to one prompt at a time. An agent runs a multi-step autonomous loop (Plan-Act-Evaluate) and can call tools, modify files, and iterate without re-prompting.


---

## Navigation

| | |
|---|---|
| ← Prev | *(start)* |
| → Next | [[Week-02-Agent-Architecture-SDLC|Week 02 Agent Architecture SDLC →]] |
| 🔬 Related labs | [[Lab-01-Setup-Environment]] · [[Lab-02-Observe-Plan-Act-Evaluate]] |
| 🏠 Index | [[_INDEX]] |
