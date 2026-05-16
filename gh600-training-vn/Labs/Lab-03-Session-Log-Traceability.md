# LAB 03 — SESSION LOG & TRACEABILITY ARTIFACT

> **Mục tiêu lab:** Khám phá cách GitHub Coding Agent log session, attribute commits, và sản xuất inspectable artifacts. Đây là nền tảng cho traceability requirement của kỳ thi.

**Thời lượng:** 60–75 phút
**Tuần:** 1
**Skill:** Nền tảng — Traceability & Audit

---

## 1. Prerequisites

- [ ] Lab 01 & 02 đã xong
- [ ] Repo `gh600-lab-test` available
- [ ] Copilot Pro plan (cần Coding Agent cloud)
- [ ] Hiểu cơ bản về GitHub Actions

---

## 2. Bước 1: Enable Copilot Coding Agent cho repo

### 2.1. Vào Settings của repo

Repo `gh600-lab-test`:
- Settings → Code & automation → Copilot

(Nếu không thấy menu Copilot, tài khoản chưa có quyền hoặc plan chưa active.)

### 2.2. Enable Cloud Agent

- Copilot → Cloud agent → **Enable**
- Có thể yêu cầu reload page

### 2.3. Verify

Quay lại trang repo, vào tab Issues. Khi tạo issue mới, sẽ có option "Assign to Copilot".

---

## 3. Bước 2: Giao Issue đầu tiên cho Copilot Cloud Agent

### 3.1. Tạo issue

Tạo issue mới trên `gh600-lab-test`:

**Title:** Add input validation to calculator functions

**Body:**
```markdown
The calculator functions in src/calculator.js don't validate inputs.

Requirements:
- All inputs must be numbers (use typeof check)
- Throw TypeError with descriptive message for non-numbers
- Add tests for the new validation behavior
- Maintain backward compatibility for valid number inputs

Acceptance:
- All existing tests still pass
- 6+ new tests for invalid inputs
- README updated with new error behaviors
```

### 3.2. Assign cho Copilot

Bên phải issue panel:
- **Assignees** → click gear → search "Copilot" → assign

Hoặc trong issue body, gõ:
```
@copilot please implement this
```

### 3.3. Quan sát

Sau vài giây, sẽ thấy:
- Copilot comment vào issue: "I'll work on this..."
- Một workflow run khởi tạo (tab Actions)
- Sau 1-5 phút, một PR mới được tạo từ branch `copilot/...`

---

## 4. Bước 3: Theo dõi Session Log

### 4.1. Mở session log

Cách 1: Vào PR mới tạo bởi Copilot
- Comment đầu tiên thường có link "View session"
- Click vào link

Cách 2: Vào Actions tab
- Tìm workflow run gần đây nhất do Copilot tạo
- Click vào job

### 4.2. Phân tích session log

Quan sát các phần trong session log:

**Section 1: Setup**
- Runner info (Ubuntu version, GitHub-hosted)
- Checkout code
- Setup steps (nếu có file `copilot-setup-steps.yml`)

**Section 2: Plan**
- Initial plan tạo bởi agent
- Files identified to change
- Approach proposed

**Section 3: Tool calls**
- Mỗi tool call có:
  - Tool name (e.g., `read_file`, `write_file`, `run_terminal`)
  - Arguments
  - Result/output
- Đếm số tool call

**Section 4: Output**
- Files modified
- Tests run
- PR description generated

### 4.3. Tạo screenshot lưu lại

Save một số screenshots vào folder `evidence/lab-03/`:
- `01-issue-assigned.png` — issue có assignee Copilot
- `02-pr-created.png` — PR tự động tạo
- `03-session-log.png` — session log đầy đủ
- `04-tool-calls.png` — chi tiết tool calls

---

## 5. Bước 4: Inspect PR mà Copilot tạo

### 5.1. Mở PR

Click vào PR mà Copilot vừa tạo.

### 5.2. Quan sát các phần

**PR Description:**
- Có structured? (Summary, Changes, Testing)
- Có reference issue gốc? (e.g., "Closes #1")
- Có session log link không?

**Commits:**
- Author của commit là gì? (`copilot-swe-agent[bot]`)
- Có Co-authored-by trailer không?
- Số commits

**Files changed:**
- Files modified đúng scope không?
- Test added?
- Doc updated?

**Comments:**
- Copilot có comment giải thích quyết định không?
- Có warning về firewall block không?

### 5.3. Ghi nhận attribution

Mở 1 commit của Copilot, click "Browse files". Xem commit metadata:

```
Author: Copilot <198982749+Copilot@users.noreply.github.com>
Co-authored-by: ...
```

→ Đây là cách GitHub attribute commit cho agent.

---

## 6. Bước 5: Tải Workflow Artifact

### 6.1. Vào Actions tab

- Repo → Actions
- Tìm workflow run của Copilot session
- Click vào run

### 6.2. Tìm Artifacts section

Cuối trang workflow run, có section "Artifacts" (nếu workflow upload):
- Tên artifact (e.g., `copilot-session-logs`)
- Size
- Download button

### 6.3. Tải về và unzip

```bash
cd ~
mkdir -p gh600-lab-test/evidence/lab-03/artifacts
cd gh600-lab-test/evidence/lab-03/artifacts
# Move zip về đây, unzip
unzip artifact.zip
ls -la
```

Quan sát structure:
```
artifact/
├── plan.json
├── execution.log
├── tool-calls.jsonl
└── output.json
```

---

## 7. Bước 6: Đọc và phân tích log

### 7.1. plan.json

Mở file plan.json:

```json
{
  "task_id": "...",
  "goal": "Add input validation...",
  "steps": [
    {
      "id": 1,
      "action": "Read src/calculator.js to understand current implementation",
      "tool": "read_file"
    },
    {
      "id": 2,
      "action": "Modify each function to add typeof checks",
      "tool": "write_file"
    },
    ...
  ]
}
```

### 7.2. tool-calls.jsonl (line per call)

```jsonl
{"timestamp": "...", "tool": "read_file", "args": {"path": "src/calculator.js"}, "result_size": 234}
{"timestamp": "...", "tool": "write_file", "args": {"path": "src/calculator.js", "lines": 50}, "status": "ok"}
{"timestamp": "...", "tool": "run_terminal", "args": {"cmd": "npm test"}, "exit_code": 0}
```

### 7.3. Đếm số metric

Tính ra:
- Tổng số tool call
- Số read vs write
- Có lỗi nào không?
- Thời gian execution

Ghi vào `evidence/lab-03/metrics.md`.

---

## 8. Bước 7: Setup custom artifact upload

### 8.1. Tạo workflow

File `.github/workflows/agent-trace.yml`:

```yaml
name: Agent Trace Upload

on:
  workflow_run:
    workflows: ["*"]
    types: [completed]

jobs:
  upload-trace:
    if: github.event.workflow_run.actor.login == 'copilot-swe-agent[bot]'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Generate trace summary
        run: |
          mkdir -p trace
          echo "Workflow: ${{ github.event.workflow_run.name }}" > trace/summary.txt
          echo "Actor: ${{ github.event.workflow_run.actor.login }}" >> trace/summary.txt
          echo "Created: ${{ github.event.workflow_run.created_at }}" >> trace/summary.txt
          echo "Conclusion: ${{ github.event.workflow_run.conclusion }}" >> trace/summary.txt
          echo "URL: ${{ github.event.workflow_run.html_url }}" >> trace/summary.txt
      
      - name: Upload trace
        uses: actions/upload-artifact@v4
        with:
          name: agent-trace-${{ github.event.workflow_run.id }}
          path: trace/
          retention-days: 90
```

Commit:
```bash
git add .github/workflows/agent-trace.yml
git commit -m "Add agent trace workflow"
git push
```

### 8.2. Trigger lần nữa

Tạo issue mới giao cho Copilot. Sau khi xong, kiểm tra Actions:
- Workflow `Agent Trace Upload` đã chạy?
- Có artifact mới?

---

## 9. Bước 8: Verify Branch Protection (early intro)

> Đây là preview cho lab 05.

### 9.1. Enable branch protection

Repo Settings → Branches → Add rule cho `main`:
- ☑ Require a pull request before merging
- ☑ Require approvals: 1
- ☑ Dismiss stale pull request approvals when new commits are pushed

### 9.2. Verify

Cố push trực tiếp:
```bash
echo "test" >> README.md
git add .
git commit -m "Direct push test"
git push origin main
```

Phải BỊ CHẶN với message kiểu:
```
remote: error: GH006: Protected branch update failed for refs/heads/main.
```

→ Branch protection hoạt động. Copilot cũng không thể bypass.

---

## 10. Validation Checklist

- [ ] Copilot Cloud Agent enabled
- [ ] Issue đầu tiên đã assign cho Copilot và PR tự tạo
- [ ] Đã xem session log đầy đủ
- [ ] Đã đếm tool calls và lưu vào metrics.md
- [ ] PR có author attribution `copilot-swe-agent[bot]`
- [ ] Artifact đã tải về và inspect (plan.json, tool-calls.jsonl)
- [ ] Custom workflow upload trace đã setup
- [ ] Branch protection hoạt động (direct push bị chặn)
- [ ] Evidence folder có ít nhất 4 screenshots

---

## 11. Troubleshooting

### Problem: Không assign được Copilot vào issue

**Cause 1:** Plan không support (Free plan).
**Fix:** Upgrade lên Copilot Pro hoặc Business.

**Cause 2:** Cloud Agent chưa enable cho repo.
**Fix:** Settings → Copilot → Cloud agent → Enable.

**Cause 3:** Org policy disable Cloud Agent.
**Fix:** Liên hệ org admin.

### Problem: Copilot không tạo PR sau khi assign

**Có thể:**
- Issue quá vague → agent không có direction. Fix: rewrite issue rõ ràng hơn.
- Agent hit rate limit. Đợi vài phút.
- Setup steps fail. Check Actions tab.

### Problem: Workflow `agent-trace.yml` không trigger

**Có thể:** Filter `workflows: ["*"]` không match. Thử:
```yaml
on:
  workflow_run:
    workflows: ["Copilot agent"]
    types: [completed]
```

---

## 12. Câu hỏi suy ngẫm

1. Trong session log, phần nào quan trọng nhất cho audit?
2. Nếu 3 tháng sau PR này bị nghi gây bug production, làm sao trace nguồn?
3. Attribution `copilot-swe-agent[bot]` giúp ích gì cho compliance?
4. Liệt kê 5 thứ một auditor cần thấy trong artifact của một agent action.

---

## 13. Tài nguyên

- [Tracking GitHub Copilot's sessions](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/track-sessions)
- [About Copilot Cloud Agent](https://docs.github.com/en/copilot/concepts/agents/cloud-agent)
- [GitHub Actions artifact upload](https://docs.github.com/en/actions/using-workflows/storing-workflow-data-as-artifacts)

---

**Next:** Tuần 2 — Lab 04: Tạo custom agent đầu tiên với structured plan output.
