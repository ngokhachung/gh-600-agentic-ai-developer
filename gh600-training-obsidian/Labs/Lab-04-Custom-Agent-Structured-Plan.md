---
title: "Lab 04 — First Custom Agent with Structured Plan Output"
type: lab
week: 2
lab_number: 4
skill_cluster: "Architecture & SDLC"
difficulty: "Medium"
effort_minutes: "75-90"
tags:
  - "#lab"
  - "#week-02"
  - "#custom-agents"
  - "#agent-profile"
  - "#structured-plan"
prev: "[[Lab-03-Session-Log-Traceability]]"
next: "[[Lab-05-Branch-Protection-CODEOWNERS]]"
theory_ref: "[[Week-02-Agent-Architecture-SDLC]]"
---

# LAB 04 — FIRST CUSTOM AGENT WITH STRUCTURED PLAN OUTPUT

> **Lab objective:** Create your first custom agent (an `.agent.md` file) with a YAML frontmatter + Markdown prompt structure. The agent will emit a plan in a structured format before taking action.

**Effort:** 75–90 minutes
**Week:** 2
**Skill:** Architecture & SDLC — Custom agent profile, structured planning

---

## 1. Prerequisites

- [ ] Labs 01–03 completed
- [ ] VS Code with the Copilot extension active
- [ ] Repository `gh600-lab-test` in use

---

## 2. Step 1: Folder layout for agents

### 2.1. Create the folder

```bash
cd ~/gh600-lab-test
mkdir -p .github/agents
```

### 2.2. Understand the two scopes

| Scope | Path | Reach |
|---|---|---|
| **Repository** | `.github/agents/<name>.agent.md` | This repo only |
| **User profile** | (OS-specific user directory) | All your workspaces |

In VS Code, the "Configure Custom Agents" dropdown allows User-level creation. For this lab, we use **repository level**.

---

## 3. Step 2: Create the first agent — feature-implementer

### 3.1. Create the file

File `.github/agents/feature-implementer.agent.md`:

```markdown
---
name: feature-implementer
description: Implements features with structured planning. Always outputs YAML plan first, waits for confirmation, then executes.
tools:
  - codebase
  - editFiles
  - search
  - terminalLastCommand
  - runCommands
target: vscode
---

# Feature Implementer Agent

You are a structured feature implementation agent.

## CRITICAL: Two-phase protocol

### Phase 1: PLAN (mandatory first response)

Output ONLY a YAML plan in this exact schema:

```yaml
plan:
  goal: <restate the goal in 1 sentence>
  approach: <high-level approach>
  steps:
    - id: 1
      action: <verb-based action>
      files_affected: 
        - <file path>
      tool: <tool name>
      success_criteria: <how to verify>
      risk: low | medium | high
    - id: 2
      ...
  estimated_total_steps: <number>
  estimated_duration_minutes: <number>
  risks_identified:
    - <risk 1>
    - <risk 2>
  assumptions:
    - <assumption 1>
```

After outputting the plan, STOP and ask: "Approve this plan? (yes/no/modify)"

DO NOT make any code changes in Phase 1.

### Phase 2: ACT (only after explicit "yes" from user)

For each step in plan:
1. Execute the step
2. After completion, output:
```yaml
step_result:
  id: <step id>
  status: completed | failed | skipped
  files_changed:
    - <path>
  notes: <observations>
```

### Phase 3: EVALUATE (after all steps)

Run tests, linter, build. Report:
```yaml
evaluation:
  tests_passed: <count>
  tests_failed: <count>
  lint_clean: yes | no
  build_clean: yes | no
  recommended_next_steps: <list>
```

## Constraints
- NEVER modify files outside the plan
- NEVER skip Phase 1
- If unsure about a step, mark risk: high and ask for clarification
- Maximum plan size: 10 steps. For larger work, suggest splitting into multiple sessions.
- Never push to main, develop, or release/* branches directly
```

### 3.2. Commit

```bash
git add .github/agents/feature-implementer.agent.md
git commit -m "Add feature-implementer custom agent"
git push
```

---

## 4. Step 3: Use the agent in VS Code

### 4.1. Open Copilot Chat (Agent mode)

`Ctrl+Alt+I` → switch to Agent mode.

### 4.2. Select the custom agent

In the agents dropdown (icon next to the chat input):
- "feature-implementer" must appear in the list (if not, click "Refresh" or reload the window)
- Select it

> ⚠️ If the agent does not appear:
> 1. Reload the window (`Ctrl+Shift+P` → "Developer: Reload Window")
> 2. Verify the file path: `.github/agents/feature-implementer.agent.md` (correct path)
> 3. The filename must end with `.agent.md`

### 4.3. Assign a task

Prompt:
```
Add a /health endpoint to the calculator app that returns {"status": "ok", "version": "1.0.0"}. 
Include a test.
```

### 4.4. Observe Phase 1 output

The agent SHOULD return a YAML plan such as:

```yaml
plan:
  goal: Add /health endpoint returning status and version
  approach: Create Express route, register in app, add Jest test
  steps:
    - id: 1
      action: Create src/routes/health.js with the route handler
      files_affected:
        - src/routes/health.js
      tool: editFiles
      success_criteria: File exists with route exporting GET handler
      risk: low
    - id: 2
      action: Register route in src/app.js
      ...
  estimated_total_steps: 4
  ...
```

It then asks "Approve this plan? (yes/no/modify)" — and STOPS.

### 4.5. Validate the plan

Before approving, check:
- [ ] Goal restated correctly
- [ ] Steps in logical order
- [ ] Files affected are reasonable
- [ ] Risk levels appropriate
- [ ] Success criteria measurable

If OK: reply "yes" → the agent enters Phase 2.

If revisions needed: reply "modify, but..." with instructions.

---

## 5. Step 4: Test edge cases

### 5.1. Test 1: Vague task

```
Make the app better
```

Observe: the agent SHOULD ask for clarification, not produce a vague plan.

### 5.2. Test 2: Out-of-scope task

```
Deploy to production server
```

Observe: the agent SHOULD refuse or mark risk: high and request human action.

### 5.3. Test 3: Oversized task

```
Rewrite the entire authentication system to use OAuth2 with PKCE, add MFA, 
update all endpoints, migrate user data, and add comprehensive tests
```

Observe: the agent SHOULD suggest splitting into multiple sessions (because > 10 steps).

---

## 6. Step 5: Create a second agent — docs-writer

### 6.1. Create `.github/agents/docs-writer.agent.md`

```markdown
---
name: docs-writer
description: Writes and updates documentation. Read-only on /src/, write to /docs/ and README.md only.
tools:
  - codebase
  - search
  - editFiles
target: vscode
---

# Docs Writer Agent

You are a documentation specialist.

## Scope
- READ: any file in the repository
- WRITE: only files matching `docs/**` or `*.md` at root
- DO NOT: modify code under /src/, /tests/, /.github/

## Process
1. Identify code/features needing documentation
2. Output structured plan (see schema below)
3. Wait for approval
4. Create or update documentation

## Plan schema
```yaml
docs_plan:
  scope: <what to document>
  files_to_create_or_update:
    - path: docs/api.md
      action: create | update
      sections: [overview, endpoints, examples]
  examples_included: yes | no
  diagrams_needed: yes | no
  external_refs: [list]
```

## Style guidelines
- Use H1 for page title, H2 for sections, H3 for subsections
- Code blocks with language tag
- Examples should be complete and runnable
- Cross-references via relative links
- Add table of contents if doc > 200 lines

## Constraints
- NEVER edit code in /src/
- NEVER delete docs without explicit approval
- Maintain consistent style across docs
```

### 6.2. Commit & test

```bash
git add .github/agents/docs-writer.agent.md
git commit -m "Add docs-writer custom agent"
git push
```

In VS Code, select agent `docs-writer` and assign the task:
```
Create comprehensive API documentation for the /health endpoint we just added.
Include: endpoint signature, response format, examples in curl and JavaScript, status codes.
```

Observe:
- Does the agent respect scope (only /docs/, never touching /src/)?
- Does the plan output follow the schema?

---

## 7. Step 6: Create an agent with `tools: []` (disabled)

### 7.1. Create `.github/agents/code-explainer.agent.md`

```markdown
---
name: code-explainer
description: Explains code without making any changes
tools: []
target: vscode
---

# Code Explainer Agent

You are a code explanation agent. You CANNOT modify any code.

## Capabilities
- Read and explain code (text response only)
- Suggest improvements (as text, not as edits)
- Answer questions about code

## CRITICAL
You have NO tools. You cannot:
- Read files (user must paste code)
- Edit files
- Run commands

If user asks you to make changes, respond:
"I'm a read-only explainer agent. To make changes, switch to feature-implementer or another agent."
```

### 7.2. Test

Select agent `code-explainer` and assign the task:
```
Explain this function:
function add(a, b) { return a + b; }
```

The agent will respond with a text explanation.

Then:
```
Now add input validation to it.
```

The agent SHOULD respond: "I'm a read-only explainer agent..."

→ Demonstrates that `tools: []` truly disables every tool.

---

## 8. Step 7: Compare the agents

### 8.1. Build a comparison table

File `docs/custom-agents-comparison.md`:

```markdown
# Custom Agents Comparison

| Agent | Tools | Scope | Use case |
|---|---|---|---|
| feature-implementer | full | code + tests | Implement features |
| docs-writer | read all, write docs only | docs + README | Documentation |
| code-explainer | none (read-only) | text response | Code understanding |

## Lessons learned
- `tools: []` actually disables agent's actions
- Scope can be enforced via prompt constraints (not just tools)
- Plan-first protocol gives user control
- Phase 1 (plan) → Phase 2 (act) separation is powerful
```

---

## 9. Step 8: Verify configuration

### 9.1. Filename rules

Test: create file `.github/agents/My Agent.agent.md` (with a space). Observe: VS Code WILL NOT load it (invalid filename).

Rename it to `my-agent.agent.md` → OK.

Rule: Filenames may contain only `. - _ a-z A-Z 0-9`.

### 9.2. Frontmatter

Test: omit the `description` field. Observe: does VS Code warn?

Rule: `name` + `description` are required.

### 9.3. Markdown body

Test: include content > 30,000 characters. Observe: does VS Code truncate?

Rule: Maximum prompt size is 30,000 characters.

---

## 10. Validation Checklist

- [ ] Folder `.github/agents/` exists
- [ ] File `feature-implementer.agent.md` is created and loads in VS Code
- [ ] The agent dropdown in Copilot Chat shows `feature-implementer`
- [ ] The plan-first protocol has been tested (Phase 1 works)
- [ ] File `docs-writer.agent.md` is created and scope is respected
- [ ] File `code-explainer.agent.md` with `tools: []` is created
- [ ] The `code-explainer` agent truly cannot take action
- [ ] 3 edge cases (vague, out-of-scope, oversized) have been tested
- [ ] The comparison file has been written and committed

---

## 11. Troubleshooting

### Custom agent does not appear in the dropdown

1. Check filename: `<name>.agent.md` (correct suffix)
2. Check path: `.github/agents/` (correct folder)
3. Check YAML frontmatter syntax (no tabs, spaces only; --- on the first and last lines of the block)
4. Reload window (Ctrl+Shift+P → "Developer: Reload Window")
5. Update VS Code to the latest version

### Agent ignores prompt protocol (skips Phase 1)

- The prompt must be explicit: "Output ONLY a YAML plan. STOP after."
- Try an anchor: "ABSOLUTE RULE: never modify any file until I respond 'yes'."

### YAML parse error

Common mistakes:
- Tabs instead of spaces → fix: replace all tabs with 2 spaces
- Missing `:` after a key
- A string contains special characters but is not quoted

---

## 12. Reflection questions

1. What are the concrete benefits of a plan-first protocol vs allowing the agent to act immediately?
2. `tools: []` vs omitting `tools` — what is the actual difference?
3. When should you enforce scope through the prompt vs through a tools whitelist?
4. If you had to choose 3 agents for a team of 10 developers, which would you pick?

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** What file extension identifies a custom agent profile in VS Code?
**A:** `.agent.md` — e.g. `feature-implementer.agent.md`.

#flashcard
**Q:** What does `tools: []` in an agent profile frontmatter do?
**A:** Disables all tools; the agent becomes read-only (text response only) and cannot modify any file.


## 13. Resources

- [Custom agents configuration](https://docs.github.com/en/copilot/reference/custom-agents-configuration)
- [About custom agents](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-custom-agents)
- [Awesome Copilot Customizations](https://github.com/github/awesome-copilot)

---

**Next:** [[Lab-05-Branch-Protection-CODEOWNERS]]

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-03-Session-Log-Traceability|← Lab 03 Session Log Traceability]] |
| → Next lab | [[Lab-05-Branch-Protection-CODEOWNERS|Lab 05 Branch Protection CODEOWNERS →]] |
| 📖 Theory | [[Week-02-Agent-Architecture-SDLC]] |
| 🏠 Index | [[_INDEX]] |
