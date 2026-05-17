---
title: "Lab 09 — MCP Registry + Registry-Only Policy"
type: lab
week: 3
lab_number: 9
skill_cluster: "Tool Use & MCP"
difficulty: "Medium"
effort_minutes: "75"
tags:
  - "#lab"
  - "#week-03"
  - "#mcp"
  - "#registry"
  - "#allowlist"
  - "#registry-only"
  - "#layer-3"
prev: "[[Lab-08-Microsoft-Learn-MCP-Grounding]]"
next: "[[Lab-10-Build-MCP-Server-TypeScript]]"
theory_ref: "[[Week-03-MCP-Deep-Dive]]"
---

# LAB 09 — MCP REGISTRY + REGISTRY-ONLY POLICY

> **Lab objective:** Set up an MCP registry for an organization and enforce the `Registry only` policy to block agents from using MCP servers outside the allowlist. This is one of the most important controls in production.

**Effort:** 75 minutes
**Week:** 3
**Skill:** Tool Use & MCP — Allowlist enforcement

---

## 1. Prerequisites & Important Notes

### 1.1. Plan requirement

> ⚠️ **MCP allowlist enforcement is available only on Copilot Business or Enterprise.**

If you are on:
- **Free / Pro:** This lab will be a **simulation** (you build a static JSON registry but cannot actually enforce).
- **Business / Enterprise:** Real enforcement is possible.

### 1.2. Test approaches

- **Option A:** You have a Business/Enterprise org → real enforcement
- **Option B:** Individual → simulate via a static JSON file + read the spec

---

## 2. Step 1: Understand the MCP Registry

### 2.1. What is a registry?

**MCP Registry** = a directory/catalog of MCP servers approved by the organization.

Purpose:
- **Discovery:** Developers see the list of recommended servers in the IDE
- **Allowlist:** Combined with the `Registry only` policy → blocks servers outside the registry

### 2.2. Host options

| Option | Description | Maturity |
|---|---|---|
| **Azure API Center** | Microsoft managed service | Production |
| **Static JSON** | A JSON file following the MCP registry schema | Getting started/testing |
| **Custom service** | Build your own registry API | Advanced |

---

## 3. Step 2: Build a Static MCP Registry (for the lab)

### 3.1. Schema

The registry follows the MCP registry schema. File `mcp-registry.json`:

```json
{
  "$schema": "https://modelcontextprotocol.io/schemas/registry/v0.1/registry.json",
  "name": "Org GH600 Approved MCP Registry",
  "description": "Approved MCP servers for GH600 training organization",
  "servers": [
    {
      "id": "github-official",
      "name": "GitHub MCP Server",
      "description": "Official GitHub remote MCP server",
      "type": "remote",
      "transport": "http",
      "url": "https://api.githubcopilot.com/mcp/",
      "version": "1.0.0",
      "categories": ["scm", "issue-tracking"],
      "approved_at": "2026-05-01"
    },
    {
      "id": "microsoft-learn",
      "name": "Microsoft Learn MCP",
      "description": "Official Microsoft Learn documentation search",
      "type": "remote",
      "transport": "http",
      "url": "https://learn.microsoft.com/api/mcp",
      "version": "1.0.0",
      "categories": ["documentation", "knowledge"],
      "approved_at": "2026-05-01"
    },
    {
      "id": "playwright-mcp",
      "name": "Playwright MCP",
      "description": "Browser automation",
      "type": "local",
      "transport": "stdio",
      "command": "npx",
      "args": ["@playwright/mcp@latest"],
      "version": "1.0.0",
      "categories": ["testing", "automation"],
      "approved_at": "2026-05-01",
      "note": "Local server — ID must match exactly"
    }
  ],
  "policy": {
    "mode": "registry_only",
    "enforcement_level": "strict",
    "last_updated": "2026-05-15"
  }
}
```

### 3.2. Host the file

**Option 1: GitHub Pages**

1. Create a public repo: `mcp-registry-gh600`
2. Add file `mcp-registry.json` at the root
3. Enable GitHub Pages (Settings → Pages → branch `main`)
4. URL: `https://<username>.github.io/mcp-registry-gh600/mcp-registry.json`

**Option 2: Local file (testing only)**

```bash
mkdir -p ~/gh600-mcp-registry
cp mcp-registry.json ~/gh600-mcp-registry/
cd ~/gh600-mcp-registry
python3 -m http.server 8080
# URL: http://localhost:8080/mcp-registry.json
```

### 3.3. Verify the URL is accessible

```bash
curl https://<your-pages-url>/mcp-registry.json
```

Must return JSON content.

---

## 4. Step 3: Configure the Registry URL at Organization level

### 4.1. Create an organization (if you don't have one)

The GitHub free plan permits creating a free org:
- https://github.com/account/organizations/new
- Plan: Free or upgrade to Team/Business

### 4.2. Open Settings

Org → Settings → Code, planning, and automation → **Copilot** → **Policies**

### 4.3. Configure

Section "MCP":
- ☑ MCP servers in Copilot: **Enabled**
- **MCP Registry URL:** paste the registry JSON URL
- Click **Save**

### 4.4. Choose the policy

- ⚪ **Allow all** (default) — registry is suggestion only, not enforced
- ⚪ **Registry only** — only servers in the registry are allowed to run

> ⚠️ Important notes:
> - **Allowlist controls** are available only on **Copilot Business/Enterprise**.
> - Free orgs only see the URL field (discovery), with no policy toggle.

Select **Registry only**. Save.

---

## 5. Step 4: Configure at Enterprise level (if available)

### 5.1. Enterprise > Organization

> 📌 **Guiding rule:** Enterprise policy overrides Organization policy. Set at the Enterprise level for uniformity across orgs.

### 5.2. Configure

Enterprise → **AI Controls** → **MCP**:
- ☑ MCP servers in Copilot: **Enabled everywhere**
- MCP Registry URL: paste the URL
- Policy: **Registry only**
- Save

### 5.3. Hierarchy resolution

```
Enterprise policy (Strictest)
    ↓ override
Organization policy
    ↓ override  
Repository policy
```

When conflicts arise:
- Strictness wins: `Registry only` > `Allow all`
- Scope wins: Enterprise > Org > Repo

---

## 6. Step 5: Test enforcement in VS Code

### 6.1. Configure VS Code MCP with an approved server

`.vscode/mcp.json`:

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

Server ID = `github` (assuming it matches `github-official` in the registry).

Reload VS Code. Test:
```
Use github MCP to list my recent issues.
```

Expected: Works normally.

### 6.2. Add an unapproved server

```json
{
  "servers": {
    "github": { ... },
    "unauthorized-tool": {
      "type": "stdio",
      "command": "npx",
      "args": ["@some/random-mcp-server"]
    }
  }
}
```

Reload. Test:
```
Use unauthorized-tool to do something.
```

Expected (with enforcement):
- VS Code shows a warning: "Server 'unauthorized-tool' is not in your organization's approved registry."
- The server does not start
- Or starts but its tools are unavailable

> ⚠️ Note: Enforcement may currently be lax in some client versions. VS Code Insiders enforces earlier than Stable.

---

## 7. Step 6: Local server enforcement requires strict ID matching

### 7.1. The issue

Local servers are identified by ID. The ID must EXACTLY match the registry.

### 7.2. Test

Registry contains:
```json
{
  "id": "playwright-mcp",
  "type": "local",
  "command": "npx",
  "args": ["@playwright/mcp@latest"]
}
```

Local config with matching ID:
```json
"playwright-mcp": {
  "type": "stdio",
  "command": "npx",
  "args": ["@playwright/mcp@latest"]
}
```

→ Allowed.

Local config with non-matching ID:
```json
"playwright-custom": {  // different ID
  "type": "stdio",
  "command": "npx",
  "args": ["@playwright/mcp@latest"]
}
```

→ BLOCKED (because `playwright-custom` is not in the registry).

---

## 8. Step 7: Audit registry usage

### 8.1. Build a simple audit dashboard

Python script `scripts/audit-mcp-usage.py`:

```python
#!/usr/bin/env python3
"""Audit MCP server usage from VS Code MCP config across team."""

import json
import sys
from pathlib import Path

def load_registry(url_or_path):
    """Load registry from file or URL."""
    if url_or_path.startswith('http'):
        import urllib.request
        with urllib.request.urlopen(url_or_path) as r:
            return json.load(r)
    else:
        with open(url_or_path) as f:
            return json.load(f)

def audit_config(config_path, registry):
    """Audit mcp.json against registry."""
    with open(config_path) as f:
        config = json.load(f)
    
    approved_ids = {s['id'] for s in registry['servers']}
    approved_urls = {s.get('url') for s in registry['servers'] if 'url' in s}
    
    print(f"\n=== Auditing: {config_path} ===")
    
    issues = []
    for server_id, server in config.get('servers', {}).items():
        if server_id in approved_ids:
            print(f"  ✅ {server_id} — in registry")
        elif server.get('url') in approved_urls:
            print(f"  ⚠️ {server_id} — URL matches but ID differs (would block in strict)")
        else:
            print(f"  ❌ {server_id} — NOT in registry")
            issues.append(server_id)
    
    if issues:
        print(f"\n⚠️ {len(issues)} unauthorized server(s) detected")
        return 1
    print("\n✅ All servers approved")
    return 0

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: audit-mcp-usage.py <registry-url-or-file> <mcp-config-path>")
        sys.exit(1)
    
    registry = load_registry(sys.argv[1])
    sys.exit(audit_config(sys.argv[2], registry))
```

### 8.2. Run the audit

```bash
chmod +x scripts/audit-mcp-usage.py
./scripts/audit-mcp-usage.py mcp-registry.json .vscode/mcp.json
```

Output:
```
=== Auditing: .vscode/mcp.json ===
  ✅ github — in registry
  ⚠️ github — URL matches but ID differs
  ❌ unauthorized-tool — NOT in registry

⚠️ 1 unauthorized server(s) detected
```

---

## 9. Step 8: CI workflow that audits MCP config

### 9.1. Create the workflow

File `.github/workflows/audit-mcp.yml`:

```yaml
name: Audit MCP Config

on:
  pull_request:
    paths:
      - '.vscode/mcp.json'
      - '**/.agent.md'

jobs:
  audit:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      pull-requests: write
    
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.x'
      
      - name: Run MCP config audit
        id: audit
        env:
          REGISTRY_URL: ${{ vars.MCP_REGISTRY_URL }}
        run: |
          if [ -f .vscode/mcp.json ]; then
            python3 scripts/audit-mcp-usage.py "$REGISTRY_URL" .vscode/mcp.json
          else
            echo "No .vscode/mcp.json to audit"
          fi
      
      - name: Comment on PR if fail
        if: failure()
        uses: actions/github-script@v7
        with:
          script: |
            github.rest.issues.createComment({
              owner: context.repo.owner,
              repo: context.repo.repo,
              issue_number: context.issue.number,
              body: '❌ **MCP audit failed.** Some MCP servers in this PR are not in the approved registry. Please remove them or request approval.'
            });
```

### 9.2. Set the variable

Repo Settings → Secrets and variables → Actions → Variables → New variable:
- Name: `MCP_REGISTRY_URL`
- Value: registry URL

### 9.3. Test

Open a PR with an MCP config containing a server not in the registry → CI fails → warning comment posted.

---

## 10. Validation Checklist

- [ ] File `mcp-registry.json` created per the schema
- [ ] Hosted at an accessible URL (GitHub Pages or local)
- [ ] Registry URL set at Org/Enterprise level
- [ ] Policy `Registry only` enabled (if the plan supports it)
- [ ] Test in VS Code with an approved server → works
- [ ] Test with an unauthorized server → blocked or warned
- [ ] Local server exact-ID-match verified
- [ ] Audit script runs locally and succeeds
- [ ] CI workflow audits MCP config and triggers on PR
- [ ] Understand the resolution rule: Enterprise > Org, Restrictive > Permissive

---

## 11. Troubleshooting

### "MCP Registry URL" field is missing in settings

- The plan does not support it (Free + Individual lacks it)
- Org settings may disable Copilot overall
- Org → Settings → Copilot → ensure Copilot is enabled before configuring MCP

### Registry URL saved but VS Code does not display it

- VS Code must be signed in with an account belonging to the org
- Reload VS Code
- Check the org's OAuth policy (may block)

### Static JSON URL returns 404

- GitHub Pages has not published yet (wait 5–10 minutes)
- Verify Content-Type is `application/json`
- Test with `curl -I` and check the status code

### Azure API Center registry URL fails

- Do NOT include the `/v0.1/servers` suffix
- Use the **base URL** of API Center only

### Local server still runs even though absent from the registry

- Enforcement has not fully rolled out to your client
- VS Code Insiders enforces earlier than Stable
- Check the changelog for enforcement support

---

## 12. Reflection questions

1. Why does `Registry only` > `Allow all` (in terms of strictness)?
2. Why does Enterprise policy override Org policy?
3. What does local server enforcement check? (Hint: server ID)
4. Allowlist is available for which plans? Precisely?
5. When do you use Azure API Center vs static JSON?
6. Free plan + individual: how do you test these lab concepts?

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** Which Copilot plans support MCP allowlist enforcement?
**A:** Copilot Business and Enterprise only. Free and Pro plans have the registry URL field for discovery but cannot enforce.

#flashcard
**Q:** What is the policy resolution rule when Enterprise and Org settings conflict?
**A:** Enterprise policy overrides Org policy. Strictest wins: `Registry only` > `Allow all`.

#flashcard
**Q:** How does the Registry-only policy handle local MCP servers?
**A:** By exact server ID match against the registry entry. A local server with a different ID is blocked even if the command is the same.


## 13. Resources

- [Configure MCP server access](https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-mcp-usage/configure-mcp-server-access)
- [MCP allowlist enforcement](https://docs.github.com/en/copilot/reference/mcp-allowlist-enforcement)
- [Configure an MCP registry](https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-mcp-usage/configure-mcp-registry)
- [Azure API Center for MCP](https://learn.microsoft.com/en-us/azure/api-center/register-discover-mcp-server)
- [MCP Registry Specification](https://modelcontextprotocol.io/specification/registry/)

---

**Next:** [[Lab-10-Build-MCP-Server-TypeScript]]

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-08-Microsoft-Learn-MCP-Grounding|← Lab 08 Microsoft Learn MCP Grounding]] |
| → Next lab | [[Lab-10-Build-MCP-Server-TypeScript|Lab 10 Build MCP Server TypeScript →]] |
| 📖 Theory | [[Week-03-MCP-Deep-Dive]] |
| 🏠 Index | [[_INDEX]] |
