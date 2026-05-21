<%*
const date = tp.date.now("YYYY-MM-DD")
-%>
---
tags: [gh600, mock-exam]
date: <% date %>
mock-number: 
total-questions: 20
time-limit: 30
score: 
weakest-domain: 
---

# 📝 Mock Exam <% date %>

> **Cách dùng:** Đặt timer 30 phút, làm liền 20 câu, **không nhìn note**. Chấm sau.

**Mock số:** __ / __
**Domain mix:** trộn 6 domain, ưu tiên MCP nhiều hơn

---

## 🎲 Cách sinh câu hỏi

Copy prompt sau vào Claude/ChatGPT, paste random 4-5 chương từ note của bạn:

```
Bạn là examiner GH-600. Hãy tạo 20 câu hỏi trắc nghiệm scenario-based để mock exam, theo phân bổ:
- 7 câu MCP servers (heaviest domain)
- 3 câu Agent workflows
- 3 câu Multi-agent orchestration  
- 3 câu AI-assisted dev (Copilot)
- 2 câu Human-in-the-loop
- 2 câu AI Governance

Yêu cầu:
- Mỗi câu có 4 đáp án (A/B/C/D), chỉ 1 đáp án đúng
- Câu hỏi PHẢI là tình huống thực tế, không hỏi định nghĩa
- Cuối mỗi câu, ghi đáp án đúng + giải thích ngắn
- Trộn độ khó: 30% dễ, 50% trung bình, 20% khó

Nội dung tham khảo:
[PASTE NOTE Ở ĐÂY]
```

---

## ⏱️ Bắt đầu làm bài (30 phút)

> Click "Start" trong app timer, hoặc dùng: `https://www.timeanddate.com/timer/?n=176`

### Câu 1 — [Domain]

[Tình huống]

- A. 
- B. 
- C. 
- D. 

**Tôi chọn:** __

---

### Câu 2 — [Domain]

[Tình huống]

- A. 
- B. 
- C. 
- D. 

**Tôi chọn:** __

---

<!-- Repeat for Q3 → Q20 -->

---

## ✅ Chấm điểm

| Câu | Domain | Đáp án đúng | Tôi chọn | ✓/✗ | Note |
|---|---|---|---|---|---|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |
| 4 | | | | | |
| 5 | | | | | |
| 6 | | | | | |
| 7 | | | | | |
| 8 | | | | | |
| 9 | | | | | |
| 10 | | | | | |
| 11 | | | | | |
| 12 | | | | | |
| 13 | | | | | |
| 14 | | | | | |
| 15 | | | | | |
| 16 | | | | | |
| 17 | | | | | |
| 18 | | | | | |
| 19 | | | | | |
| 20 | | | | | |

---

## 📊 Phân tích kết quả

**Tổng điểm:** __/20 = __%

**Pass threshold giả định:** 70% (14/20)

### Điểm theo domain

| Domain | Đúng/Tổng | % | Ghi chú |
|---|---|---|---|
| MCP Servers | __/7 | | |
| Agent Workflows | __/3 | | |
| Multi-agent Orchestration | __/3 | | |
| AI-assisted Dev | __/3 | | |
| Human-in-the-loop | __/2 | | |
| AI Governance | __/2 | | |

### Domain yếu nhất

→ Cần ưu tiên ôn: **__________________**

---

## 🪨 Câu sai → Weak Spot

Mỗi câu sai phải:
1. Đọc lại giải thích AI cho
2. Tạo flashcard mới
3. Nếu vẫn không hiểu → tạo file trong `04-Weak-Spots/`

Danh sách câu sai cần follow up:

- [ ] Câu __ — vì sao sai: ___ → [[04-Weak-Spots/]]
- [ ] Câu __ — vì sao sai: ___
- [ ] Câu __ — vì sao sai: ___

---

## 🔄 So sánh với mock trước

| Lần | Ngày | Điểm | Domain yếu nhất |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3 | | | |

→ Xu hướng: 📈 / 📉 / ➡️

---

## 💡 Bài học rút ra từ mock này

1. 
2. 
3. 

---

## 🔗 Liên kết

- [[01-Daily/<% date %>|Daily note]]
- [[00-System/Progress-Tracker|Dashboard]]
- [[04-Weak-Spots/Index]]
