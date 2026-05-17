---
title: "Week 03 — MCP Deep Dive"
type: theory
week: 3
skill_cluster: "Tool Use & MCP"
exam_weight: "High"
tags:
  - "#week-03"
  - "#mcp"
  - "#tool-use"
  - "#registry"
  - "#allowlist"
  - "#theory"
prev: "[[Week-02-Agent-Architecture-SDLC]]"
next: "[[Week-04-Tool-Permissions-CI]]"
related_labs:
  - "[[Lab-07-GitHub-MCP-VSCode]]"
  - "[[Lab-08-Microsoft-Learn-MCP-Grounding]]"
  - "[[Lab-09-MCP-Registry-Policy]]"
  - "[[Lab-10-Build-MCP-Server-TypeScript]]"
---

# WEEK 3 — MODEL CONTEXT PROTOCOL (MCP) DEEP DIVE

> **Week 3 objective:** Begin the highest-weighted cluster of the exam (Tool Use & Environment Interaction — 20–25%). This week focuses on **MCP** — how to extend agents with external tools.

**Effort:** 12 hours (6 hours theory + 6 hours labs)
**Exam skill cluster:** **Skill 2 (Part 1) — Implement tool use and environment interaction (20–25%)**
**Primary Microsoft Learn module:** [Tooling, MCP, and Agent Execution Environments](https://learn.microsoft.com/en-us/training/modules/agent-tooling-mcp-execution-environments/)

---

## 1. What is the Model Context Protocol (MCP)?

### 1.1. Definition

The **Model Context Protocol (MCP)** is an **open standard** for connecting AI agents to external tools, data sources, and services. MCP allows an agent to invoke a tool on any compatible MCP server without writing custom integration code for each one.

Conceptually:
- **Without MCP:** Every integration (GitHub, Jira, Sentry, DB) requires custom code.
- **With MCP:** Each service exposes an MCP server, and the agent connects through a shared standard.

### 1.2. MCP architecture

```
┌──────────────────┐         ┌──────────────────┐
│                  │   MCP   │                  │
│   AI Agent       │ ──────▶ │   MCP Server     │
│   (Client)       │  ◀───── │   (provides      │
│                  │         │    tools)        │
└──────────────────┘         └──────────────────┘
                                     │
                                     ▼
                              ┌──────────────┐
                              │  External    │
                              │  Service     │
                              │ (GitHub API, │
                              │  DB, Slack)  │
                              └──────────────┘
```

### 1.3. What does an MCP server expose?

MCP servers provide three categories of "capabilities":

| Category | Purpose | Examples |
|---|---|---|
| **Tools** | Functions the agent can call | `create_issue`, `query_db`, `search_logs` |
| **Resources** | Data the agent can read | File content, DB schema, documents |
| **Prompts** | Reusable prompt templates | `code-review-template`, `bug-triage-template` |

---

## 2. Types of MCP servers

### 2.1. By transport

| Transport | Description | When to use |
|---|---|---|
| **STDIO / Local** | Runs locally, communicates via stdin/stdout | Tools that need access to local files or system |
| **HTTP (Streamable)** | Remote server over HTTP | Cloud services, multi-tenant |
| **SSE (Server-Sent Events)** | Remote, deprecated but still supported | Legacy systems |

> ⚠️ On the exam: **STDIO** is the standard protocol name; **Local** is the alias used by Copilot Cloud Agent. They refer to the same thing.

### 2.2. Built-in MCP servers for GitHub Copilot

GitHub Copilot Coding Agent ships with several **out-of-the-box** MCP servers that work without additional setup:

| Server | Purpose | Namespace |
|---|---|---|
| **GitHub MCP** | Interact with GitHub: repos, issues, PRs, code search | `github` |
| **Playwright MCP** | Browser automation | `playwright` |

Out-of-the-box MCP servers are referenced using **namespacing**, for example: `github.create_issue`.

### 2.3. GitHub Remote MCP Server

GitHub hosts an official MCP server:

- **Standard URL (GitHub.com):** `https://api.githubcopilot.com/mcp/`
- **GitHub Enterprise Cloud (data residency):** `https://copilot-api.YOURSUBDOMAIN.ghe.com/mcp`
- **GitHub Enterprise Server:** ❌ Does NOT support remote MCP — only local MCP

**Authentication:**
- OAuth (recommended) — one-click flow in VS Code/Visual Studio
- Personal Access Token (PAT) — fallback, less secure

---

## 3. Configuring an MCP server

### 3.1. In VS Code (`.vscode/mcp.json`)

```json
{
  "servers": {
    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/"
    },
    "playwright": {
      "type": "stdio",
      "command": "npx",
      "args": ["@playwright/mcp@latest"]
    },
    "microsoft-learn": {
      "type": "http",
      "url": "https://learn.microsoft.com/api/mcp"
    },
    "my-internal-db": {
      "type": "stdio",
      "command": "node",
      "args": ["./mcp-servers/db-mcp.js"],
      "env": {
        "DB_HOST": "${env:DB_HOST}",
        "DB_TOKEN": "${env:DB_TOKEN}"
      }
    }
  }
}
```

### 3.2. In an agent profile (`.agent.md`)

In the YAML frontmatter:

```yaml
---
name: security-scanner
description: Scans code for vulnerabilities
tools:
  - github.search_code
  - github.create_issue
  - microsoft-learn.search_docs
mcp-servers:
  github:
    type: http
    url: https://api.githubcopilot.com/mcp/
  microsoft-learn:
    type: http
    url: https://learn.microsoft.com/api/mcp
---
```

### 3.3. In GitHub Copilot CLI (`~/.copilot/mcp-config.json`)

```json
{
  "mcpServers": {
    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/",
      "tools": ["*"]
    },
    "playwright": {
      "type": "local",
      "command": "npx",
      "args": ["@playwright/mcp@latest"],
      "tools": ["browser_navigate", "browser_click"]
    }
  }
}
```

**Important fields:**
- `type`: `http`, `stdio`/`local`, `sse`
- `command` + `args`: for STDIO/local
- `url`: for HTTP/SSE
- `env`: environment variables (can reference secrets)
- `tools`: whitelist of tools from the server (`["*"]` = all)

### 3.4. Secrets for MCP

When an MCP server requires an API key or token:

**In VS Code:**
```json
"env": {
  "API_KEY": "${env:MY_API_KEY}"
}
```
→ Set the env var `MY_API_KEY` on your machine.

**In GitHub Copilot Cloud Agent:**
Set the secret under **Agents secrets** (at the org or repo level):
- Repo: Settings → Environments → `copilot` → Environment secrets
- Org: Settings → Copilot → Cloud agent → Secrets

Reference in config: `${{ secrets.MY_API_KEY }}`

---

## 4. MCP Registry

### 4.1. Concept

The **MCP Registry** is a directory or catalog of MCP servers approved by an organization.

Purposes:
- **Discovery:** Developers see a list of recommended MCP servers in the IDE
- **Allowlist:** Combined with the `Registry only` policy, it blocks MCP servers not in the registry

### 4.2. Hosting options for an MCP Registry

| Option | Description |
|---|---|
| **Azure API Center** | Microsoft's managed service. Enter the base URL (do NOT include `/v0.1/servers`). |
| **Static JSON** | Host a JSON file that follows the MCP registry schema |
| **Custom service** | Build a custom registry service |

### 4.3. Configuration in GitHub

**Enterprise level (recommended):**
- Settings → AI Controls → MCP
- Enter the **MCP Registry URL**
- Choose policy: `Allow all` or `Registry only`

**Organization level:**
- Settings → Copilot → Policies
- Same options as Enterprise

> ⚠️ **Policy resolution rules:**
> - Enterprise policy overrides Organization policy
> - `Registry only` always wins over `Allow all` (because it is more restrictive)
> - Allowlist enforcement is only available for **Copilot Business/Enterprise**

### 4.4. Two policy modes

| Policy | Behavior |
|---|---|
| **Allow all** (default) | All MCP servers are usable. The registry is only a recommendation. |
| **Registry only** | Only servers in the registry run. Others are blocked with a policy message. |

> ⚠️ Note: Registry-only applies to both **remote and local** MCP servers. Local servers must have an ID that exactly matches the registry.

---

## 5. MCP Allowlist Enforcement

### 5.1. Mechanism

When the policy is `Registry only`:
- The agent attempts to connect to an MCP server
- The system checks whether the server ID is in the registry
- If not → block, display the policy message
- If yes → allow

### 5.2. Current limitations (memorize for the exam)

- Local server enforcement currently validates only the **server ID** (not yet command/args/env)
- The roadmap includes stricter matching of command path, arguments, and env
- Allowlist controls are **only available for Copilot Business/Enterprise**, not for Individual/Free

### 5.3. Multi-seat conflict resolution

When a user has Copilot seats from multiple organizations or enterprises:
- The system automatically resolves and applies a single policy
- Enterprise policy wins over organization policy
- Restrictive policy wins over permissive

---

## 6. Built-in GitHub MCP Tools

The GitHub MCP server provides many tools — you should know the main groups:

| Group | Representative tools | Purpose |
|---|---|---|
| **Repository** | `get_file_contents`, `search_code`, `list_branches` | Read repository contents |
| **Issues** | `create_issue`, `update_issue`, `add_issue_comment` | Manage issues |
| **Pull Requests** | `create_pull_request`, `get_pull_request`, `create_review` | Manage PRs |
| **Actions** | `list_workflow_runs`, `get_workflow_run_logs` | Read CI/CD |
| **Code scanning** | `list_code_scanning_alerts` | Security findings |
| **Users** | `get_authenticated_user` | Identity |

**Default scope** of GitHub MCP: **read-only** on the current repository. A broader token is needed for wider write access.

---

## 7. Disabling and restricting tools

### 7.1. Disable all tools

```yaml
tools: []
```
→ The agent has no tools (rare, used for agents that only "advise" without acting).

### 7.2. Whitelist specific tools

```yaml
tools:
  - github.get_file_contents
  - github.search_code
  - github.create_issue
  # No write-to-file → the agent cannot modify code
```

### 7.3. Tool aliases

Some tools have aliases (case insensitive). For example:
- `github.create_issue` ↔ `github_create_issue`
- Tools from VS Code extensions: `<extension-name>/<tool>`, e.g., `azure.some-extension/some-tool`

### 7.4. Unrecognized tools

Unrecognized tools are **silently ignored** — this allows specifying product-specific tools without breaking the agent.

---

## 8. Best practices

### 8.1. Least privilege for MCP

- Only enable MCP servers the agent actually needs
- Within each server, whitelist specific tools — avoid `["*"]`
- Prefer read-only tokens over write tokens
- Store secrets in GitHub Agents secrets, not hardcoded

### 8.2. Authentication strategy

| Auth method | Pros | Cons | When to use |
|---|---|---|---|
| **OAuth** | Approval-based scope, easy to revoke | Requires MCP host support | Default for remote |
| **PAT** | Simple | PAT's scope, harder to revoke | When OAuth is unavailable |
| **Fine-grained PAT** | Narrow scope | Manual configuration | Production agents |

> ⚠️ Remote MCP requires OAuth — if OAuth is not supported, you cannot use remote and must fall back to local.

### 8.3. Hardening checklist

- [ ] MCP registry configured at org or enterprise
- [ ] Policy = `Registry only` for production
- [ ] Every MCP server has a registry entry (with canonical ID)
- [ ] Tokens and secrets stored in Agents secrets, not hardcoded
- [ ] Tools whitelisted, no `["*"]` in production
- [ ] Read-only tokens for agents that do not need write access
- [ ] Audit log enabled and reviewed periodically

---

## 9. Common exam traps

🚨 **Trap 1:** "Disable MCP to avoid security risks" → INCORRECT. Use allowlist + registry instead — do not disable entirely.

🚨 **Trap 2:** "Allow all tools (`tools: ["*"]`) for simplicity" → INCORRECT. Violates least privilege.

🚨 **Trap 3:** "Configure MCP allowlist at the Repo level" → INCORRECT in most questions. Allowlist enforcement lives at the **Org/Enterprise** level, not the repo.

🚨 **Trap 4:** "Use MCP allowlist with Copilot Individual" → INCORRECT. Only Business/Enterprise supports allowlist.

🚨 **Trap 5:** "Server ID in registry does not need to match exactly" → INCORRECT. For local servers, the ID must be an exact match.

🚨 **Trap 6:** "Disable the agent firewall because it does not cover MCP" → INCORRECT. The firewall and the MCP allowlist serve different purposes and do not replace each other.

---

## 10. Important official URLs to remember

| Resource | URL |
|---|---|
| GitHub Remote MCP (cloud) | `https://api.githubcopilot.com/mcp/` |
| GitHub Enterprise Cloud MCP | `https://copilot-api.<sub>.ghe.com/mcp` |
| Microsoft Learn MCP | `https://learn.microsoft.com/api/mcp` |
| MCP specification | `https://modelcontextprotocol.io` |

---

## 11. End-of-week 3 self-check

1. What is MCP? List the three categories of "capabilities" an MCP server exposes.
2. Distinguish STDIO, HTTP, and SSE transports. When should each be used?
3. Which built-in MCP servers ship with Copilot Coding Agent? How are they referenced?
4. What is the difference between `Allow all` and `Registry only` policies?
5. Why does Enterprise policy override Org policy?
6. How does `tools: []` differ from omitting `tools` entirely?
7. State three best practices for MCP security.
8. Why is GitHub Enterprise Server limited to local MCP and not remote?
9. For which plans is allowlist enforcement available?
10. What is required to host an MCP registry on Azure API Center? Should `/v0.1/servers` be added to the URL?

→ A score of 8/10 indicates readiness for Week 4.

---

## 12. Reading resources

1. **Microsoft Learn:** [Tooling, MCP, and Agent Execution Environments](https://learn.microsoft.com/en-us/training/modules/agent-tooling-mcp-execution-environments/)
2. **MCP Specification:** [modelcontextprotocol.io](https://modelcontextprotocol.io)
3. **GitHub Docs:** [Setting up the GitHub MCP Server](https://docs.github.com/en/copilot/how-tos/provide-context/use-mcp/set-up-the-github-mcp-server)
4. **GitHub Docs:** [Configuring the GitHub MCP Server for Enterprise](https://docs.github.com/en/copilot/how-tos/provide-context/use-mcp-in-your-ide/enterprise-configuration)
5. **GitHub Docs:** [Configure MCP server access](https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-mcp-usage/configure-mcp-server-access)
6. **GitHub Docs:** [MCP allowlist enforcement](https://docs.github.com/en/copilot/reference/mcp-allowlist-enforcement)
7. **GitHub Docs:** [Custom agents configuration](https://docs.github.com/en/copilot/reference/custom-agents-configuration)

---

**Week 3 labs:**
- Lab 07: Configure the GitHub MCP server in VS Code
- Lab 08: Add the Microsoft Learn MCP server as grounding for an agent
- Lab 09: Set up an MCP registry with Registry-only policy
- Lab 10: Build a simple MCP server in TypeScript


---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** What are the three MCP transport types?
**A:** stdio (local process), HTTP Streamable (remote, recommended), SSE (legacy remote).

#flashcard
**Q:** What is the hierarchy for MCP policy resolution?
**A:** Enterprise > Organization > Repository. Strictest wins.


---

## Navigation

| | |
|---|---|
| ← Prev | [[Week-02-Agent-Architecture-SDLC|← Week 02 Agent Architecture SDLC]] |
| → Next | [[Week-04-Tool-Permissions-CI|Week 04 Tool Permissions CI →]] |
| 🔬 Related labs | [[Lab-07-GitHub-MCP-VSCode]] · [[Lab-08-Microsoft-Learn-MCP-Grounding]] · [[Lab-09-MCP-Registry-Policy]] · [[Lab-10-Build-MCP-Server-TypeScript]] |
| 🏠 Index | [[_INDEX]] |
