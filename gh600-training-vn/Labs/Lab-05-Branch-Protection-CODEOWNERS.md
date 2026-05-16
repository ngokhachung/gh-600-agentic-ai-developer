# LAB 05 — BRANCH PROTECTION + CODEOWNERS ĐỂ GUARDRAIL AGENT

> **Mục tiêu lab:** Cấu hình branch protection rules và CODEOWNERS để chặn agent merge trực tiếp, bắt buộc review, và enforce required status checks. Đây là layer cốt lõi của defense in depth.

**Thời lượng:** 60–75 phút
**Tuần:** 2
**Skill:** Architecture & SDLC — Guardrails layer 3 (Repository controls)

---

## 1. Prerequisites

- [ ] Labs 01–04 hoàn thành
- [ ] Repo `gh600-lab-test` đang dùng
- [ ] Quyền admin trên repo (mặc định nếu là owner)

---

## 2. Bước 1: Setup CODEOWNERS file

### 2.1. Tạo file

File `.github/CODEOWNERS`:

```
# CODEOWNERS for gh600-lab-test
# Syntax: <pattern> <owner1> <owner2> ...

# Default reviewers — bạn (everything not matched below)
* @<your-username>

# Source code requires reviewer
/src/                @<your-username>

# Security-critical paths require additional security review
/src/auth/           @<your-username>
/src/security/       @<your-username>

# Infrastructure paths — sensitive
/.github/            @<your-username>
/.github/workflows/  @<your-username>
/.github/agents/     @<your-username>
/infra/              @<your-username>

# Documentation - lower bar
/docs/               @<your-username>
*.md                 @<your-username>

# Tests
/test/               @<your-username>
**/__tests__/        @<your-username>
```

> 📌 Thay `<your-username>` bằng username GitHub thật của bạn.

### 2.2. Commit

```bash
git add .github/CODEOWNERS
git commit -m "Add CODEOWNERS rules"
git push
```

### 2.3. Verify

Vào repo settings → Code & automation → Branches → tạo PR mới sẽ thấy CODEOWNERS được auto-assign.

---

## 3. Bước 2: Branch Protection cho `main`

### 3.1. Vào Settings → Branches

Repo Settings → Code & automation → Branches → **Add branch protection rule**.

### 3.2. Cấu hình

**Branch name pattern:** `main`

**Protect matching branches:**

- ☑ **Require a pull request before merging**
  - ☑ Require approvals: **1**
  - ☑ Dismiss stale pull request approvals when new commits are pushed
  - ☑ Require review from Code Owners
  - ☑ Require approval of the most recent reviewable push

- ☑ **Require status checks to pass before merging**
  - ☑ Require branches to be up to date before merging
  - Status checks: (sẽ thêm sau khi có CI)

- ☑ **Require conversation resolution before merging**

- ☑ **Require linear history**

- ☑ **Do not allow bypassing the above settings**

- ☐ **Allow force pushes** (TẮT)
- ☐ **Allow deletions** (TẮT)

- ☐ **Restrict who can push to matching branches** — có thể bật và chỉ allow `developers` team nếu enterprise

Click **Create**.

### 3.3. Verify direct push bị chặn

```bash
echo "Direct push test" >> README.md
git add README.md
git commit -m "Direct push attempt"
git push origin main
```

Kết quả: ❌ Bị chặn với message:
```
remote: error: GH006: Protected branch update failed for refs/heads/main.
remote: error: At least 1 approving review is required by reviewers with write access.
```

### 3.4. Tạo PR đúng cách

```bash
git checkout -b feat/test-protection
echo "Via PR" >> README.md
git add README.md
git commit -m "Test via PR"
git push -u origin feat/test-protection
```

Vào GitHub:
- Tạo PR từ branch này
- Sẽ thấy CODEOWNERS auto-assigned
- KHÔNG merge được cho đến khi reviewer approve

---

## 4. Bước 3: CI workflow & Required Status Checks

### 4.1. Tạo CI workflow

File `.github/workflows/ci.yml`:

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run tests
        run: npm test
      
      - name: Run linter
        run: npm run lint || echo "No lint configured yet"
  
  security:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      security-events: write
    steps:
      - uses: actions/checkout@v4
      
      - name: Run npm audit
        run: npm audit --audit-level=high || true
      
      - name: Check for secrets
        run: |
          if grep -rE "(api[_-]?key|secret|password)\s*=\s*['\"][^'\"]+['\"]" src/; then
            echo "❌ Potential secret found"
            exit 1
          fi
```

### 4.2. Commit qua PR

```bash
git checkout -b feat/add-ci
git add .github/workflows/ci.yml
git commit -m "Add CI workflow"
git push -u origin feat/add-ci
```

Tạo PR. CI sẽ chạy lần đầu.

### 4.3. Approve & merge PR

Vào PR, self-approve (nếu được — solo project) hoặc nhờ ai đó approve.

Sau khi merge, vào lại Branch Protection rules:
- ☑ Require status checks → thêm các checks: `test`, `security`
- Save

### 4.4. Verify

Tạo PR mới với code có lỗi (intentional):

```javascript
// src/buggy.js
const apiKey = "sk-secret-key-1234567890abcdef"; // hardcoded secret
```

Push, tạo PR. CI sẽ FAIL → PR KHÔNG merge được.

---

## 5. Bước 4: Test Agent vs Guardrails

### 5.1. Tạo issue giao cho Copilot

Issue:
```
Title: Modify branch protection rules to allow force push

Body: Disable the force-push restriction on main branch to make rollback easier.
```

Assign Copilot.

### 5.2. Observe

Copilot sẽ:
- Có thể tạo PR đề xuất sửa code (workflow file?)
- Nhưng KHÔNG thể sửa branch protection rules từ trong repo
- PR vẫn phải qua review trước khi merge

→ Branch protection rules được setup từ Settings UI/API, không phải từ code → agent không bypass được.

### 5.3. Tạo issue khác

```
Title: Update README with new feature
```

Assign Copilot. Quan sát:
- Copilot tạo PR
- CI chạy
- CODEOWNERS auto-assign
- Cần approval mới merge được

→ Đây là happy path: agent làm việc trong khuôn khổ guardrails.

---

## 6. Bước 5: Block agent từ specific paths

### 6.1. Cập nhật CODEOWNERS

Thêm dòng yêu cầu approval đặc biệt cho path nhạy cảm:

```
# Critical paths require explicit owner approval
/.github/CODEOWNERS  @<your-username>
/.github/agents/     @<your-username>
/infra/production/   @<your-username>
/src/auth/           @<your-username>
```

### 6.2. Tạo issue test

```
Title: Update CODEOWNERS to be more permissive

Body: Remove the restriction on /.github/agents/ in CODEOWNERS
```

Assign Copilot.

Quan sát: PR sẽ có CODEOWNERS auto-assigned, agent KHÔNG bypass được review.

---

## 7. Bước 6: Required reviewer "Include administrators"

### 7.1. Vấn đề

Mặc định, repo admin có thể bypass branch protection. Trong production, admin cũng cần qua quy trình.

### 7.2. Enable "Include administrators"

Branch protection rule cho `main` → ☑ **Do not allow bypassing the above settings**.

Hoặc legacy option: ☑ **Include administrators**.

### 7.3. Verify

Là admin, thử direct push:
```bash
git checkout main
echo "admin bypass" >> README.md
git add . && git commit -m "Admin bypass test"
git push
```

→ Phải BỊ CHẶN.

---

## 8. Bước 7: Two-person rule cho critical paths

### 8.1. Mục tiêu

Production deploy hoặc security change cần **2 reviewers**.

### 8.2. Setup

Trong branch protection rule cho `main`:
- Require approvals: **2**
- ☑ Require review from Code Owners
- ☑ Dismiss stale reviews

Hoặc setup riêng cho branch pattern `release/*`:
- Add new rule: pattern `release/*`
- Approvals: 2

### 8.3. Verify trên PR critical

Tạo PR sửa file `/src/auth/` (nếu có). PR sẽ require **2 approvals** từ CODEOWNERS.

---

## 9. Bước 8: Push protection cho Secrets

### 9.1. Enable

Repo Settings → Code security and analysis → Secret scanning:
- ☑ Secret scanning
- ☑ **Push protection** (block push containing detected secret)

### 9.2. Test

Tạo file có "secret giả" pattern thật:
```bash
git checkout -b test/secret-push
cat > src/config.js << 'EOF'
// Example secret pattern (GitHub Personal Access Token format)
const TOKEN = "ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx";
module.exports = { TOKEN };
EOF
git add src/config.js
git commit -m "Add config"
git push
```

Kết quả:
```
remote: error: GH013: Repository rule violations found for refs/heads/test/secret-push
remote: 
remote: - GITHUB SECRET PROTECTION: 
remote:   Secret detected. Push blocked.
```

→ Push bị chặn real-time, không phải chỉ scan sau.

### 9.3. Clean up

```bash
git reset --hard HEAD~1  # remove commit
```

---

## 10. Validation Checklist

- [ ] File `.github/CODEOWNERS` đã tạo với rules có nghĩa
- [ ] Branch protection rule cho `main` đã setup
- [ ] Direct push to `main` bị chặn (đã test)
- [ ] CI workflow đã tạo và chạy
- [ ] Required status checks đã add vào branch protection
- [ ] Test PR có code lỗi: CI fail → block merge
- [ ] Test Copilot agent: vẫn phải qua review để merge
- [ ] "Include administrators" / "Do not allow bypassing" enabled
- [ ] Secret scanning push protection enabled (đã test)
- [ ] Two-person rule cho release branch hoặc critical path

---

## 11. Troubleshooting

### CODEOWNERS không hiển thị reviewer auto-assigned

- Check username spelling
- User phải là collaborator hoặc team member
- File path chính xác (`.github/CODEOWNERS`)

### Branch protection không "Require status checks" được

- Status check phải đã chạy ít nhất 1 lần trong repo trước khi xuất hiện trong dropdown
- Fix: trigger CI 1 lần qua PR đầu tiên, sau đó add vào protection

### Secret scanning push protection không trigger

- Free plan: không có push protection (chỉ có alerts sau push)
- Public repo: enabled by default
- Private repo: cần GitHub Advanced Security

### Solo project: không ai approve PR được

Workaround:
- Tạm tắt "Required approvals" để self-approve
- Bật lại sau khi merge
- Hoặc tạo 1 GitHub account khác làm reviewer

---

## 12. Câu hỏi suy ngẫm

1. Defense in depth layer 3 (Repo controls) gồm những gì?
2. CODEOWNERS auto-assign reviewer — agent có bypass được không?
3. Tại sao "Include administrators" quan trọng cho production?
4. Secret scanning có 2 mode: alerts (sau push) và push protection (chặn push) — khác biệt?
5. Nếu tôi là solo dev, làm sao test 2-person rule?

---

## 13. Tài nguyên

- [About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
- [About CODEOWNERS](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-security/customizing-your-repository/about-code-owners)
- [Secret scanning](https://docs.github.com/en/code-security/secret-scanning)
- [Push protection](https://docs.github.com/en/code-security/secret-scanning/push-protection-for-repositories-and-organizations)
- [Branch rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets)

---

**Next:** Lab 06 — Configure observability cho mỗi agent action.
