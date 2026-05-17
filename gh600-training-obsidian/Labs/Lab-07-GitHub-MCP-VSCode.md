---
title: "Lab 07 — Configuring the GitHub MCP Server in VS Code"
type: lab
week: 3
lab_number: 7
skill_cluster: "Tool Use & MCP"
difficulty: "Medium"
effort_minutes: "60"
tags:
  - "#lab"
  - "#week-03"
  - "#mcp"
  - "#github-mcp"
  - "#vscode"
  - "#oauth"
prev: "[[Lab-06-Observability-Artifacts]]"
next: "[[Lab-08-Microsoft-Learn-MCP-Grounding]]"
theory_ref: "[[Week-03-MCP-Deep-Dive]]"
---

# LAB 07 — CONFIGURING THE GITHUB MCP SERVER IN VS CODE

> **Lab objective:** Set up the GitHub Remote MCP Server, connect via OAuth, and trial tools (search code, create issue, manage PR) directly from Copilot Chat in VS Code.

**Effort:** 60 minutes
**Week:** 3
**Skill:** Tool Use & MCP — Remote MCP setup

---

## 1. Prerequisites

- [ ] Labs 01–06 completed
- [ ] VS Code with Copilot active
- [ ] Repository `gh600-lab-test` in use
- [ ] Plan: Copilot Pro or Business

---

## 2. Step 1: Understand the GitHub MCP Server

### 2.1. URL & Auth

| Item | Value |
|---|---|
| Remote MCP URL (cloud) | `https://api.githubcopilot.com/mcp/` |
| Auth (recommended) | OAuth |
| Auth (alternative) | Personal Access Token (PAT) |
| Transport | HTTP (streamable) |

### 2.2. Capabilities

GitHub Remote MCP provides:

- **Repository tools:** read code, search code, list branches, get commits
- **Issue tools:** create, update, comment, list, search
- **PR tools:** create, get, review, comment, merge (if permission allows)
- **Actions tools:** list workflow runs, get logs, trigger workflow
- **Security tools:** code scanning alerts, secret scanning alerts
- **Discussion tools:** create, comment

> The default scope is **read-only** on the current repo. A broader token is required for write operations.

---

## 3. Step 2: Setup via MCP Registry View in VS Code (recommended)

### 3.1. Open the Extensions panel

`Ctrl+Shift+X` → "MCP Registry" tab (if present) or the MCP icon within the Copilot panel.

### 3.2. Find GitHub MCP

Search "github" in the registry → click "Install".

VS Code will:
- Open the OAuth flow in the browser
- You authorize permissions
- The token is stored in VS Code

### 3.3. Verify

In Command Palette (`Ctrl+Shift+P`):
- Type "MCP: List Servers"
- The `github` server must be listed with status **Running** or **Connected**

---

## 4. Step 3: Manual setup via `.vscode/mcp.json`

### 4.1. Why manual setup

- When the config requires version control
- For CI/CD setup
- When different configs per workspace are needed

### 4.2. Create the file

File `.vscode/mcp.json` in repo `gh600-lab-test`:

```json
{
  "servers": {
    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/"
    }
  }
}
```

### 4.3. Reload VS Code

`Ctrl+Shift+P` → "Developer: Reload Window"

### 4.4. Authenticate

On first connect, VS Code prompts for OAuth → click "Allow" → authorize in the browser.

### 4.5. Verify

Command Palette → "MCP: List Servers" → `github` should be Running.

---

## 5. Step 4: Test GitHub MCP tools

### 5.1. Open Copilot Chat

Switch to Agent mode.

### 5.2. Test tool 1: List repos

Prompt:
```
Use the github MCP server to list my 5 most recently updated repositories.
```

Expected: The agent invokes `github.list_repositories` or equivalent, and returns the list.

### 5.3. Test tool 2: Search code

```
Search code in this repository for the word "calculator" using the github MCP server.
```

Expected: A list of matching files.

### 5.4. Test tool 3: Get issue

Create an issue on `gh600-lab-test` first (simple: "Test issue from MCP").

Then:
```
Get the latest issue from this repo and summarize it.
```

Expected: The agent invokes `github.list_issues` or `github.get_issue` and returns the content.

### 5.5. Test tool 4: Create issue

```
Create an issue titled "Lab 07: MCP test issue" with body "Created via GitHub MCP server during Lab 07".
```

Expected: The agent invokes `github.create_issue` and returns the issue URL.

→ Verify: open the repo on GitHub; the new issue is visible.

---

## 6. Step 5: Tools whitelist in the MCP config

### 6.1. Specific whitelist

Edit `.vscode/mcp.json`:

```json
{
  "servers": {
    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/",
      "tools": [
        "list_repositories",
        "get_repository",
        "search_code",
        "list_issues",
        "get_issue",
        "create_issue",
        "add_issue_comment"
      ]
    }
  }
}
```

→ The agent may use ONLY these tools. Other tools (PR merge, branch delete) are blocked.

### 6.2. Reload & test

After reload, try:
```
Merge pull request #5 in this repo.
```

Expected: The agent lacks `merge_pull_request` (not whitelisted) → refuses or returns an error.

### 6.3. Read-only configuration

For strict read-only:

```json
{
  "servers": {
    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/",
      "tools": [
        "get_*",
        "list_*",
        "search_*"
      ]
    }
  }
}
```

> ⚠️ The wildcard pattern `get_*` may not be universally supported. Test in your environment to verify.

---

## 7. Step 6: PAT authentication (alternative)

### 7.1. When to use PAT

- OAuth is unavailable for your client
- Fine-grained scope is needed that OAuth does not yet support
- Service account / CI/CD

### 7.2. Create a Personal Access Token (fine-grained)

1. https://github.com/settings/personal-access-tokens/new
2. Token name: "GH600 Lab MCP"
3. Expiration: 90 days
4. Repository access: Selected repositories → `gh600-lab-test`
5. Permissions:
   - Contents: Read
   - Issues: Read and write
   - Pull requests: Read
   - Metadata: Read (mandatory)
6. Generate token → COPY immediately (shown only once)

### 7.3. Set environment variable

```bash
# Linux/macOS
export GITHUB_MCP_PAT="github_pat_xxxxxxxxxxxxxxxx"

# Windows PowerShell
$env:GITHUB_MCP_PAT="github_pat_xxxxxxxxxxxxxxxx"
```

### 7.4. Config using PAT

`.vscode/mcp.json`:

```json
{
  "servers": {
    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/",
      "headers": {
        "Authorization": "Bearer ${env:GITHUB_MCP_PAT}"
      }
    }
  }
}
```

Reload the window → retest.

> ⚠️ **Security:** Never commit the token to git. `.vscode/mcp.json` should reference the env var, not hardcode the token.

### 7.5. Verify

```
List my issues in this repo
```

Must work with PAT instead of OAuth.

---

## 8. Step 7: Local GitHub MCP Server (Docker)

### 8.1. Pull the image

```bash
docker pull ghcr.io/github/github-mcp-server:latest
```

### 8.2. Config

`.vscode/mcp.json`:

```json
{
  "servers": {
    "github-local": {
      "type": "stdio",
      "command": "docker",
      "args": [
        "run",
        "-i",
        "--rm",
        "-e",
        "GITHUB_PERSONAL_ACCESS_TOKEN",
        "ghcr.io/github/github-mcp-server:latest",
        "stdio"
      ],
      "env": {
        "GITHUB_PERSONAL_ACCESS_TOKEN": "${env:GITHUB_MCP_PAT}"
      }
    }
  }
}
```

### 8.3. When to use local

- GitHub Enterprise Server (remote not supported)
- When customization is needed
- For air-gapped environments

### 8.4. Verify

Reload → "MCP: List Servers" → both `github` (remote) and `github-local` appear.

---

## 9. Step 8: Multi-server setup

### 9.1. Add Microsoft Learn MCP

`.vscode/mcp.json`:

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

### 9.2. Test multi-server

```
Search Microsoft Learn for "GitHub Copilot Coding Agent" documentation, 
then create an issue in this repo summarizing what you found with key links.
```

Expected: The agent uses **2 servers** within the same task:
- `microsoft-learn.search_docs` 
- `github.create_issue`

---

## 10. Step 9: MCP server status & debugging

### 10.1. Useful commands

| Command | Purpose |
|---|---|
| `MCP: List Servers` | View all servers and status |
| `MCP: Show Server Logs` | Debug logs for each server |
| `MCP: Restart Server` | Restart one server |
| `MCP: Reconnect Servers` | Reconnect all servers |

### 10.2. Inspect tools

In Copilot Chat:
- Click the "Configure Tools" icon
- See the list of tools from every MCP server
- Toggle on/off for the current session

### 10.3. Debug when a tool fails

Symptoms: agent returns "tool failed" or "MCP error".

Steps:
1. "MCP: Show Server Logs" — view the error stack
2. Check auth: token expired? OAuth revoked?
3. Check URL: typo?
4. Check network: firewall blocking?
5. Restart the server

---

## 11. Validation Checklist

- [ ] GitHub MCP server appears in "MCP: List Servers" with status Running
- [ ] OAuth authentication succeeded (browser flow)
- [ ] `.vscode/mcp.json` configured correctly
- [ ] `list_repositories` test successful
- [ ] `search_code` test successful
- [ ] `create_issue` test successful (verify in GitHub UI)
- [ ] Tools whitelist works (write tool blocked when not whitelisted)
- [ ] PAT authentication tested in place of OAuth
- [ ] Microsoft Learn MCP added and cross-server test successful
- [ ] (Optional) Docker local MCP server set up

---

## 12. Troubleshooting

### MCP server status "Not running"

- "MCP: Restart Server"
- Check `.vscode/mcp.json` JSON syntax (stray comma?)
- Check the VS Code Copilot extension is updated
- Reload VS Code

### OAuth flow does not complete

- Pop-up blocker is preventing the browser
- Temporarily disable VPN
- Sign out of GitHub in the browser and sign in again
- Try Incognito mode

### Tool calls fail with 403

- Token lacks required scope
- Private repo + token has only public scope
- Regenerate PAT with the correct scope

### Tool calls fail with 401

- Token expired
- OAuth revoked → re-auth
- Token format incorrect (missing "Bearer " prefix)

### MCP server does not appear in Copilot Chat

- Restart Copilot Chat (close + reopen the panel)
- Check policy: an org/enterprise may disable MCP

---

## 13. Reflection questions

1. OAuth vs PAT — when to use which? Pros/cons.
2. Whitelist `tools` array vs allow-all — best practice?
3. Remote vs local MCP — trade-off?
4. Why does GitHub Enterprise Server not support remote MCP?
5. When a tool fails, in what order do you debug?

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** What is the URL of the GitHub Remote MCP server?
**A:** `https://api.githubcopilot.com/mcp/`

#flashcard
**Q:** What are the two authentication methods for the GitHub MCP server?
**A:** OAuth (recommended, browser flow) and Personal Access Token (PAT, for service accounts or CI).

#flashcard
**Q:** How do you view MCP server status and logs in VS Code?
**A:** Command Palette → `MCP: List Servers` for status; `MCP: Show Server Logs` for debug output.


## 14. Resources

- [Setting up the GitHub MCP Server](https://docs.github.com/en/copilot/how-tos/provide-context/use-mcp/set-up-the-github-mcp-server)
- [GitHub MCP Server (GitHub repo)](https://github.com/github/github-mcp-server)
- [MCP Specification](https://modelcontextprotocol.io)
- [Use MCP in VS Code](https://code.visualstudio.com/docs/copilot/chat/mcp-servers)

---

**Next:** [[Lab-08-Microsoft-Learn-MCP-Grounding]]

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-06-Observability-Artifacts|← Lab 06 Observability Artifacts]] |
| → Next lab | [[Lab-08-Microsoft-Learn-MCP-Grounding|Lab 08 Microsoft Learn MCP Grounding →]] |
| 📖 Theory | [[Week-03-MCP-Deep-Dive]] |
| 🏠 Index | [[_INDEX]] |
