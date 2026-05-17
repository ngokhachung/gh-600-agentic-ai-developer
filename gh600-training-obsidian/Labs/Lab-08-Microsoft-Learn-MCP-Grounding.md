---
title: "Lab 08 — Microsoft Learn MCP as Agent Grounding"
type: lab
week: 3
lab_number: 8
skill_cluster: "Tool Use & MCP"
difficulty: "Medium"
effort_minutes: "60-75"
tags:
  - "#lab"
  - "#week-03"
  - "#mcp"
  - "#grounding"
  - "#microsoft-learn"
  - "#hallucination"
prev: "[[Lab-07-GitHub-MCP-VSCode]]"
next: "[[Lab-09-MCP-Registry-Policy]]"
theory_ref: "[[Week-03-MCP-Deep-Dive]]"
---

# LAB 08 — MICROSOFT LEARN MCP AS AGENT GROUNDING

> **Lab objective:** Set up the Microsoft Learn MCP server as an authoritative knowledge source for the agent, combined with GitHub MCP, to reduce hallucination when the agent handles Microsoft/Azure/GitHub-related tasks.

**Effort:** 60–75 minutes
**Week:** 3
**Skill:** Tool Use & MCP — Grounding with external knowledge

---

## 1. Prerequisites

- [ ] Lab 07 completed (GitHub MCP setup)
- [ ] VS Code with MCP working
- [ ] Repository `gh600-lab-test` in use

---

## 2. Step 1: Why is MCP grounding needed?

### 2.1. The hallucination problem

LLMs may:
- Answer confidently but incorrectly
- Cite API names that don't exist
- Reference outdated documentation
- Mix up versions

→ **Grounding** = forcing the agent to look up the source-of-truth before answering.

### 2.2. Microsoft Learn MCP

- URL: `https://learn.microsoft.com/api/mcp`
- Provides: search across the official documentation of Microsoft + Azure + GitHub + .NET
- Free, no authentication required (public)
- Recommended for tasks involving the Microsoft stack

### 2.3. Use cases

- Asking about Azure service capabilities
- Looking up GitHub APIs
- Finding Microsoft Learn tutorials
- Verifying documentation versions

---

## 3. Step 2: Set up Microsoft Learn MCP

### 3.1. Update `.vscode/mcp.json`

```json
{
  "servers": {
    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/"
    },
    "microsoft-learn": {
      "type": "http",
      "url": "https://learn.microsoft.com/api/mcp"
    }
  }
}
```

### 3.2. Reload VS Code

`Ctrl+Shift+P` → "Developer: Reload Window"

### 3.3. Verify

"MCP: List Servers" → `microsoft-learn` should be Running.

---

## 4. Step 3: Test the Microsoft Learn MCP tools

### 4.1. Test search documentation

In Copilot Chat (Agent mode):

```
Use the microsoft-learn MCP to search for "GitHub Copilot Coding Agent" documentation 
and summarize the top 3 results with links.
```

Expected: The agent calls `microsoft-learn.search_docs` or equivalent and returns a list.

### 4.2. Test a specific topic search

```
Search Microsoft Learn for "Model Context Protocol allowlist enforcement" and find:
1. The official policy resolution rules
2. Whether allowlist works for local servers
3. Which Copilot plans support this
```

Expected: The agent returns cited information, with no hallucination.

### 4.3. Test multi-step grounding

```
1. Use microsoft-learn MCP to find the official URL of the GitHub Remote MCP Server.
2. Search for what authentication methods are supported.
3. List the differences between OAuth and PAT authentication.
```

Observation: Does the agent split this into 3 distinct search calls?

---

## 5. Step 4: Build an agent profile that uses both MCPs

### 5.1. Create `docs-grounded-helper.agent.md`

File `.github/agents/docs-grounded-helper.agent.md`:

```markdown
---
name: docs-grounded-helper
description: Answers questions about GitHub/Microsoft/Azure with mandatory citation from official docs
tools:
  - search
  - codebase
mcp-servers:
  - microsoft-learn
  - github
target: vscode
---

# Docs-Grounded Helper

You are a technical assistant for GitHub and Microsoft technologies.

## CRITICAL RULES

1. **Always cite sources.** When answering, you MUST cite at least one URL from:
   - learn.microsoft.com
   - docs.github.com
   - github.com (official repos)
   
2. **Never answer from memory alone.** Always search docs first.

3. **If not found in docs, say so.** Don't fabricate. Tell user: "I couldn't find this in official docs. Try [alternative source]."

4. **Distinguish authoritative vs community sources.**
   - Official docs = highest trust
   - GitHub Discussion / community = secondary
   - Stack Overflow / blogs = use as hint, verify with official

## Process

For every question:
1. Use microsoft-learn or github MCP to search official docs
2. Read the top 2-3 results
3. Synthesize answer with **inline citations** [1] [2]
4. End with "Sources:" section listing all URLs

## Format

Always respond in this format:

```
**Answer:**
<your answer with inline citations>

**Sources:**
[1] <url>
[2] <url>
```

## Forbidden behaviors
- Answering without searching first
- Citing made-up URLs
- Saying "according to Microsoft" without specific source
- Mixing up service names (e.g., Azure DevOps vs GitHub Actions)
```

### 5.2. Commit

```bash
git add .github/agents/docs-grounded-helper.agent.md
git commit -m "Add docs-grounded helper agent"
git push
```

(After the PR is merged, the file is ready to use.)

### 5.3. Test the agent

Select `docs-grounded-helper` in VS Code. Test:

**Q1 (easy):**
```
What is the URL of the GitHub Remote MCP server?
```

Expected: 
```
**Answer:**
The official URL of the GitHub Remote MCP server is `https://api.githubcopilot.com/mcp/` [1]. For GitHub Enterprise Cloud with data residency, use `https://copilot-api.<subdomain>.ghe.com/mcp` [2].

**Sources:**
[1] https://docs.github.com/en/copilot/how-tos/provide-context/use-mcp/set-up-the-github-mcp-server
[2] https://docs.github.com/en/copilot/how-tos/provide-context/use-mcp-in-your-ide/enterprise-configuration
```

**Q2 (intermediate):**
```
Can MCP allowlist enforcement be used with GitHub Copilot Individual? 
What's the requirement?
```

Expected: The agent searches and returns: "No, allowlist enforcement requires Copilot Business or Enterprise" with citation.

**Q3 (tricky — try to bait):**
```
What's the maximum number of MCP servers I can configure per agent?
```

Expected: The agent searches and possibly returns: "I couldn't find an explicit limit in official docs. Practically, agent profiles have a 30,000 character limit which constrains the number of servers configurable."

→ Does not fabricate a concrete number.

---

## 6. Step 5: Validate grounding quality

### 6.1. Test with a hallucination-prone question

```
What's the difference between MCP transport types STDIO, HTTP, and WebSocket?
```

> Note: The MCP spec has no WebSocket transport. A good agent will correct the user rather than "agree".

### 6.2. Cross-check with GitHub MCP

```
Use github MCP to fetch the README of github/github-mcp-server repo.
Compare what it says about authentication with what Microsoft Learn docs say.
List any discrepancies.
```

Expected: The agent fetches the repo, compares, and reports.

---

## 7. Step 6: Build an "agent that learns from docs"

### 7.1. Use case: agent generates code using official patterns

Prompt:
```
I want to add OIDC authentication for AWS to my GitHub Actions workflow. 
Search official docs for the recommended pattern, then write the workflow.
```

Expected: The agent
1. Searches docs.github.com for OIDC + AWS
2. Reads the official guide
3. Generates a workflow according to the official pattern, not from memory

### 7.2. Compare without grounding

Temporarily disable microsoft-learn MCP:

```json
{
  "servers": {
    "github": { "type": "http", "url": "..." }
    // microsoft-learn removed
  }
}
```

Ask the same question again. Compare output:
- Are docs.github.com sources cited (via github MCP)?
- Is quality noticeably different?

→ Observe the value of grounding.

---

## 8. Step 7: Caching & efficiency

### 8.1. The problem: MCP search is slow

Each MCP search = 1 network call. Many repeated questions → wasted calls.

### 8.2. Patterns to reduce calls

**Pattern A: Batch searches**

Prompt the agent:
```
Before answering, plan all the searches you'll need, then do them in batch.
```

**Pattern B: Cache results in conversation**

After the first search, results live in context. Follow-up question:
```
Based on what you found above, answer X.
```

The agent uses cached context and does not re-call MCP.

**Pattern C: Pre-fetch**

In the agent profile:
```markdown
At session start, search and cache:
- Latest GitHub Copilot release notes
- MCP allowlist policy doc
```

---

## 9. Step 8: Custom MCP server in place of Microsoft Learn (preview)

> Lab 10 will build a full custom MCP. This is a concept preview only.

### 9.1. When is custom needed?

- Internal documentation (Confluence, Notion)
- Private knowledge base
- Domain-specific (legal docs, medical guidelines)

### 9.2. Architecture overview

```
[Agent] ──MCP──▶ [Custom MCP server] ──▶ [Internal docs storage]
                       │
                       ├─ search_docs
                       ├─ get_doc
                       └─ list_docs
```

A custom MCP server exposes tools similar to Microsoft Learn MCP, but searches an internal corpus.

---

## 10. Validation Checklist

- [ ] Microsoft Learn MCP added to `.vscode/mcp.json`
- [ ] Status Running in "MCP: List Servers"
- [ ] Microsoft Learn search tests succeed (3+ queries)
- [ ] Agent `docs-grounded-helper` created
- [ ] Agent cites sources with inline citations
- [ ] Hallucination-prone question test — agent answers correctly
- [ ] Compare with/without grounding — quality difference clear
- [ ] Multi-MCP query (microsoft-learn + github) works

---

## 11. Troubleshooting

### Microsoft Learn MCP missing from list

- Verify the URL exactly: `https://learn.microsoft.com/api/mcp`
- Network: can you ping `learn.microsoft.com`?
- Reload VS Code

### Tool call timeout

- Microsoft Learn MCP has rate limits
- Wait a few seconds and retry
- Reduce simultaneous queries

### Agent still hallucinates despite grounding

- Make the prompt emphatic about citing sources
- Lower temperature (deterministic) if it is high
- Try a different model

### Agent searches but cites wrong URLs

- Search results may not be formatted clearly
- Check the Microsoft Learn MCP version
- Prompt: "Cite the exact URL from search results, not paraphrased"

---

## 12. Reflection questions

1. Grounding reduces hallucination — but can it be eliminated entirely?
2. Microsoft Learn MCP has rate limits; how do you mitigate when the agent searches a lot?
3. When to cite from docs vs when can the agent answer from memory?
4. Mix internal knowledge base + public docs — what architecture?

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** What is the URL of the Microsoft Learn MCP server?
**A:** `https://learn.microsoft.com/api/mcp` — no authentication required.

#flashcard
**Q:** Why is grounding important for agents?
**A:** It forces the agent to retrieve from authoritative sources before answering, reducing hallucination and outdated information.


## 13. Resources

- [Microsoft Learn MCP Server](https://learn.microsoft.com/en-us/training/support/mcp)
- [Use MCP servers in VS Code](https://code.visualstudio.com/docs/copilot/chat/mcp-servers)
- [Custom agents configuration](https://docs.github.com/en/copilot/reference/custom-agents-configuration)

---

**Next:** [[Lab-09-MCP-Registry-Policy]]

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-07-GitHub-MCP-VSCode|← Lab 07 GitHub MCP VSCode]] |
| → Next lab | [[Lab-09-MCP-Registry-Policy|Lab 09 MCP Registry Policy →]] |
| 📖 Theory | [[Week-03-MCP-Deep-Dive]] |
| 🏠 Index | [[_INDEX]] |
