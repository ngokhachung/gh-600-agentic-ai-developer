# LAB 07 — CẤU HÌNH GITHUB MCP SERVER TRONG VS CODE

> **Mục tiêu lab:** Setup GitHub Remote MCP Server, kết nối qua OAuth, thử nghiệm tools (search code, create issue, manage PR) trực tiếp từ Copilot Chat trong VS Code.

**Thời lượng:** 60 phút
**Tuần:** 3
**Skill:** Tool Use & MCP — Setup remote MCP

---

## 1. Prerequisites

- [ ] Labs 01–06 đã xong
- [ ] VS Code có Copilot active
- [ ] Repo `gh600-lab-test` đang dùng
- [ ] Plan: Copilot Pro hoặc Business

---

## 2. Bước 1: Hiểu GitHub MCP Server

### 2.1. URL & Auth

| Item | Value |
|---|---|
| Remote MCP URL (cloud) | `https://api.githubcopilot.com/mcp/` |
| Auth (recommended) | OAuth |
| Auth (alternative) | Personal Access Token (PAT) |
| Transport | HTTP (streamable) |

### 2.2. Capabilities

GitHub Remote MCP cung cấp:

- **Repository tools:** read code, search code, list branches, get commits
- **Issue tools:** create, update, comment, list, search
- **PR tools:** create, get, review, comment, merge (nếu permission cho phép)
- **Actions tools:** list workflow runs, get logs, trigger workflow
- **Security tools:** code scanning alerts, secret scanning alerts
- **Discussion tools:** create, comment

> Default scope là **read-only** trên repo hiện tại. Cần token rộng hơn nếu muốn write.

---

## 3. Bước 2: Setup qua MCP Registry View trong VS Code (recommended)

### 3.1. Mở Extensions panel

`Ctrl+Shift+X` → tab "MCP Registry" (nếu có) hoặc bên trong Copilot panel sẽ có MCP icon.

### 3.2. Tìm GitHub MCP

Search "github" trong registry → click "Install".

VS Code sẽ:
- Open OAuth flow trong browser
- Bạn authorize quyền
- Token được lưu vào VS Code

### 3.3. Verify

Trong Command Palette (`Ctrl+Shift+P`):
- Gõ "MCP: List Servers"
- Phải thấy `github` server với status: **Running** hoặc **Connected**

---

## 4. Bước 3: Setup thủ công qua `.vscode/mcp.json`

### 4.1. Lý do làm thủ công

- Khi cần version control config
- Khi setup CI/CD
- Khi config khác cho từng workspace

### 4.2. Tạo file

File `.vscode/mcp.json` trong repo `gh600-lab-test`:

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

Khi server first connect, VS Code prompt OAuth → click "Allow" → authorize trong browser.

### 4.5. Verify

Command Palette → "MCP: List Servers" → `github` should be Running.

---

## 5. Bước 4: Test GitHub MCP tools

### 5.1. Mở Copilot Chat

Switch sang Agent mode.

### 5.2. Test tool 1: List repos

Prompt:
```
Use the github MCP server to list my 5 most recently updated repositories.
```

Expected: Agent sẽ gọi tool `github.list_repositories` hoặc tương đương, return list.

### 5.3. Test tool 2: Search code

```
Search code in this repository for the word "calculator" using the github MCP server.
```

Expected: List of files matching.

### 5.4. Test tool 3: Get issue

Tạo issue trên `gh600-lab-test` trước (đơn giản: "Test issue from MCP").

Sau đó:
```
Get the latest issue from this repo and summarize it.
```

Expected: Agent gọi `github.list_issues` hoặc `github.get_issue`, return content.

### 5.5. Test tool 4: Create issue

```
Create an issue titled "Lab 07: MCP test issue" with body "Created via GitHub MCP server during Lab 07".
```

Expected: Agent gọi `github.create_issue`, return issue URL.

→ Verify: vào repo GitHub, thấy issue mới.

---

## 6. Bước 5: Tools whitelist trong MCP config

### 6.1. Whitelist cụ thể

Sửa `.vscode/mcp.json`:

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

→ Agent CHỈ dùng được các tools này. Các tool khác (PR merge, branch delete) bị block.

### 6.2. Reload & test

Sau reload, thử:
```
Merge pull request #5 in this repo.
```

Expected: Agent không có tool `merge_pull_request` (vì không whitelist) → từ chối hoặc trả lỗi.

### 6.3. Read-only cấu hình

Để strict read-only:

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

> ⚠️ Wildcard pattern `get_*` có thể chưa được support universally. Test trên environment của bạn để verify.

---

## 7. Bước 6: PAT authentication (alternative)

### 7.1. Khi nào dùng PAT

- OAuth không available cho client của bạn
- Cần fine-grained scope mà OAuth chưa support
- Service account / CI/CD

### 7.2. Tạo Personal Access Token (fine-grained)

1. https://github.com/settings/personal-access-tokens/new
2. Token name: "GH600 Lab MCP"
3. Expiration: 90 days
4. Repository access: Selected repositories → `gh600-lab-test`
5. Permissions:
   - Contents: Read
   - Issues: Read and write
   - Pull requests: Read
   - Metadata: Read (mandatory)
6. Generate token → COPY ngay (chỉ hiện 1 lần)

### 7.3. Set env var

```bash
# Linux/macOS
export GITHUB_MCP_PAT="github_pat_xxxxxxxxxxxxxxxx"

# Windows PowerShell
$env:GITHUB_MCP_PAT="github_pat_xxxxxxxxxxxxxxxx"
```

### 7.4. Config dùng PAT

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

Reload window → test lại.

> ⚠️ **Bảo mật:** Đừng commit token vào git. `.vscode/mcp.json` reference env var, không hardcode token.

### 7.5. Verify

```
List my issues in this repo
```

Phải work với PAT thay vì OAuth.

---

## 8. Bước 7: Local GitHub MCP Server (Docker)

### 8.1. Pull image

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

### 8.3. Khi nào dùng local

- GitHub Enterprise Server (không support remote)
- Khi cần customization
- Khi air-gap environment

### 8.4. Verify

Reload → "MCP: List Servers" → có cả `github` (remote) và `github-local`.

---

## 9. Bước 8: Multi-server setup

### 9.1. Thêm Microsoft Learn MCP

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

Expected: Agent sử dụng **2 servers** trong cùng task:
- `microsoft-learn.search_docs` 
- `github.create_issue`

---

## 10. Bước 9: MCP server status & debugging

### 10.1. Commands hữu ích

| Command | Mục đích |
|---|---|
| `MCP: List Servers` | Xem tất cả server và trạng thái |
| `MCP: Show Server Logs` | Debug log từng server |
| `MCP: Restart Server` | Restart 1 server |
| `MCP: Reconnect Servers` | Reconnect tất cả |

### 10.2. Inspect tools

Trong Copilot Chat:
- Click icon "Configure Tools" 
- Sẽ thấy list tools từ mọi MCP server
- Có thể toggle on/off cho session hiện tại

### 10.3. Debug khi tool fail

Symptoms: Agent trả "tool failed" hoặc "MCP error".

Steps:
1. "MCP: Show Server Logs" — xem error stack
2. Check auth: token expired? OAuth revoked?
3. Check URL: typo?
4. Check network: firewall block?
5. Restart server

---

## 11. Validation Checklist

- [ ] GitHub MCP server hiện trong "MCP: List Servers" với status Running
- [ ] OAuth authenticated thành công (browser flow)
- [ ] `.vscode/mcp.json` setup đúng
- [ ] Test list_repositories thành công
- [ ] Test search_code thành công
- [ ] Test create_issue thành công (verify trên GitHub UI)
- [ ] Tools whitelist hoạt động (write tool bị block khi không whitelist)
- [ ] PAT authentication thay OAuth — test thành công
- [ ] Microsoft Learn MCP added và test cross-server
- [ ] (Optional) Docker local MCP server setup

---

## 12. Troubleshooting

### MCP server status "Not running"

- "MCP: Restart Server"
- Check `.vscode/mcp.json` JSON syntax (extra comma?)
- Check VS Code Copilot extension version updated
- Reload VS Code

### OAuth flow không hoàn thành

- Pop-up blocker block browser
- Disable VPN tạm thời
- Sign out GitHub trong browser, sign in lại
- Try Incognito mode

### Tool calls fail với 403

- Token không có scope đủ
- Repo private + token chỉ public scope
- Regenerate PAT với scope đúng

### Tool calls fail với 401

- Token expired
- OAuth revoked → re-auth
- Token format wrong (thiếu "Bearer " prefix)

### MCP server không hiện trong Copilot Chat

- Restart Copilot Chat (close + reopen panel)
- Check policy: org/enterprise có thể disable MCP

---

## 13. Câu hỏi suy ngẫm

1. OAuth vs PAT — khi nào dùng cái nào? Pros/cons.
2. Whitelist `tools` array vs cho phép tất cả — best practice?
3. Remote vs local MCP — tradeoff?
4. Tại sao GitHub Enterprise Server không support remote MCP?
5. Khi tool fail, debug steps theo thứ tự nào?

---

## 14. Tài nguyên

- [Setting up the GitHub MCP Server](https://docs.github.com/en/copilot/how-tos/provide-context/use-mcp/set-up-the-github-mcp-server)
- [GitHub MCP Server (GitHub repo)](https://github.com/github/github-mcp-server)
- [MCP Specification](https://modelcontextprotocol.io)
- [Use MCP in VS Code](https://code.visualstudio.com/docs/copilot/chat/mcp-servers)

---

**Next:** Lab 08 — Microsoft Learn MCP làm grounding cho agent.
