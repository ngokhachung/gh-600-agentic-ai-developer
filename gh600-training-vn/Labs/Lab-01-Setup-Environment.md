# LAB 01 — SETUP MÔI TRƯỜNG & THỬ NGHIỆM GITHUB COPILOT AGENT MODE

> **Mục tiêu lab:** Cài đặt toàn bộ môi trường cần thiết cho khóa học, kích hoạt Copilot Agent Mode trên VS Code, và chạy task đầu tiên để cảm nhận chu trình Plan → Act → Evaluate.

**Thời lượng:** 60–90 phút
**Liên quan tuần:** Tuần 1 — Nền tảng Agentic AI
**Skill nhóm:** Nền tảng chung

---

## 1. Prerequisites (kiểm tra trước)

- [ ] Máy tính Windows / macOS / Linux có 8GB+ RAM
- [ ] Internet ổn định
- [ ] Tài khoản GitHub cá nhân (nếu chưa có → tạo tại github.com)
- [ ] Quyền cài đặt phần mềm

---

## 2. Bước 1: Cài Visual Studio Code

### 2.1. Download

- Vào: https://code.visualstudio.com/
- Tải bản cho OS của bạn
- Cài đặt với default options

### 2.2. Verify

Mở Terminal trong VS Code (`Ctrl+\``), gõ:
```bash
code --version
```
Phải hiển thị version, ví dụ: `1.95.x`.

---

## 3. Bước 2: Cài Git

### 3.1. Windows

- Tải tại https://git-scm.com/download/win
- Trong cài đặt, chọn "Use Visual Studio Code as Git's default editor"

### 3.2. macOS

```bash
brew install git
# hoặc cài Xcode Command Line Tools
xcode-select --install
```

### 3.3. Linux

```bash
sudo apt update && sudo apt install git -y
```

### 3.4. Verify & cấu hình

```bash
git --version
git config --global user.name "Tên Của Bạn"
git config --global user.email "email-của-bạn@example.com"
```

---

## 4. Bước 3: Cài Node.js & npm

Cần cho các lab sau (build MCP server).

```bash
# Khuyến nghị: Node 20 LTS
# Windows: tải từ https://nodejs.org
# macOS:
brew install node@20
# Linux:
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

Verify:
```bash
node --version   # v20.x.x
npm --version    # 10.x.x
```

---

## 5. Bước 4: Đăng ký GitHub Copilot

### 5.1. Lựa chọn plan

| Plan | Giá | Tính năng | Phù hợp |
|---|---|---|---|
| **Copilot Free** | $0 | Limited (2000 completions/month, 50 chat/month) | Trải nghiệm cơ bản |
| **Copilot Pro** | $10/tháng | Unlimited, GPT-4o, Sonnet | Khuyến nghị cho khóa học |
| **Copilot Pro+** | $39/tháng | Pro + advanced models | Power users |

### 5.2. Đăng ký Copilot Pro (khuyến nghị)

1. Vào https://github.com/settings/copilot
2. Click **Set up Copilot**
3. Chọn billing cycle (monthly hoặc yearly)
4. Có **30-day free trial** cho Pro plan
5. Hoàn tất thanh toán

### 5.3. Verify

Sau khi đăng ký, vào https://github.com/settings/copilot phải thấy: ✅ Copilot is active.

---

## 6. Bước 5: Cài Copilot Extension trên VS Code

### 6.1. Cài extension

1. Mở VS Code
2. Mở Extensions panel (`Ctrl+Shift+X` / `Cmd+Shift+X`)
3. Search "GitHub Copilot" → cài đặt extension chính thức (publisher: GitHub)
4. Sau khi cài xong, sẽ tự động cài kèm **GitHub Copilot Chat**

### 6.2. Sign in

1. Click vào icon Copilot ở bottom-right status bar
2. Click "Sign in to GitHub"
3. Browser mở → Authorize VS Code
4. Quay lại VS Code, đợi xác thực xong

### 6.3. Verify

- Mở 1 file `.js` hoặc `.py`
- Gõ `function add(a, b) {` rồi xuống dòng
- Phải thấy gợi ý code từ Copilot (chữ xám)

Nếu không thấy, restart VS Code và đăng nhập lại.

---

## 7. Bước 6: Bật Agent Mode trong Copilot Chat

> 📌 **Đây là bước quan trọng nhất của lab.**

### 7.1. Mở Copilot Chat

- `Ctrl+Alt+I` (Windows/Linux) hoặc `Cmd+Ctrl+I` (macOS)
- Hoặc click icon Copilot Chat ở sidebar

### 7.2. Chuyển sang Agent Mode

Ở dropdown phía trên/dưới chat (tùy version), chọn mode:
- `Ask` — chat thường (assistant mode)
- `Edit` — sửa code multi-file
- **`Agent`** ⭐ — chế độ này

Nếu không thấy Agent mode:
1. Mở Command Palette (`Ctrl+Shift+P`)
2. Gõ "Chat: Agent Mode" → nếu có command này, run nó
3. Cập nhật VS Code lên version mới nhất

### 7.3. Verify Agent Mode đã active

Chat input sẽ có placeholder kiểu "Ask Copilot to make changes..." và có dropdown "Configure Tools".

---

## 8. Bước 7: Tạo Repository Test

### 8.1. Tạo repo trên GitHub

1. Vào https://github.com/new
2. Repository name: `gh600-lab-test`
3. Description: "Test repo for GH-600 certification labs"
4. Visibility: **Private** (an toàn hơn)
5. Initialize with README ☑
6. .gitignore: **Node**
7. License: MIT
8. Click **Create repository**

### 8.2. Clone về local

```bash
cd ~  # hoặc folder bạn muốn
git clone https://github.com/<USERNAME>/gh600-lab-test.git
cd gh600-lab-test
code .
```

---

## 9. Bước 8: Chạy Task đầu tiên với Agent Mode

### 9.1. Tạo file source code đơn giản

Tạo file `src/calculator.js`:

```javascript
// src/calculator.js
function add(a, b) {
  return a + b;
}

function subtract(a, b) {
  return a - b;
}

module.exports = { add, subtract };
```

Commit:
```bash
mkdir src
# Tạo file calculator.js với nội dung trên
git add .
git commit -m "Initial calculator"
git push
```

### 9.2. Giao task cho Agent

Trong Copilot Chat (Agent mode), gõ:

```
Add multiply and divide functions to src/calculator.js. 
Then create a test file src/calculator.test.js using Jest with at least 8 test cases 
covering all 4 functions, including edge cases (zero, negative numbers, division by zero).
```

### 9.3. Quan sát Agent làm gì

> 📌 **Đây là phần quan sát quan trọng nhất.**

Bạn sẽ thấy agent:

1. **PLAN (Phase 1)** — đề xuất các thay đổi:
   - Sửa `src/calculator.js`: thêm 2 functions
   - Tạo `src/calculator.test.js`
   - Cài Jest (đề xuất `npm install`)

2. **ACT (Phase 2)** — apply changes:
   - File diff hiện ra để bạn review
   - Click "Keep" hoặc "Undo" cho từng change

3. **EVALUATE (Phase 3)** — agent đề xuất chạy test:
   - Có thể prompt để chạy `npm test`

### 9.4. Apply changes & chạy test

```bash
npm init -y
npm install --save-dev jest
```

Mở `package.json`, đảm bảo có:
```json
"scripts": {
  "test": "jest"
}
```

Chạy:
```bash
npm test
```

Kết quả: 8+ test cases pass ✅

---

## 10. Bước 9: Quan sát Plan → Act → Evaluate

### 10.1. Ghi chú lại các quan sát

Tạo file `observations/lab-01-observations.md`:

```markdown
# Observations — Lab 01

## Plan phase
- Agent đề xuất gì trước khi action?
- Plan có structured không (numbered steps)?
- Có liệt kê file affected không?

## Act phase
- Agent execute từng step thế nào?
- Có hiển thị diff cho từng change?
- User có quyền approve/reject từng change không?

## Evaluate phase
- Agent có đề xuất chạy test không?
- Có check kết quả test không?
- Có suggest fix nếu test fail?

## So sánh với Assistant mode
- Trong Ask mode, agent chỉ gợi ý code, không action
- Trong Agent mode, agent thực sự sửa file, gọi tool
```

### 10.2. Commit observations

```bash
git add observations/
git commit -m "Lab 01: observations on plan-act-evaluate"
git push
```

---

## 11. Validation Checklist

Bạn đã hoàn thành lab 01 khi:

- [ ] VS Code + Git + Node.js đã cài
- [ ] GitHub Copilot Extension active trong VS Code
- [ ] Agent Mode hiện ra trong Copilot Chat dropdown
- [ ] Repo `gh600-lab-test` tạo trên GitHub, clone về local
- [ ] Đã giao task cho Agent và quan sát Plan → Act → Evaluate
- [ ] Test pass với 8+ test cases
- [ ] File observations đã commit và push

---

## 12. Troubleshooting

### Problem: Không thấy Agent Mode trong dropdown

**Cause:** VS Code hoặc Copilot extension cũ.

**Fix:**
1. `Help → Check for Updates` → update VS Code
2. Extensions panel → uninstall + reinstall GitHub Copilot extension
3. Restart VS Code

### Problem: Copilot bảo "out of context window"

**Cause:** Quá nhiều file mở.

**Fix:** Đóng file không cần, làm lại task.

### Problem: Copilot không suggest code

**Cause:** Chưa sign in hoặc subscription hết hạn.

**Fix:**
1. Click status bar Copilot icon → check status
2. Vào https://github.com/settings/copilot → verify active

### Problem: `npm test` fail vì Jest not found

**Cause:** Chưa install Jest hoặc không trong devDependencies.

**Fix:**
```bash
npm install --save-dev jest
```

---

## 13. Câu hỏi suy ngẫm

1. Trong Agent mode, agent có thực sự tách Plan/Act/Evaluate rõ ràng không, hay gộp lại?
2. User có cơ hội review plan trước khi action không?
3. Nếu test fail, agent có tự động fix không, hay đợi user?
4. So sánh trải nghiệm Agent mode vs Ask mode — khác biệt lớn nhất là gì?

→ Ghi câu trả lời vào observations file, dùng làm tài liệu ôn tập.

---

## 14. Tài nguyên thêm

- [Visual Studio Code](https://code.visualstudio.com/docs)
- [GitHub Copilot Quickstart](https://docs.github.com/en/copilot/quickstart)
- [Copilot in VS Code — Agent Mode](https://code.visualstudio.com/docs/copilot/chat/chat-agent-mode)

---

**Next:** Lab 02 — Quan sát chu trình Plan → Act → Evaluate trên repo thật.
