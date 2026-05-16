# TUẦN 1 — NỀN TẢNG GITHUB COPILOT & AGENTIC AI

> **Mục tiêu tuần 1:** Xây dựng tư duy nền tảng về agentic AI, phân biệt rõ agent với assistant, hiểu chu trình `plan → act → evaluate`, và vai trò của GitHub như **system of record + control plane** cho agent workflows.

**Thời lượng:** 10 giờ (6h lý thuyết + 4h thực hành quan sát)
**Liên quan đến nhóm kỹ năng thi:** Nền tảng chung — phục vụ tất cả 6 nhóm
**Module Microsoft Learn chính:** [Foundations of Agentic AI in GitHub](https://learn.microsoft.com/en-us/training/modules/foundations-agentic-ai/)

---

## 1. Agentic AI là gì?

### 1.1. Định nghĩa

**Agentic AI** là loại AI có khả năng **chủ động** lên kế hoạch, thực thi hành động, đánh giá kết quả, và tự điều chỉnh — thay vì chỉ phản hồi thụ động theo từng câu hỏi.

Trong bối cảnh phát triển phần mềm:
- Một **AI assistant** (như Copilot autocomplete trước đây) gợi ý code dựa trên context hiện tại — developer ra quyết định cuối cùng.
- Một **AI agent** (như Copilot Coding Agent / Agent Mode) nhận một **mục tiêu** (issue, task), tự phân rã thành các bước, gọi tools, sửa file, chạy test, mở pull request — developer trở thành người **giám sát + phê duyệt**.

### 1.2. Phân biệt Assistant vs Agent

| Tiêu chí | AI Assistant | AI Agent |
|---|---|---|
| **Đầu vào** | Một câu hỏi/đoạn code | Một mục tiêu/task |
| **Phạm vi hành động** | Trả lời, gợi ý | Thực thi multi-step, gọi tools |
| **Quyền truy cập** | Read context | Read + Write (code, PR, branch) |
| **Tự chủ** | Thấp — mỗi tương tác là 1 turn | Cao — chạy nhiều turn liên tiếp |
| **Vai trò developer** | Người chỉ huy | Người giám sát + reviewer |
| **Đầu ra** | Văn bản, code suggestion | Pull request, commit, artifact |

### 1.3. Ví dụ thực tế

- **Assistant:** "Viết hàm validate email" → Copilot gợi ý code → bạn chấp nhận/từ chối.
- **Agent:** Gán issue "Thêm rate limiting cho API endpoint /login" cho Copilot Coding Agent → agent:
  1. Đọc codebase, tìm middleware hiện tại
  2. Lập plan: thêm middleware mới, viết test, cập nhật docs
  3. Tạo branch, commit code
  4. Chạy test
  5. Mở PR và request review

---

## 2. Chu trình Plan → Act → Evaluate

Đây là **vòng lặp cốt lõi** mọi agent đều tuân theo. Hiểu vòng lặp này là chìa khóa của kỳ thi.

```
┌─────────────────────────────────────────────────────────┐
│                                                         │
│   ┌────────┐      ┌────────┐       ┌──────────┐         │
│   │  PLAN  │ ───▶ │  ACT   │ ────▶ │ EVALUATE │         │
│   └────────┘      └────────┘       └──────────┘         │
│        ▲                                  │             │
│        └──────────────────────────────────┘             │
│             (loop hoặc dừng tùy kết quả)                 │
└─────────────────────────────────────────────────────────┘
```

### 2.1. Giai đoạn PLAN

Agent phân tích mục tiêu, chia thành các bước thực hiện được. Output của phase này là một **structured plan** — bản kế hoạch có cấu trúc, có thể kiểm tra được.

**Đặc điểm của good plan:**
- Có các step rời rạc, đánh số rõ ràng
- Mỗi step có success criteria
- Liệt kê tools/files sẽ dùng
- Đánh dấu các step rủi ro (cần human approval)

### 2.2. Giai đoạn ACT

Agent thực thi từng step trong plan, dùng tools (file editor, bash, MCP server) để tương tác với môi trường.

**Đặc điểm của safe execution:**
- Tools được scope theo least-privilege
- Mỗi action được log lại (traceability)
- Có error handling: retry, rollback, escalate

### 2.3. Giai đoạn EVALUATE

Agent (hoặc một agent khác/human) kiểm tra kết quả: test pass? lint pass? security scan clean?

**Evaluation signals:**
- **Quantitative:** test coverage, scan results, build status
- **Qualitative:** code review comments, human approval

---

## 3. GitHub như System of Record + Control Plane

Đây là **concept quan trọng nhất** trong tuần 1. Câu thi sẽ liên tục quay về ý này.

### 3.1. System of Record nghĩa là gì?

GitHub là nơi **lưu trữ chính thức, có audit log** mọi hành động của agent:
- Commit có **author = agent** (ví dụ `copilot-swe-agent[bot]`)
- Pull request có **session log** đầy đủ
- Artifact (build, scan, test report) được attach vào workflow run
- Branch protection rules ghi rõ ai được merge

→ Khi cần audit/compliance, bạn không cần đào log ở 10 nơi khác nhau. GitHub là **single source of truth**.

### 3.2. Control Plane nghĩa là gì?

GitHub là nơi bạn **cấu hình và kiểm soát** agent behavior:
- Custom agent profile (`.github/agents/*.agent.md`) — định nghĩa hành vi
- Branch protection — chặn agent merge trực tiếp
- CODEOWNERS — bắt buộc reviewer cho file nhạy cảm
- Required status checks — CI/scan phải pass
- Repository rulesets — policy ở mức org/enterprise
- MCP allowlist — agent chỉ được dùng MCP server đã duyệt
- Firewall allowlist — agent chỉ được truy cập domain đã duyệt

→ Mọi guardrail đều configurable từ GitHub UI/API.

### 3.3. Tại sao điều này quan trọng?

Trong câu thi, nếu thấy lựa chọn kiểu:
- "Cấu hình ở một hệ thống bên ngoài GitHub" — thường SAI
- "Cấu hình ở GitHub repository/org settings" — thường ĐÚNG

Lý do: GitHub muốn bạn dùng GitHub là control plane duy nhất, để mọi rule đều được enforce nhất quán + có audit trail.

---

## 4. Trách nhiệm, Rủi ro, Anti-patterns

### 4.1. Trách nhiệm của developer/team với agent

Khi agent làm việc, bạn không hết trách nhiệm — vai trò chuyển sang:

| Trách nhiệm | Mô tả |
|---|---|
| **Define intent** | Viết issue/spec rõ ràng cho agent |
| **Set guardrails** | Cấu hình permissions, allowlist, branch protection |
| **Review output** | Đọc PR, kiểm tra plan, đánh giá code |
| **Maintain quality** | Bảo trì test, security scan, lint rules |
| **Audit** | Định kỳ review session log, artifact |

### 4.2. Rủi ro chính

| Rủi ro | Hậu quả | Giảm thiểu |
|---|---|---|
| **Data exfiltration** | Code/secret leak ra ngoài | Firewall allowlist, secret scanning |
| **Prompt injection** | Agent bị "lừa" thực thi action có hại | MCP allowlist, không trust untrusted input |
| **Over-autonomous action** | Agent merge trực tiếp vào main | Branch protection, required reviewers |
| **Drift** | Agent chạy lâu, lệch khỏi spec ban đầu | Re-validate plan, checkpoint state |
| **Context bloat** | Memory đầy, agent forget mục tiêu | Memory scoping, expiration rules |
| **Tool misuse** | Agent gọi sai tool/sai parameter | Tool permissions, schema validation |

### 4.3. Anti-patterns cần TRÁNH

> 🚫 **Đây là các pattern hay xuất hiện trong câu hỏi "what NOT to do"**

1. **Cho agent thực thi action trước khi plan được duyệt**
   → Mất kiểm soát, khó debug.

2. **Cho agent quyền admin / full access ngay từ đầu**
   → Vi phạm least-privilege. Bắt đầu với quyền tối thiểu, mở rộng theo nhu cầu.

3. **Bỏ qua artifact của agent**
   → Mất traceability. Mọi session phải có log + artifact để review/audit.

4. **Một agent siêu lớn làm mọi việc**
   → Khó debug, khó cô lập lỗi. Tách thành nhiều agent có scope hẹp.

5. **Không có human approval cho irreversible changes**
   → Production deploy, migration, key rotation phải có human gate.

6. **Trust agent output mà không evaluate**
   → Cần automated scan (CodeQL, Dependabot) + human review.

7. **Cho agent persist memory vĩnh viễn không giới hạn**
   → Stale context dẫn tới quyết định sai. Cần expiration + pruning rules.

8. **Tắt firewall agent để "đơn giản hóa"**
   → Mở đường cho data exfiltration. Nên giữ allowlist + thêm domain cụ thể.

---

## 5. Contributor Model áp dụng cho Agent

GitHub khuyến nghị coi agent như một **junior contributor**:

| Junior Dev mới vào team | AI Agent |
|---|---|
| Không được merge trực tiếp vào main | Branch protection chặn |
| Code phải qua PR review | CODEOWNERS yêu cầu reviewer |
| Test phải pass | Required status checks |
| Không có quyền touch production secret | Least-privilege secret scope |
| Có mentor giám sát | Human-in-the-loop cho action rủi ro |
| Tích lũy kinh nghiệm, làm tốt hơn dần | Tune agent từ evaluation results |

Câu hỏi thi hay test: "Cách tốt nhất để onboard agent vào repo?" → Áp dụng contributor model, không phải cho full access ngay.

---

## 6. Traceability — Yêu cầu bắt buộc

Mọi agent action phải có thể **trace** lại được. GitHub cung cấp các cơ chế:

- **Commit metadata:** `Co-authored-by:` cho biết agent nào đã commit
- **PR session log:** mỗi PR có log chi tiết các step agent đã làm
- **Workflow artifact:** lưu plan, log, output làm artifact để download
- **Audit log (Enterprise):** mọi config change được ghi lại
- **Branch history:** không cho phép force-push để giữ history

Khi thiết kế agent, luôn hỏi: "**Nếu PR này có vấn đề sau 3 tháng, tôi có truy được nguồn không?**"

---

## 7. Lưu ý đặc biệt cho kỳ thi GH-600

Tuần 1 cung cấp **ngôn ngữ chung** cho cả kỳ thi. Các thuật ngữ sau sẽ xuất hiện lặp lại:

- **SDLC integration** = đưa agent vào lifecycle code (dev → review → CI → deploy)
- **System of record** = GitHub lưu trữ chính thức
- **Control plane** = GitHub là nơi config rules
- **Plan / Act / Evaluate** = vòng lặp chuẩn
- **Inspectable artifact** = output có thể review (không phải kết quả ẩn)
- **Human-in-the-loop** = human approve trước action rủi ro
- **Contributor model** = đối xử với agent như junior dev
- **Least-privilege** = quyền tối thiểu cần để hoàn thành task
- **Traceability** = mọi action có audit trail

---

## 8. Tài nguyên đọc thêm

### Bắt buộc (đọc kỹ)

1. **Microsoft Learn module:** [Foundations of Agentic AI in GitHub](https://learn.microsoft.com/en-us/training/modules/foundations-agentic-ai/) — 8 units
2. **GitHub Docs:** [About GitHub Copilot Coding Agent](https://docs.github.com/en/copilot/concepts/agents/cloud-agent)
3. **GitHub Docs:** [About custom agents](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-custom-agents)
4. **GitHub Blog:** [New GitHub Certified: Agentic AI Developer](https://techcommunity.microsoft.com/blog/skills-hub-blog/new-github-certified-agentic-ai-developer/4517571)

### Tham khảo

5. **Video:** GitHub YouTube — search "Copilot Coding Agent", "Agent Mode"
6. **Study Guide chính thức:** [GH-600 Study Guide](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/gh-600)

---

## 9. Self-check cuối tuần 1

Trả lời các câu sau (không nhìn tài liệu) trước khi qua tuần 2:

1. Nêu 3 điểm khác biệt cốt lõi giữa AI assistant và AI agent.
2. Mô tả vòng lặp Plan → Act → Evaluate với một ví dụ cụ thể.
3. Vì sao GitHub được gọi là "system of record + control plane" cho agent?
4. Liệt kê 5 anti-patterns khi triển khai agent.
5. Tại sao "contributor model" là cách tốt để onboard agent?
6. Nêu 4 cơ chế traceability mà GitHub cung cấp cho agent action.
7. Trong câu hỏi thi, lựa chọn "cấu hình ở GitHub" vs "cấu hình ở hệ thống ngoài" — cái nào thường đúng? Vì sao?

→ Nếu trả lời được ≥ 6/7 câu, sẵn sàng qua tuần 2.

---

**Lab tuần 1:** 
- Lab 01: Setup môi trường + thử nghiệm GitHub Copilot Agent Mode
- Lab 02: Quan sát chu trình Plan → Act → Evaluate trên repo thật
- Lab 03: Khám phá session log và traceability artifact
