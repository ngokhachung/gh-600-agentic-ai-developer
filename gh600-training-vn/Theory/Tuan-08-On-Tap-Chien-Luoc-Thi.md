# TUẦN 8 — ÔN TẬP TỔNG HỢP & CHIẾN LƯỢC THI

> **Mục tiêu tuần 8:** Tổng hợp toàn bộ kiến thức 7 tuần, làm practice questions, làm quen exam sandbox, và chiến lược thi.

**Thời lượng:** ~10 giờ ôn + 1 buổi thi
**Liên quan đến nhóm kỹ năng thi:** Tổng hợp tất cả 6 skill nhóm

---

## 1. Cheat Sheet — Tổng hợp toàn bộ kỳ thi

### 1.1. 6 nhóm kỹ năng & trọng số

| # | Nhóm kỹ năng | Trọng số | Tuần học |
|---|---|---|---|
| 1 | Prepare agent architecture and SDLC processes | 15–20% | T2 |
| 2 | Implement tool use and environment interaction | **20–25%** ⭐ | T3–T4 |
| 3 | Manage memory, state, and execution | 10–15% | T5A |
| 4 | Perform evaluation, error analysis, and tuning | 15–20% | T5B |
| 5 | Orchestrate multi-agent coordination | 15–20% | T6 |
| 6 | Implement guardrails and accountability | 10–15% | T7 |

### 1.2. Core concepts cheat sheet

| Concept | 1-liner |
|---|---|
| **Plan → Act → Evaluate** | Vòng lặp chuẩn của mọi agent |
| **System of record** | GitHub lưu trữ chính thức |
| **Control plane** | GitHub là nơi config rules |
| **Contributor model** | Đối xử với agent như junior dev |
| **Least-privilege** | Quyền tối thiểu cần thiết |
| **Right-sizing autonomy** | Approval theo risk, không universal |
| **Defense in depth** | Nhiều layer bảo vệ, không 1 cái duy nhất |
| **Inspectable artifact** | Output có thể audit |
| **Traceability** | Mọi action có audit trail |
| **MCP allowlist** | Org/Enterprise level, Copilot Business/Enterprise |
| **Agent firewall** | Network egress control, không cover MCP |

### 1.3. URL & Identifiers cần nhớ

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
| Exam beta discount code | `GH600Flanders` (đến 31/05/2026) |
| Exam sandbox | `aka.ms/examdemo` |

---

## 2. Memorize: 30 quy tắc kim chỉ nam

### Architecture & SDLC

1. Định nghĩa I/O/success criteria TRƯỚC khi triển khai agent.
2. Tách biệt Planning → Reasoning → Action.
3. Validate plan TRƯỚC khi cho phép execute.
4. Agent profile ở `.github/agents/<name>.agent.md` với YAML frontmatter.
5. `tools: []` = disable all; omit `tools` = use default tools.

### Tool Use & MCP

6. MCP server có 3 loại: STDIO/Local, HTTP, SSE (deprecated).
7. GitHub Remote MCP cần OAuth (recommended) hoặc PAT.
8. MCP allowlist enforcement chỉ available cho Copilot **Business/Enterprise**.
9. `Registry only` policy > `Allow all` policy (restrictive wins).
10. Enterprise policy override Organization policy.

### Environment & CI

11. Firewall chỉ cover **agent Bash processes** in **Actions appliance**. KHÔNG cover MCP, setup steps.
12. Self-hosted runner = firewall built-in KHÔNG hoạt động.
13. Setup steps file ở `.github/workflows/copilot-setup-steps.yml` — KHÔNG có firewall.
14. `GITHUB_TOKEN` permissions: least-privilege, không dùng `write-all`.
15. Custom agent firewall: dùng `*_ADDITIONS` (cộng) hoặc base name (replace).

### Memory & State

16. 3 loại memory: short-term, long-term, external.
17. Memory phải có expiration + pruning rules.
18. Drift detection: re-check goal, plan diff, validation gate.
19. Cross-environment state: artifacts, repo commit, KV store, MCP resources.
20. Stale context → CAS/versioning + TTL.

### Evaluation & Tuning

21. Success criteria phải define TRƯỚC, không sau.
22. Cần CẢ quantitative + qualitative signals.
23. CodeQL, Dependabot, secret scanning = automated evaluation signals.
24. 6 root causes: reasoning error, tool misuse, context issue, environment, plan-exec gap, external.
25. Tune trên 5 trục: instructions, workflows, constraints, memory, tool access.

### Multi-agent

26. 5 patterns: Sequential, Parallel Fan-out, Supervisor-Worker, Hub-Spoke, Iterative.
27. Isolation: branch, worktree, container, permission.
28. Conflict resolution: low → auto, medium → supervisor, high → human.

### Guardrails

29. 4 autonomy levels: Suggest, Human-in-loop, Human-on-loop, Full auto.
30. Defense in depth: ≥ 3 layers cho production. Không bao giờ 1 layer.

---

## 3. 20 câu hỏi mẫu (Practice)

### Q1
**Bạn cần triển khai một agent để review PR. Action nào sau đây là anti-pattern?**

A. Agent comment các issues tìm thấy
B. Agent post structured findings vào PR
C. Agent merge PR sau khi không tìm thấy issue
D. Agent đề xuất sửa code

→ **Đáp án: C.** Agent KHÔNG nên có quyền merge — vi phạm contributor model + irreversible action.

---

### Q2
**Khi cấu hình custom agent, `tools: []` nghĩa là gì?**

A. Agent dùng tất cả default tools
B. Agent không có tool nào (disabled)
C. Agent chỉ dùng MCP tools
D. Cấu hình invalid, agent không khởi động

→ **Đáp án: B.** `tools: []` = disable all. Omit `tools` mới = use default.

---

### Q3
**MCP allowlist enforcement available cho plan nào?**

A. Copilot Individual + Business + Enterprise
B. Chỉ Copilot Enterprise
C. Copilot Business + Enterprise
D. Tất cả plan miễn phí

→ **Đáp án: C.** Business + Enterprise.

---

### Q4
**Agent firewall của GitHub Copilot Coding Agent KHÔNG cover điều nào sau đây?**

A. Network call từ agent Bash tool
B. MCP server connection
C. HTTPS request từ agent action
D. Package download

→ **Đáp án: B.** Firewall không cover MCP servers — cần MCP allowlist riêng.

---

### Q5
**Self-hosted runner + Copilot Coding Agent — phải làm gì với firewall?**

A. Giữ firewall, nó tự tương thích
B. Disable firewall (không tương thích) + implement network control khác
C. Force-enable firewall qua env var
D. Không thể dùng self-hosted với Coding Agent

→ **Đáp án: B.** Firewall không compatible với self-hosted. Phải disable + dùng network control ở perimeter (Azure private networking, proxy, etc.).

---

### Q6
**Best practice cho `GITHUB_TOKEN` permissions trong agent workflow?**

A. `permissions: write-all` cho an toàn
B. Set ở org level = `read`, từng workflow nâng cấp theo nhu cầu
C. Để default GitHub Actions
D. Disable permissions

→ **Đáp án: B.** Least-privilege, default read, nâng cấp khi cần.

---

### Q7
**Memory expiration rule giúp giải quyết vấn đề gì?**

A. Context bloat & stale context
B. Tăng tốc độ network
C. Giảm cost storage
D. Cả A và C

→ **Đáp án: D.** Cả 2 — main lý do là context bloat & stale, kèm cost.

---

### Q8
**Drift detection cho long-running agent: phương pháp nào HIỆU QUẢ NHẤT?**

A. Tăng context window
B. Re-check goal mỗi N step + plan diff + validation gate
C. Restart agent định kỳ
D. Cho agent quyền lớn hơn

→ **Đáp án: B.**

---

### Q9
**Đánh giá agent generating UI bằng tool nào KHÔNG phù hợp?**

A. Lint pass rate
B. Test coverage
C. Screenshot diff + human review
D. Lighthouse performance score

→ **Đáp án: A.** Lint không đánh giá UX/visual.

---

### Q10
**Khi multi-agent có file overlap conflict mức MEDIUM, nên xử lý thế nào?**

A. Auto-resolve last-write-wins
B. Pause all + human approve
C. Escalate to supervisor agent re-plan
D. Ignore và merge

→ **Đáp án: C.** Medium → supervisor. Low → auto. High → human.

---

### Q11
**Retire agent đúng cách:**

A. Delete agent profile ngay
B. Set `deprecated: true` + archive + migrate task + preserve logs
C. Disable nhưng giữ profile vĩnh viễn
D. Replace bằng agent khác cùng tên

→ **Đáp án: B.**

---

### Q12
**4 mức autonomy theo thứ tự TĂNG DẦN tự chủ:**

A. Suggest → Auto → Human-on → Human-in
B. Suggest → Human-in-loop → Human-on-loop → Full auto
C. Human-in → Human-on → Auto → Suggest
D. Full auto → Human-on → Human-in → Suggest

→ **Đáp án: B.**

---

### Q13
**Action nào BẮT BUỘC có human-in-the-loop?**

A. Format code
B. Fix typo trong docs
C. Production database migration
D. Update internal docs

→ **Đáp án: C.** Irreversible + compliance.

---

### Q14
**OIDC vs Personal Access Token cho cloud provider auth:**

A. PAT classic luôn tốt hơn
B. OIDC: short-lived, auto-rotate, không cần secret in repo
C. Cả 2 tương đương
D. OIDC chỉ cho AWS

→ **Đáp án: B.**

---

### Q15
**Required reviewer trong CODEOWNERS bypass được không?**

A. Có, repo admin luôn bypass
B. Không, nếu branch protection enforced với "Include administrators"
C. Có với bot user
D. Có nếu CODEOWNERS file invalid

→ **Đáp án: B.** Nếu set "Include administrators", admin cũng phải qua CODEOWNERS.

---

### Q16
**Secret scanning push protection làm gì?**

A. Chỉ detect sau khi push
B. Block push real-time khi detect secret
C. Cleanup git history
D. Encrypt secrets in repo

→ **Đáp án: B.**

---

### Q17
**MCP server có tools `{"github": {...}, "playwright": {...}}` — agent reference tool `search_code` của github như thế nào?**

A. `search_code`
B. `github.search_code`
C. `github::search_code`
D. `mcp/github/search_code`

→ **Đáp án: B.** Namespace `<server>.<tool>`.

---

### Q18
**Setup steps file có firewall không?**

A. Có, cùng firewall như agent
B. Không, chạy không có firewall
C. Có firewall riêng strict hơn
D. Tùy config

→ **Đáp án: B.** Setup steps chạy ngoài firewall context.

---

### Q19
**Khi agent fail repeatedly với cùng task, BƯỚC ĐẦU TIÊN của root cause analysis?**

A. Restart agent với model khác
B. Read full error message + workflow log từ đầu đến cuối
C. Add more permissions
D. Tăng retry count

→ **Đáp án: B.** Đừng skip, đọc kỹ trước.

---

### Q20
**Pattern "Planner-Executor" có lợi ích chính gì?**

A. Tăng tốc
B. Plan có thể review/validate trước action; permissions tách biệt
C. Giảm cost token
D. Đơn giản hóa setup

→ **Đáp án: B.**

---

## 4. Exam Sandbox & Format

### 4.1. Truy cập

- URL: **aka.ms/examdemo**
- Không tốn phí, không tính giờ
- Familiarize với question types

### 4.2. Question types thường gặp

| Type | Mô tả | Strategy |
|---|---|---|
| **Single answer multiple choice** | 4-5 options, chọn 1 | Loại trừ trước |
| **Multiple answer** | Chọn N trong K options | Mỗi option đánh giá độc lập |
| **Drag and drop / Order** | Sắp xếp thứ tự | Hiểu workflow |
| **Yes/No series** | Series Yes/No statements | Mỗi statement độc lập |
| **Case study** | Đoạn dài + nhiều câu hỏi | Đọc câu hỏi trước, scan case |
| **Hot area** | Click vùng UI | Hiểu UI GitHub/VS Code |
| **Build list** | Chọn + sắp xếp | Loại bỏ options sai trước |

### 4.3. Time management (100 phút, dự kiến 40-60 câu)

- Phase 1 (60-70 phút): Trả lời mọi câu, đánh dấu (mark) câu không chắc
- Phase 2 (15-20 phút): Review câu marked
- Phase 3 (10 phút): Final check
- Đừng kẹt > 2 phút 1 câu

---

## 5. Strategy & Mẹo làm bài

### 5.1. Keyword decoding

| Keyword | Ý nghĩa |
|---|---|
| **MOST** | Có thể nhiều options đúng, chọn cái BEST |
| **LEAST** | Cái ÍT NHẤT (chú ý đảo logic) |
| **FIRST** | Bước đầu tiên (trước mọi setup khác) |
| **PRIMARY** | Mục đích chính (không phải side benefit) |
| **CANNOT / NEVER** | Loại đáp án "có thể" |
| **MUST** | Strict requirement, không optional |
| **SHOULD** | Best practice, có thể có exception |

### 5.2. Pattern nhận diện đáp án SAI

Đáp án nào có các từ sau thường SAI:
- "Always", "Never" → quá tuyệt đối
- "Disable all security" → vi phạm best practice
- "Full admin permission" → vi phạm least-privilege
- "Skip review" → vi phạm contributor model
- "Force push to main" → vi phạm branch protection
- "Trust external input" → vulnerability prompt injection

### 5.3. Pattern nhận diện đáp án ĐÚNG

- "Validate before action"
- "Least-privilege"
- "Define before implement"
- "Defense in depth"
- "Right-size approval based on risk"
- "Audit trail / traceability"
- "Inspectable artifact"

### 5.4. Khi không chắc

1. **Loại trừ:** Loại ≥ 2 options sai chắc chắn → còn 2 options
2. **Mức độ tuyệt đối:** Loại "always/never" trước
3. **Best practice GitHub:** Chọn option giống doc nhất
4. **Common sense:** Option nào audit/safe hơn thường đúng
5. **Mark & move on:** Đánh dấu, quay lại sau

---

## 6. Day-of-exam Checklist

### Trước 24h

- [ ] Đọc lại 30 quy tắc kim chỉ nam ở section 2
- [ ] Làm lại 20 practice questions, hiểu lý do từng đáp án
- [ ] Trải nghiệm exam sandbox 1 lần nữa
- [ ] Test thiết bị: webcam, mic, internet
- [ ] Chuẩn bị ID (CCCD/Passport) — phải khớp tên đăng ký
- [ ] Đảm bảo phòng yên tĩnh, bàn sạch (không vật dụng cấm)
- [ ] Sleep early

### Sáng ngày thi

- [ ] Ăn sáng nhẹ
- [ ] Đi vệ sinh trước thi (online proctored không cho break)
- [ ] Tắt thông báo, đóng app khác
- [ ] Đăng nhập exam portal 15 phút sớm
- [ ] Verify ID
- [ ] Hít thở sâu

### Trong khi thi

- [ ] **Đọc kỹ câu hỏi**, không skim
- [ ] **Chú ý keyword** (MOST, LEAST, FIRST)
- [ ] **Đừng kẹt** > 2 phút 1 câu — mark & next
- [ ] **Review câu marked** ở phase 2
- [ ] **Đừng đổi đáp án** ở phase 3 trừ khi 100% chắc

### Sau khi thi

- [ ] Beta exam: kết quả ~8 tuần sau khi beta kết thúc
- [ ] Lưu confirmation email
- [ ] Nếu pass: link badge vào LinkedIn, update Microsoft Learn profile
- [ ] Nếu fail: review weak areas, retake sau 24h

---

## 7. Tổng hợp tài nguyên cuối

### Bắt buộc

1. [Study Guide GH-600 chính thức](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/gh-600)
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

### Sandbox & Practice

12. [Exam sandbox](https://aka.ms/examdemo)
13. [GitHub Learn certification hub](https://learn.github.com/certification/AGENTIC)
14. [Community-built GH cert prep repo](https://github.com/timothywarner-org/copilot-cert-prep) (tham khảo từ GH-300)

---

## 8. Final words

Chứng chỉ GH-600 không chỉ test knowledge — nó test **thinking patterns**:
- Liệu bạn có **right-size** decisions theo risk?
- Liệu bạn có **defense in depth** thay vì 1 layer?
- Liệu bạn có biết khi nào **trust** agent, khi nào **gate** human?
- Liệu bạn có audit-mind không, hay chỉ "make it work"?

Khi đứng trước câu hỏi khó, hãy hỏi bản thân:
> "Nếu thật sự production, lựa chọn nào audit-able, safe, và scale được?"

Câu trả lời thường là **đáp án đúng**.

Chúc Mr. Hùng thi tốt! 🚀
