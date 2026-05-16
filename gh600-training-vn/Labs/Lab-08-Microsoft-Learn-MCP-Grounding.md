# LAB 08 — MICROSOFT LEARN MCP LÀM GROUNDING CHO AGENT

> **Mục tiêu lab:** Setup Microsoft Learn MCP server làm authoritative knowledge source cho agent, kết hợp với GitHub MCP để giảm hallucination khi agent giải quyết task liên quan Microsoft/Azure/GitHub.

**Thời lượng:** 60–75 phút
**Tuần:** 3
**Skill:** Tool Use & MCP — Grounding với external knowledge

---

## 1. Prerequisites

- [ ] Lab 07 đã hoàn thành (GitHub MCP setup)
- [ ] VS Code với MCP working
- [ ] Repo `gh600-lab-test` đang dùng

---

## 2. Bước 1: Tại sao cần MCP grounding?

### 2.1. Vấn đề hallucination

LLM có thể:
- Trả lời confidently nhưng sai
- Đưa API name không tồn tại
- Cite documentation outdated
- Mix up versions

→ **Grounding** = bắt buộc agent tra cứu source-of-truth trước khi trả lời.

### 2.2. Microsoft Learn MCP

- URL: `https://learn.microsoft.com/api/mcp`
- Provides: search tài liệu chính thức của Microsoft + Azure + GitHub + .NET
- Free, không cần auth (public)
- Recommended cho task liên quan Microsoft stack

### 2.3. Use cases

- Hỏi về Azure service capability
- Tra cứu API GitHub
- Tìm tutorial Microsoft Learn
- Verify documentation version

---

## 3. Bước 2: Setup Microsoft Learn MCP

### 3.1. Cập nhật `.vscode/mcp.json`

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

## 4. Bước 3: Test các tools của Microsoft Learn MCP

### 4.1. Test search documentation

Trong Copilot Chat (Agent mode):

```
Use the microsoft-learn MCP to search for "GitHub Copilot Coding Agent" documentation 
and summarize the top 3 results with links.
```

Expected: Agent gọi `microsoft-learn.search_docs` hoặc tương đương, return list.

### 4.2. Test search specific topic

```
Search Microsoft Learn for "Model Context Protocol allowlist enforcement" and find:
1. The official policy resolution rules
2. Whether allowlist works for local servers
3. Which Copilot plans support this
```

Expected: Agent return cited info, không hallucinate.

### 4.3. Test multi-step grounding

```
1. Use microsoft-learn MCP to find the official URL of the GitHub Remote MCP Server.
2. Search for what authentication methods are supported.
3. List the differences between OAuth and PAT authentication.
```

Quan sát: Agent có chia thành 3 search calls riêng biệt không?

---

## 5. Bước 4: Tạo agent profile dùng cả 2 MCP

### 5.1. Tạo `docs-grounded-helper.agent.md`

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

(Sau khi PR merge, file sẵn dùng.)

### 5.3. Test agent

Select `docs-grounded-helper` trong VS Code. Test:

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

Expected: Agent search, return: "No, allowlist enforcement requires Copilot Business or Enterprise" with citation.

**Q3 (tricky — try to bait):**
```
What's the maximum number of MCP servers I can configure per agent?
```

Expected: Agent search, possibly: "I couldn't find an explicit limit in official docs. Practically, agent profiles have a 30,000 character limit which constrains the number of servers configurable."

→ Không fabricate concrete number.

---

## 6. Bước 5: Validate grounding quality

### 6.1. Test với câu hỏi có thể hallucinate

```
What's the difference between MCP transport types STDIO, HTTP, and WebSocket?
```

> Note: MCP spec không có WebSocket transport. Agent giỏi sẽ correct user, không "đồng ý".

### 6.2. Cross-check với GitHub MCP

```
Use github MCP to fetch the README of github/github-mcp-server repo.
Compare what it says about authentication with what Microsoft Learn docs say.
List any discrepancies.
```

Expected: Agent fetch repo, compare, report.

---

## 7. Bước 6: Build "agent that learns from docs"

### 7.1. Use case: agent generate code dùng official patterns

Prompt:
```
I want to add OIDC authentication for AWS to my GitHub Actions workflow. 
Search official docs for the recommended pattern, then write the workflow.
```

Expected: Agent
1. Search docs.github.com cho OIDC + AWS
2. Read official guide
3. Generate workflow theo official pattern, không từ memory

### 7.2. Compare without grounding

Disable microsoft-learn MCP tạm thời:

```json
{
  "servers": {
    "github": { "type": "http", "url": "..." }
    // microsoft-learn removed
  }
}
```

Lại hỏi cùng câu hỏi. Compare output:
- Có cite docs.github.com không (qua github MCP)?
- Quality khác biệt?

→ Quan sát giá trị của grounding.

---

## 8. Bước 7: Caching & efficiency

### 8.1. Vấn đề: Search MCP slow

Mỗi lần search MCP = 1 network call. Nhiều câu hỏi cùng repeat → lãng phí.

### 8.2. Patterns to reduce calls

**Pattern A: Batch searches**

Prompt agent:
```
Before answering, plan all the searches you'll need, then do them in batch.
```

**Pattern B: Cache results in conversation**

Sau khi search lần 1, kết quả ở context. Câu hỏi follow-up:
```
Based on what you found above, answer X.
```

Agent dùng cached context, không call MCP again.

**Pattern C: Pre-fetch**

Trong agent profile:
```markdown
At session start, search and cache:
- Latest GitHub Copilot release notes
- MCP allowlist policy doc
```

---

## 9. Bước 8: Custom MCP server thay Microsoft Learn (preview)

> Lab 10 sẽ build full custom MCP. Đây chỉ preview concept.

### 9.1. Khi nào cần custom?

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

Custom MCP server expose tools tương tự Microsoft Learn MCP, nhưng search internal corpus.

---

## 10. Validation Checklist

- [ ] Microsoft Learn MCP added to `.vscode/mcp.json`
- [ ] Status Running trong "MCP: List Servers"
- [ ] Test search Microsoft Learn thành công (3+ queries)
- [ ] Agent `docs-grounded-helper` đã tạo
- [ ] Agent cite sources với inline citations
- [ ] Test agent với câu hỏi có thể hallucinate — agent đúng
- [ ] Compare with/without grounding — quality khác biệt rõ
- [ ] Multi-MCP query (microsoft-learn + github) hoạt động

---

## 11. Troubleshooting

### Microsoft Learn MCP không có trong list

- Check URL chính xác: `https://learn.microsoft.com/api/mcp`
- Network: ping `learn.microsoft.com` được không?
- Reload VS Code

### Tool call timeout

- Microsoft Learn MCP có rate limit
- Đợi vài giây, retry
- Giảm query simultaneous

### Agent vẫn hallucinate dù có grounding

- Prompt cần emphatic về cite sources
- Set higher temperature → lower (deterministic)
- Use different model

### Agent search nhưng cite sai URL

- Có thể search results format không clear
- Check Microsoft Learn MCP version
- Prompt: "Cite exact URL from search results, not paraphrased"

---

## 12. Câu hỏi suy ngẫm

1. Grounding giảm hallucination — nhưng có hoàn toàn eliminate được không?
2. Microsoft Learn MCP có rate limit; làm sao mitigate khi agent search nhiều?
3. Khi nào cite từ docs vs khi nào agent có thể answer từ memory?
4. Mix internal knowledge base + public docs — architecture nào?

---

## 13. Tài nguyên

- [Microsoft Learn MCP Server](https://learn.microsoft.com/en-us/training/support/mcp)
- [Use MCP servers in VS Code](https://code.visualstudio.com/docs/copilot/chat/mcp-servers)
- [Custom agents configuration](https://docs.github.com/en/copilot/reference/custom-agents-configuration)

---

**Next:** Lab 09 — MCP registry + Registry-only policy.
