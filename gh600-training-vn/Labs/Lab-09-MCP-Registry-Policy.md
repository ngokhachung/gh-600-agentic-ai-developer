# LAB 09 — MCP REGISTRY + REGISTRY-ONLY POLICY

> **Mục tiêu lab:** Setup MCP registry cho organization và enforce `Registry only` policy để chặn agent dùng MCP server không trong allowlist. Đây là một trong những control quan trọng nhất trong production.

**Thời lượng:** 75 phút
**Tuần:** 3
**Skill:** Tool Use & MCP — Allowlist enforcement

---

## 1. Prerequisites & Lưu ý quan trọng

### 1.1. Plan requirement

> ⚠️ **MCP allowlist enforcement chỉ available cho Copilot Business hoặc Enterprise.**

Nếu bạn dùng:
- **Free / Pro:** Lab này sẽ là **simulation** (đọc + làm static JSON registry, nhưng không enforce được).
- **Business / Enterprise:** Có thể enforce thực sự.

### 1.2. Test approaches

- **Option A:** Có Business/Enterprise org → enforce thực sự
- **Option B:** Cá nhân → simulate qua static JSON file + đọc spec

---

## 2. Bước 1: Hiểu MCP Registry

### 2.1. Registry là gì?

**MCP Registry** = directory/catalog của các MCP server được organization duyệt.

Mục đích:
- **Discovery:** Developer thấy danh sách servers recommended trong IDE
- **Allowlist:** Combined với `Registry only` policy → block servers ngoài registry

### 2.2. Host options

| Option | Mô tả | Mức quản lý |
|---|---|---|
| **Azure API Center** | Managed service của Microsoft | Production |
| **Static JSON** | File JSON theo MCP registry schema | Bắt đầu/test |
| **Custom service** | Build registry API riêng | Advanced |

---

## 3. Bước 2: Tạo Static MCP Registry (cho lab)

### 3.1. Schema

Registry follows MCP registry schema. File `mcp-registry.json`:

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

### 3.2. Host file

**Option 1: GitHub Pages**

1. Tạo repo public: `mcp-registry-gh600`
2. Add file `mcp-registry.json` ở root
3. Enable GitHub Pages (Settings → Pages → branch `main`)
4. URL: `https://<username>.github.io/mcp-registry-gh600/mcp-registry.json`

**Option 2: Local file (chỉ test)**

```bash
mkdir -p ~/gh600-mcp-registry
cp mcp-registry.json ~/gh600-mcp-registry/
cd ~/gh600-mcp-registry
python3 -m http.server 8080
# URL: http://localhost:8080/mcp-registry.json
```

### 3.3. Verify URL accessible

```bash
curl https://<your-pages-url>/mcp-registry.json
```

Phải return JSON content.

---

## 4. Bước 3: Setup Registry URL ở Organization level

### 4.1. Tạo organization (nếu chưa có)

GitHub free plan cho phép tạo org free:
- https://github.com/account/organizations/new
- Plan: Free or upgrade to Team/Business

### 4.2. Vào Settings

Org → Settings → Code, planning, and automation → **Copilot** → **Policies**

### 4.3. Cấu hình

Section "MCP":
- ☑ MCP servers in Copilot: **Enabled**
- **MCP Registry URL:** dán URL của registry JSON
- Click **Save**

### 4.4. Choose policy

- ⚪ **Allow all** (default) — registry là gợi ý, không enforce
- ⚪ **Registry only** — chỉ servers trong registry mới chạy

> ⚠️ Lưu ý quan trọng:
> - **Allowlist controls** chỉ available cho **Copilot Business/Enterprise**.
> - Free org sẽ chỉ thấy field URL (discovery), không có toggle policy.

Chọn **Registry only**. Save.

---

## 5. Bước 4: Setup ở Enterprise level (nếu có)

### 5.1. Enterprise > Organization

> 📌 **Quy tắc kim chỉ nam:** Enterprise policy override Organization policy. Set ở Enterprise level để uniform across orgs.

### 5.2. Cấu hình

Enterprise → **AI Controls** → **MCP**:
- ☑ MCP servers in Copilot: **Enabled everywhere**
- MCP Registry URL: dán URL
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

Khi conflict:
- Strictness wins: `Registry only` > `Allow all`
- Scope wins: Enterprise > Org > Repo

---

## 6. Bước 5: Test enforcement trong VS Code

### 6.1. Configure VS Code MCP với approved server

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

Server ID = `github` (giả sử match `github-official` trong registry).

Reload VS Code. Test:
```
Use github MCP to list my recent issues.
```

Expected: Work normally.

### 6.2. Add unapproved server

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

Expected (với enforcement):
- VS Code show warning: "Server 'unauthorized-tool' is not in your organization's approved registry."
- Server không start
- Hoặc start nhưng tools không available

> ⚠️ Note: Hiện enforcement có thể loose ở một số phiên bản client. VS Code Insiders enforce sớm hơn Stable.

---

## 7. Bước 6: Local server enforcement strict ID matching

### 7.1. Vấn đề

Local servers identify bằng ID. Phải EXACT match registry.

### 7.2. Test

Registry có:
```json
{
  "id": "playwright-mcp",
  "type": "local",
  "command": "npx",
  "args": ["@playwright/mcp@latest"]
}
```

Local config với ID khớp:
```json
"playwright-mcp": {
  "type": "stdio",
  "command": "npx",
  "args": ["@playwright/mcp@latest"]
}
```

→ Allowed.

Local config với ID không khớp:
```json
"playwright-custom": {  // ID khác
  "type": "stdio",
  "command": "npx",
  "args": ["@playwright/mcp@latest"]
}
```

→ BLOCKED (vì `playwright-custom` không có trong registry).

---

## 8. Bước 7: Audit registry usage

### 8.1. Tạo audit dashboard đơn giản

Script Python `scripts/audit-mcp-usage.py`:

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

### 8.2. Run audit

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

## 9. Bước 8: Workflow để CI audit MCP config

### 9.1. Tạo workflow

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

### 9.2. Set variable

Repo Settings → Secrets and variables → Actions → Variables → New variable:
- Name: `MCP_REGISTRY_URL`
- Value: URL của registry

### 9.3. Test

Tạo PR có MCP config với server không trong registry → CI fail → comment cảnh báo.

---

## 10. Validation Checklist

- [ ] File `mcp-registry.json` đã tạo theo schema
- [ ] Hosted ở URL accessible (GitHub Pages hoặc local)
- [ ] Registry URL setup ở Org/Enterprise level
- [ ] Policy `Registry only` enabled (nếu plan support)
- [ ] Test trong VS Code với approved server → works
- [ ] Test với unauthorized server → blocked hoặc warned
- [ ] Local server ID exact match được verify
- [ ] Audit script chạy local thành công
- [ ] CI workflow audit MCP config trigger được trên PR
- [ ] Hiểu quy tắc resolution: Enterprise > Org, Restrictive > Permissive

---

## 11. Troubleshooting

### Không thấy field "MCP Registry URL" trong settings

- Plan không support (Free + Individual không có)
- Org settings có thể disable Copilot tổng
- Org → Settings → Copilot → đảm bảo Copilot enabled trước khi config MCP

### Registry URL save xong nhưng VS Code không hiển thị

- VS Code phải sign in với account thuộc org
- Reload VS Code
- Check chính sách OAuth của org (có thể block)

### Static JSON URL trả 404

- GitHub Pages chưa publish (đợi 5-10 phút)
- Check Content-Type là `application/json`
- Test với `curl -I` xem status code

### Azure API Center registry URL fail

- KHÔNG include `/v0.1/servers` suffix
- Use **base URL** of API Center only

### Local server vẫn chạy dù không trong registry

- Enforcement chưa rollout đầy đủ cho client của bạn
- VS Code Insiders enforce sớm hơn Stable
- Check changelog cho enforcement support

---

## 12. Câu hỏi suy ngẫm

1. Tại sao `Registry only` > `Allow all` (về strictness)?
2. Tại sao Enterprise policy override Org policy?
3. Local server enforcement check gì? (Hint: server ID)
4. Allowlist available cho plan nào? Chính xác?
5. Khi nào dùng Azure API Center vs static JSON?
6. Free plan + cá nhân: làm sao test concepts của lab này?

---

## 13. Tài nguyên

- [Configure MCP server access](https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-mcp-usage/configure-mcp-server-access)
- [MCP allowlist enforcement](https://docs.github.com/en/copilot/reference/mcp-allowlist-enforcement)
- [Configure an MCP registry](https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-mcp-usage/configure-mcp-registry)
- [Azure API Center for MCP](https://learn.microsoft.com/en-us/azure/api-center/register-discover-mcp-server)
- [MCP Registry Specification](https://modelcontextprotocol.io/specification/registry/)

---

**Next:** Lab 10 — Build MCP server đơn giản với TypeScript.
