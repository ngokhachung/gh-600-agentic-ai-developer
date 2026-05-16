# TUẦN 3 — MODEL CONTEXT PROTOCOL (MCP) DEEP DIVE

> **Mục tiêu tuần 3:** Bắt đầu nhóm trọng số cao nhất của kỳ thi (Tool Use & Environment Interaction — 20-25%). Tuần này tập trung vào **MCP** — cách extend agent với external tools.

**Thời lượng:** 12 giờ (6h lý thuyết + 6h lab)
**Liên quan đến nhóm kỹ năng thi:** **Skill 2 (Phần 1) — Implement tool use and environment interaction (20–25%)**
**Module Microsoft Learn chính:** [Tooling, MCP, and Agent Execution Environments](https://learn.microsoft.com/en-us/training/modules/agent-tooling-mcp-execution-environments/)

---

## 1. Model Context Protocol (MCP) là gì?

### 1.1. Định nghĩa

**MCP (Model Context Protocol)** là một **chuẩn mở** để kết nối AI agent với external tools, data sources và services. MCP cho phép một agent gọi tool ở bất kỳ MCP server nào tương thích, mà không cần code riêng cho từng integration.

Hình dung:
- **Không có MCP:** Mỗi tích hợp (GitHub, Jira, Sentry, DB) cần code custom.
- **Có MCP:** Mỗi service expose 1 MCP server, agent kết nối qua chuẩn chung.

### 1.2. Kiến trúc MCP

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

### 1.3. MCP server expose những gì?

MCP servers cung cấp 3 loại "khả năng":

| Loại | Mục đích | Ví dụ |
|---|---|---|
| **Tools** | Function agent có thể gọi | `create_issue`, `query_db`, `search_logs` |
| **Resources** | Data agent có thể đọc | File content, DB schema, document |
| **Prompts** | Template prompt tái sử dụng | `code-review-template`, `bug-triage-template` |

---

## 2. Loại MCP Server

### 2.1. Theo transport

| Transport | Mô tả | Khi nào dùng |
|---|---|---|
| **STDIO / Local** | Chạy local, communicate qua stdin/stdout | Tools cần access local file/system |
| **HTTP (Streamable)** | Remote server qua HTTP | Service cloud, multi-tenant |
| **SSE (Server-Sent Events)** | Remote, deprecated nhưng vẫn support | Legacy systems |

> ⚠️ Trong câu thi: **STDIO** là chuẩn protocol name. **Local** là alias của Copilot cloud agent. Cả hai cùng nghĩa.

### 2.2. Built-in MCP servers cho GitHub Copilot

GitHub Copilot Coding Agent có một số MCP server **out-of-the-box**, dùng được mà không cần cài thêm:

| Server | Mục đích | Namespace |
|---|---|---|
| **GitHub MCP** | Tương tác với GitHub: repo, issue, PR, code search | `github` |
| **Playwright MCP** | Browser automation | `playwright` |

Các MCP server out-of-box được reference bằng **namespacing**, ví dụ: `github.create_issue`.

### 2.3. GitHub Remote MCP Server

GitHub host một MCP server chính thức:

- **URL chuẩn (GitHub.com):** `https://api.githubcopilot.com/mcp/`
- **GitHub Enterprise Cloud (data residency):** `https://copilot-api.YOURSUBDOMAIN.ghe.com/mcp`
- **GitHub Enterprise Server:** ❌ Không support remote, chỉ local MCP

**Auth:**
- OAuth (recommended) — 1-click trong VS Code/Visual Studio
- Personal Access Token (PAT) — fallback, ít an toàn hơn

---

## 3. Cấu hình MCP Server

### 3.1. Trong VS Code (`.vscode/mcp.json`)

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

### 3.2. Trong agent profile (`.agent.md`)

Trong YAML frontmatter:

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

### 3.3. Trong GitHub Copilot CLI (`~/.copilot/mcp-config.json`)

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

**Các trường quan trọng:**
- `type`: `http`, `stdio`/`local`, `sse`
- `command` + `args`: cho STDIO/local
- `url`: cho HTTP/SSE
- `env`: environment variables (có thể reference secret)
- `tools`: whitelist tools từ server (`["*"]` = all)

### 3.4. Secrets cho MCP

Nếu MCP server cần API key/token:

**Trong VS Code:**
```json
"env": {
  "API_KEY": "${env:MY_API_KEY}"
}
```
→ Set env var `MY_API_KEY` trên máy.

**Trong GitHub Copilot Cloud Agent:**
Set secret ở **Agents secrets** (org hoặc repo level):
- Repo: Settings → Environments → `copilot` → Environment secrets
- Org: Settings → Copilot → Cloud agent → Secrets

Reference trong config: `${{ secrets.MY_API_KEY }}`

---

## 4. MCP Registry

### 4.1. Khái niệm

**MCP Registry** = directory/catalog các MCP server đã được organization duyệt.

Mục đích:
- **Discovery:** Developer thấy danh sách MCP server được khuyến nghị trong IDE
- **Allowlist:** Kết hợp với policy `Registry only` để chặn MCP server không trong registry

### 4.2. Cách host MCP Registry

| Phương án | Mô tả |
|---|---|
| **Azure API Center** | Service managed của Microsoft. Nhập base URL (KHÔNG bao gồm `/v0.1/servers`). |
| **Static JSON** | Host file JSON theo MCP registry schema |
| **Custom service** | Build registry service riêng |

### 4.3. Cấu hình ở GitHub

**Enterprise level (recommended):**
- Settings → AI Controls → MCP
- Nhập **MCP Registry URL**
- Chọn policy: `Allow all` hoặc `Registry only`

**Organization level:**
- Settings → Copilot → Policies
- Cùng các option như Enterprise

> ⚠️ **Policy resolution rule:**
> - Enterprise policy override Organization policy
> - `Registry only` luôn thắng `Allow all` (vì restrictive hơn)
> - Allowlist enforcement chỉ available cho **Copilot Business/Enterprise**

### 4.4. 2 chế độ policy

| Policy | Hành vi |
|---|---|
| **Allow all** (default) | Mọi MCP server đều dùng được. Registry chỉ là gợi ý. |
| **Registry only** | Chỉ server trong registry mới chạy. Server khác bị block với policy message. |

> ⚠️ Lưu ý: Registry-only áp dụng cho cả **remote và local** MCP server. Local server phải có ID khớp chính xác với registry.

---

## 5. MCP Allowlist Enforcement

### 5.1. Cơ chế

Khi policy là `Registry only`:
- Agent thử kết nối MCP server
- Hệ thống check server ID có trong registry không
- Nếu không → block, hiển thị policy message
- Nếu có → cho phép

### 5.2. Limitation hiện tại (cần nhớ cho exam)

- Local server enforcement hiện chỉ validate **server ID** (chưa check command/args/env)
- Roadmap có thêm strict matching cho command path + arguments + env
- Allowlist controls **chỉ available cho Copilot Business/Enterprise**, không có cho Individual/Free

### 5.3. Multi-seat conflict resolution

User có Copilot seat từ nhiều org/enterprise:
- Hệ thống tự resolve, áp dụng 1 policy duy nhất
- Enterprise policy thắng org policy
- Restrictive policy thắng permissive

---

## 6. Built-in GitHub MCP Tools

GitHub MCP server cung cấp nhiều tool — cần biết các nhóm chính:

| Nhóm | Tool tiêu biểu | Mục đích |
|---|---|---|
| **Repository** | `get_file_contents`, `search_code`, `list_branches` | Đọc repo |
| **Issues** | `create_issue`, `update_issue`, `add_issue_comment` | Quản lý issue |
| **Pull Requests** | `create_pull_request`, `get_pull_request`, `create_review` | Quản lý PR |
| **Actions** | `list_workflow_runs`, `get_workflow_run_logs` | Đọc CI/CD |
| **Code scanning** | `list_code_scanning_alerts` | Security findings |
| **Users** | `get_authenticated_user` | Identity |

**Default scope** của GitHub MCP: **read-only** trên repo hiện tại. Cần broader token nếu muốn write rộng hơn.

---

## 7. Disable/Restrict Tools

### 7.1. Disable all tools

```yaml
tools: []
```
→ Agent không có tool nào (rare, dùng cho agent chỉ "tư vấn" không action).

### 7.2. Whitelist cụ thể

```yaml
tools:
  - github.get_file_contents
  - github.search_code
  - github.create_issue  
  # Không có write to file → agent không sửa được code
```

### 7.3. Tool aliases

Một số tool có alias (case insensitive). Ví dụ:
- `github.create_issue` ↔ `github_create_issue`
- Tool từ VS Code extension: `<extension-name>/<tool>`, ví dụ `azure.some-extension/some-tool`

### 7.4. Unrecognized tools

Tool không nhận diện được sẽ bị **ignored silently** — cho phép spec product-specific tools mà không break agent.

---

## 8. Best practices

### 8.1. Least-privilege cho MCP

- Chỉ enable MCP server agent thực sự cần
- Trong từng server, chỉ whitelist tool cụ thể, không `["*"]`
- Read-only token ưu tiên hơn write token
- Secret dùng GitHub Agents secrets, không hardcode

### 8.2. Auth chiến lược

| Auth method | Pros | Cons | Khi nào dùng |
|---|---|---|---|
| **OAuth** | Scope theo approval, dễ revoke | Cần MCP host support | Default cho remote |
| **PAT** | Đơn giản | Scope của PAT, khó revoke | Khi OAuth không available |
| **Fine-grained PAT** | Scope hẹp | Cần config thủ công | Production agent |

> ⚠️ Remote MCP cần OAuth — chưa support OAuth thì không dùng được remote, phải fallback local.

### 8.3. Hardening checklist

- [ ] MCP registry đã setup ở org/enterprise
- [ ] Policy = `Registry only` cho production
- [ ] Mọi MCP server có entry trong registry (kèm canonical ID)
- [ ] Token/secret lưu ở Agents secrets, không hardcode
- [ ] Tools whitelist, không dùng `["*"]` cho production
- [ ] Read-only token cho agent không cần write
- [ ] Audit log enable + review định kỳ

---

## 9. Bẫy thường gặp trong câu thi

🚨 **Bẫy 1:** "Disable MCP để tránh rủi ro security" → SAI. Cần dùng allowlist + registry, không phải tắt hoàn toàn.

🚨 **Bẫy 2:** "Cho phép mọi tools (`tools: ["*"]`) cho dễ" → SAI. Vi phạm least-privilege.

🚨 **Bẫy 3:** "Cấu hình MCP allowlist ở Repo level" → SAI ở phần lớn câu hỏi. Allowlist enforcement ở **Org/Enterprise** level, không phải repo.

🚨 **Bẫy 4:** "Dùng MCP allowlist với Copilot Individual" → SAI. Chỉ Business/Enterprise.

🚨 **Bẫy 5:** "Server ID trong registry không cần khớp chính xác" → SAI. Với local servers, ID phải exact match.

🚨 **Bẫy 6:** "Disable agent firewall vì firewall không cover MCP" → SAI. Firewall và MCP allowlist phục vụ mục đích khác nhau, không thay thế.

---

## 10. Tổng hợp một số URL chính thức cần nhớ

| Resource | URL |
|---|---|
| GitHub Remote MCP (cloud) | `https://api.githubcopilot.com/mcp/` |
| GitHub Enterprise Cloud MCP | `https://copilot-api.<sub>.ghe.com/mcp` |
| Microsoft Learn MCP | `https://learn.microsoft.com/api/mcp` |
| MCP spec | `https://modelcontextprotocol.io` |

---

## 11. Self-check cuối tuần 3

1. MCP là gì? Liệt kê 3 loại "khả năng" mà MCP server expose.
2. Phân biệt STDIO, HTTP, SSE transport. Khi nào dùng cái nào?
3. Built-in MCP server nào có sẵn cho Copilot Coding Agent? Reference bằng cách nào?
4. Khác nhau giữa `Allow all` và `Registry only` policy?
5. Tại sao Enterprise policy thắng Org policy?
6. `tools: []` vs omit `tools` khác nhau ra sao?
7. Nêu 3 best practices về MCP security.
8. Tại sao GitHub Enterprise Server chỉ dùng được local MCP, không remote?
9. Allowlist enforcement available cho plan nào?
10. Cần gì để host MCP registry trên Azure API Center? Có cần thêm `/v0.1/servers` vào URL không?

→ Đạt 8/10 = sẵn sàng tuần 4.

---

## 12. Tài nguyên đọc

1. **Microsoft Learn:** [Tooling, MCP, and Agent Execution Environments](https://learn.microsoft.com/en-us/training/modules/agent-tooling-mcp-execution-environments/)
2. **MCP Spec:** [modelcontextprotocol.io](https://modelcontextprotocol.io)
3. **GitHub Docs:** [Setting up the GitHub MCP Server](https://docs.github.com/en/copilot/how-tos/provide-context/use-mcp/set-up-the-github-mcp-server)
4. **GitHub Docs:** [Configuring the GitHub MCP Server for Enterprise](https://docs.github.com/en/copilot/how-tos/provide-context/use-mcp-in-your-ide/enterprise-configuration)
5. **GitHub Docs:** [Configure MCP server access](https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-mcp-usage/configure-mcp-server-access)
6. **GitHub Docs:** [MCP allowlist enforcement](https://docs.github.com/en/copilot/reference/mcp-allowlist-enforcement)
7. **GitHub Docs:** [Custom agents configuration](https://docs.github.com/en/copilot/reference/custom-agents-configuration)

---

**Lab tuần 3:**
- Lab 07: Cấu hình GitHub MCP server trong VS Code
- Lab 08: Thêm Microsoft Learn MCP server làm grounding cho agent
- Lab 09: Setup MCP registry + Registry-only policy
- Lab 10: Build MCP server đơn giản với TypeScript
