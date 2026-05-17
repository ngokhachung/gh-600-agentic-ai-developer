---
title: "Week 08 — Exam Strategy & Review"
type: theory
week: 8
skill_cluster: "Exam Prep"
exam_weight: "Critical"
tags:
  - "#week-08"
  - "#exam-prep"
  - "#cheat-sheet"
  - "#practice-questions"
  - "#theory"
prev: "[[Week-07-Guardrails-Security-RAI]]"
next: null
related_labs:
  []
---

# WEEK 8 — COMPREHENSIVE REVIEW & EXAM STRATEGY

> **Week 8 objective:** Consolidate all material from the previous 7 weeks, complete practice questions, become familiar with the exam sandbox, and develop an exam strategy.

**Effort:** ~10 hours of review + 1 exam session
**Exam skill cluster:** Covers all 6 skill clusters

---

## 1. Cheat sheet — full exam summary

### 1.1. Six skill clusters and weighting

| # | Skill cluster | Weight | Study week |
|---|---|---|---|
| 1 | Prepare agent architecture and SDLC processes | 15–20% | W2 |
| 2 | Implement tool use and environment interaction | **20–25%** ⭐ | W3–W4 |
| 3 | Manage memory, state, and execution | 10–15% | W5A |
| 4 | Perform evaluation, error analysis, and tuning | 15–20% | W5B |
| 5 | Orchestrate multi-agent coordination | 15–20% | W6 |
| 6 | Implement guardrails and accountability | 10–15% | W7 |

### 1.2. Core concepts cheat sheet

| Concept | One-liner |
|---|---|
| **Plan → Act → Evaluate** | The standard loop for every agent |
| **System of record** | GitHub is the authoritative storage |
| **Control plane** | GitHub is where rules are configured |
| **Contributor model** | Treat the agent as a junior developer |
| **Least privilege** | Minimum permissions required |
| **Right-sizing autonomy** | Approval driven by risk, not uniform |
| **Defense in depth** | Multiple protection layers, never just one |
| **Inspectable artifact** | Output that can be audited |
| **Traceability** | Every action has an audit trail |
| **MCP allowlist** | Org/Enterprise level, Copilot Business/Enterprise plans |
| **Agent firewall** | Network egress control; does NOT cover MCP |

### 1.3. URLs and identifiers to remember

| Item | Value |
|---|---|
| GitHub Remote MCP | `https://api.githubcopilot.com/mcp/` |
| GitHub Enterprise Cloud MCP | `https://copilot-api.<SUB>.ghe.com/mcp` |
| Custom agent location (repo) | `.github/agents/<name>.agent.md` |
| Setup steps file | `.github/workflows/copilot-setup-steps.yml` |
| Copilot bot user | `copilot-swe-agent[bot]` |
| Firewall env var (additions) | `COPILOT_AGENT_FIREWALL_ALLOW_LIST_ADDITIONS` |
| Firewall env var (replace) | `COPILOT_AGENT_FIREWALL_ALLOW_LIST` |
| Exam pass score | 700/1000 |
| Beta discount code | `GH600Flanders` (until 31/05/2026) |
| Exam sandbox | `aka.ms/examdemo` |

---

## 2. Memorize: 30 guiding rules

### Architecture & SDLC

1. Define I/O/success criteria BEFORE implementing the agent.
2. Separate Planning → Reasoning → Action.
3. Validate the plan BEFORE allowing execution.
4. Agent profile lives at `.github/agents/<name>.agent.md` with YAML frontmatter.
5. `tools: []` = disable all; omit `tools` = use default tools.

### Tool Use & MCP

6. MCP servers have three types: STDIO/Local, HTTP, SSE (deprecated).
7. GitHub Remote MCP requires OAuth (recommended) or PAT.
8. MCP allowlist enforcement is available only for Copilot **Business/Enterprise**.
9. `Registry only` policy > `Allow all` policy (the restrictive one wins).
10. Enterprise policy overrides Organization policy.

### Environment & CI

11. The firewall covers only **agent Bash processes** in the **Actions appliance**. It does NOT cover MCP or setup steps.
12. Self-hosted runner = the built-in firewall does NOT operate.
13. Setup steps file is `.github/workflows/copilot-setup-steps.yml` — runs WITHOUT the firewall.
14. `GITHUB_TOKEN` permissions: apply least privilege; do not use `write-all`.
15. Custom agent firewall: use `*_ADDITIONS` (additive) or the base name (replace).

### Memory & State

16. Three memory types: short-term, long-term, external.
17. Memory must have expiration + pruning rules.
18. Drift detection: re-check goal, plan diff, validation gate.
19. Cross-environment state: artifacts, repo commits, KV store, MCP resources.
20. Stale context → CAS/versioning + TTL.

### Evaluation & Tuning

21. Success criteria must be defined BEFORE, not after.
22. BOTH quantitative and qualitative signals are required.
23. CodeQL, Dependabot, secret scanning = automated evaluation signals.
24. Six root causes: reasoning error, tool misuse, context issue, environment, plan-exec gap, external.
25. Tune along 5 axes: instructions, workflows, constraints, memory, tool access.

### Multi-agent

26. Five patterns: Sequential, Parallel Fan-out, Supervisor-Worker, Hub-Spoke, Iterative.
27. Isolation: branch, worktree, container, permission.
28. Conflict resolution: low → auto, medium → supervisor, high → human.

### Guardrails

29. Four autonomy levels: Suggest, Human-in-loop, Human-on-loop, Full auto.
30. Defense in depth: ≥ 3 layers for production. Never just one layer.

---

## 3. 20 practice questions

### Q1
**You need to deploy an agent to review PRs. Which action is an anti-pattern?**

A. The agent comments on issues it finds
B. The agent posts structured findings to the PR
C. The agent merges the PR after finding no issues
D. The agent proposes code fixes

→ **Answer: C.** The agent should NOT have merge permission — violates the contributor model + irreversible action.

---

### Q2
**When configuring a custom agent, what does `tools: []` mean?**

A. The agent uses all default tools
B. The agent has no tools (disabled)
C. The agent only uses MCP tools
D. Invalid configuration; the agent will not start

→ **Answer: B.** `tools: []` = disable all. Omitting `tools` uses defaults.

---

### Q3
**For which plans is MCP allowlist enforcement available?**

A. Copilot Individual + Business + Enterprise
B. Copilot Enterprise only
C. Copilot Business + Enterprise
D. All free plans

→ **Answer: C.** Business + Enterprise.

---

### Q4
**Which of the following is NOT covered by the GitHub Copilot Coding Agent firewall?**

A. Network calls from the agent Bash tool
B. MCP server connections
C. HTTPS requests from agent actions
D. Package downloads

→ **Answer: B.** The firewall does not cover MCP servers — these require a separate MCP allowlist.

---

### Q5
**Self-hosted runner + Copilot Coding Agent — what must be done with the firewall?**

A. Keep the firewall; it is compatible automatically
B. Disable the firewall (not compatible) and implement alternative network controls
C. Force-enable the firewall via an env var
D. Self-hosted runners cannot be used with the Coding Agent

→ **Answer: B.** The firewall is not compatible with self-hosted runners. It must be disabled and replaced with perimeter network controls (Azure private networking, proxy, etc.).

---

### Q6
**Best practice for `GITHUB_TOKEN` permissions in an agent workflow?**

A. `permissions: write-all` for safety
B. Set org-level default to `read`, and each workflow elevates as needed
C. Leave the GitHub Actions default
D. Disable permissions

→ **Answer: B.** Least privilege — default read, elevate when needed.

---

### Q7
**What problem do memory expiration rules address?**

A. Context bloat & stale context
B. Increased network speed
C. Reduced storage cost
D. Both A and C

→ **Answer: D.** Both — the primary reason is context bloat & staleness, along with cost.

---

### Q8
**Drift detection for a long-running agent: which method is MOST EFFECTIVE?**

A. Increase the context window
B. Re-check the goal every N steps + plan diff + validation gate
C. Restart the agent periodically
D. Give the agent broader permissions

→ **Answer: B.**

---

### Q9
**Which tool is NOT appropriate for evaluating an agent that generates UI?**

A. Lint pass rate
B. Test coverage
C. Screenshot diff + human review
D. Lighthouse performance score

→ **Answer: A.** Lint does not evaluate UX/visual quality.

---

### Q10
**When two multi-agent workflows have a MEDIUM-severity file overlap conflict, how should it be handled?**

A. Auto-resolve with last-write-wins
B. Pause all + require human approval
C. Escalate to the supervisor agent for replanning
D. Ignore and merge

→ **Answer: C.** Medium → supervisor. Low → auto. High → human.

---

### Q11
**The correct way to retire an agent:**

A. Delete the agent profile immediately
B. Set `deprecated: true` + archive + migrate tasks + preserve logs
C. Disable but keep the profile permanently
D. Replace it with another agent of the same name

→ **Answer: B.**

---

### Q12
**Four autonomy levels in INCREASING order of autonomy:**

A. Suggest → Auto → Human-on → Human-in
B. Suggest → Human-in-loop → Human-on-loop → Full auto
C. Human-in → Human-on → Auto → Suggest
D. Full auto → Human-on → Human-in → Suggest

→ **Answer: B.**

---

### Q13
**Which action MUST have human-in-the-loop approval?**

A. Format code
B. Fix a typo in docs
C. Production database migration
D. Update internal docs

→ **Answer: C.** Irreversible + compliance.

---

### Q14
**OIDC vs. Personal Access Token for cloud provider authentication:**

A. Classic PAT is always better
B. OIDC: short-lived, auto-rotates, no secret needed in the repo
C. Both are equivalent
D. OIDC is only for AWS

→ **Answer: B.**

---

### Q15
**Can required reviewers in CODEOWNERS be bypassed?**

A. Yes, repo admin can always bypass
B. No, if branch protection is enforced with "Include administrators"
C. Yes, by a bot user
D. Yes, if the CODEOWNERS file is invalid

→ **Answer: B.** When "Include administrators" is set, admins also must go through CODEOWNERS.

---

### Q16
**What does secret scanning push protection do?**

A. Detects only after push
B. Blocks push in real time when a secret is detected
C. Cleans up git history
D. Encrypts secrets in the repo

→ **Answer: B.**

---

### Q17
**An MCP config has servers `{"github": {...}, "playwright": {...}}` — how does the agent reference the `search_code` tool of github?**

A. `search_code`
B. `github.search_code`
C. `github::search_code`
D. `mcp/github/search_code`

→ **Answer: B.** Namespace `<server>.<tool>`.

---

### Q18
**Does the setup steps file run under the firewall?**

A. Yes, the same firewall as the agent
B. No, it runs without the firewall
C. Yes, with a stricter firewall
D. Depends on config

→ **Answer: B.** Setup steps run outside the firewall context.

---

### Q19
**When the agent repeatedly fails on the same task, what is the FIRST step of root cause analysis?**

A. Restart the agent with a different model
B. Read the full error message + the workflow log from beginning to end
C. Add more permissions
D. Increase the retry count

→ **Answer: B.** Do not skip — read carefully first.

---

### Q20
**What is the main benefit of the "Planner-Executor" pattern?**

A. Speed increase
B. The plan can be reviewed/validated before action; permissions are separated
C. Reduced token cost
D. Simplified setup

→ **Answer: B.**

---

## 4. Exam sandbox and format

### 4.1. Access

- URL: **aka.ms/examdemo**
- Free, untimed
- Familiarize yourself with the question types

### 4.2. Common question types

| Type | Description | Strategy |
|---|---|---|
| **Single-answer multiple choice** | 4–5 options, choose one | Eliminate distractors first |
| **Multiple answer** | Choose N of K options | Evaluate each option independently |
| **Drag and drop / Order** | Sequence items | Understand the workflow |
| **Yes/No series** | Series of Yes/No statements | Each statement is independent |
| **Case study** | Long passage + multiple questions | Read questions first, then scan the case |
| **Hot area** | Click on a UI region | Know the GitHub/VS Code UI |
| **Build list** | Select + order | Eliminate wrong options first |

### 4.3. Time management (100 minutes, ~40–60 questions)

- Phase 1 (60–70 min): Answer every question, mark those you're unsure of
- Phase 2 (15–20 min): Review marked questions
- Phase 3 (10 min): Final check
- Do not get stuck > 2 minutes per question

---

## 5. Strategy and exam tips

### 5.1. Keyword decoding

| Keyword | Meaning |
|---|---|
| **MOST** | Several options may be correct; choose the BEST |
| **LEAST** | The one that is LEAST (be careful with reversed logic) |
| **FIRST** | The first step (before any other setup) |
| **PRIMARY** | The main purpose (not a side benefit) |
| **CANNOT / NEVER** | Eliminate "may" or "sometimes" answers |
| **MUST** | A strict requirement, not optional |
| **SHOULD** | A best practice; exceptions may exist |

### 5.2. Patterns indicating an INCORRECT answer

An answer is likely INCORRECT if it contains:
- "Always", "Never" → too absolute
- "Disable all security" → violates best practice
- "Full admin permission" → violates least privilege
- "Skip review" → violates the contributor model
- "Force push to main" → violates branch protection
- "Trust external input" → prompt injection vulnerability

### 5.3. Patterns indicating a CORRECT answer

- "Validate before action"
- "Least privilege"
- "Define before implement"
- "Defense in depth"
- "Right-size approval based on risk"
- "Audit trail / traceability"
- "Inspectable artifact"

### 5.4. When unsure

1. **Eliminate:** Remove at least two clearly wrong options → leaving two
2. **Absolute language:** Eliminate "always/never" first
3. **GitHub best practice:** Choose the option closest to the official docs
4. **Common sense:** The more auditable/safer option is usually correct
5. **Mark & move on:** Mark and return later

---

## 6. Day-of-exam checklist

### 24 hours before

- [ ] Re-read the 30 guiding rules in Section 2
- [ ] Redo the 20 practice questions and understand each answer
- [ ] Run through the exam sandbox once more
- [ ] Test equipment: webcam, mic, internet
- [ ] Prepare ID (passport/national ID) — must match the registered name
- [ ] Ensure a quiet room with a clean desk (no prohibited items)
- [ ] Sleep early

### Morning of the exam

- [ ] Light breakfast
- [ ] Use the restroom before the exam (online proctored sessions do not allow breaks)
- [ ] Disable notifications, close other apps
- [ ] Log in to the exam portal 15 minutes early
- [ ] Verify ID
- [ ] Take a deep breath

### During the exam

- [ ] **Read each question carefully**, do not skim
- [ ] **Watch for keywords** (MOST, LEAST, FIRST)
- [ ] **Do not get stuck** > 2 minutes per question — mark & next
- [ ] **Review marked questions** in Phase 2
- [ ] **Do not change answers** in Phase 3 unless 100% certain

### After the exam

- [ ] Beta exam: results in approximately 8 weeks after beta closes
- [ ] Save the confirmation email
- [ ] If passing: add the badge to LinkedIn, update your Microsoft Learn profile
- [ ] If not passing: review weak areas and retake after 24 hours

---

## 7. Final resource summary

### Required

1. [Official GH-600 Study Guide](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/gh-600)
2. [Module: Foundations of Agentic AI in GitHub](https://learn.microsoft.com/en-us/training/modules/foundations-agentic-ai/)
3. [Module: Designing Agent Architecture and SDLC Integration](https://learn.microsoft.com/en-us/training/modules/design-agent-architecture-integration/)
4. [Module: Tooling, MCP, and Agent Execution Environments](https://learn.microsoft.com/en-us/training/modules/agent-tooling-mcp-execution-environments/)

### GitHub Docs

5. [Custom agents configuration](https://docs.github.com/en/copilot/reference/custom-agents-configuration)
6. [About custom agents](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-custom-agents)
7. [Cloud agent risks and mitigations](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/risks-and-mitigations)
8. [Build guardrails](https://docs.github.com/en/copilot/tutorials/cloud-agent/build-guardrails)
9. [Customize the agent firewall](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/customize-the-agent-firewall)
10. [MCP allowlist enforcement](https://docs.github.com/en/copilot/reference/mcp-allowlist-enforcement)
11. [Configure MCP server access](https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-mcp-usage/configure-mcp-server-access)

### Sandbox & practice

12. [Exam sandbox](https://aka.ms/examdemo)
13. [GitHub Learn certification hub](https://learn.github.com/certification/AGENTIC)
14. [Community-built GH cert prep repo](https://github.com/timothywarner-org/copilot-cert-prep) (reference from GH-300)

---

## 8. Final words

The GH-600 certification does not only test knowledge — it tests **thinking patterns**:
- Do you **right-size** decisions according to risk?
- Do you apply **defense in depth** rather than relying on a single layer?
- Do you know when to **trust** an agent and when to **gate** for a human?
- Do you have an audit mindset, or are you only "making it work"?

When you encounter a difficult question, ask yourself:
> "If this were real production, which option is auditable, safe, and scalable?"

The answer is usually the **correct one**.

Good luck with the exam! 🚀


---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** Exam discount code for GH-600 beta?
**A:** GH600Flanders — 80% off, valid until 31/05/2026.


---

## Navigation

| | |
|---|---|
| ← Prev | [[Week-07-Guardrails-Security-RAI|← Week 07 Guardrails Security RAI]] |
| → Next | *(end)* |
| 🔬 Related labs | — |
| 🏠 Index | [[_INDEX]] |
