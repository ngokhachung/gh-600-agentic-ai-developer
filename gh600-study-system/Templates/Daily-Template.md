<%*
const date = tp.date.now("YYYY-MM-DD")
const yesterday = tp.date.now("YYYY-MM-DD", -1)
const tomorrow = tp.date.now("YYYY-MM-DD", 1)
const dayOfWeek = tp.date.now("dddd")
-%>
---
tags: [gh600, daily]
date: <% date %>
day: <% dayOfWeek %>
study-minutes: 0
domain-focus: 
weak-spots-found: 0
flashcards-created: 0
flashcards-reviewed: 0
self-rating: 
quiz-correct: 
quiz-total: 
mood: 
---

# 📅 <% date %> — <% dayOfWeek %>

[[<% yesterday %>|⬅️ Hôm qua]] | [[<% tomorrow %>|Mai ➡️]] | [[00-System/Progress-Tracker|📊 Dashboard]]

---

## 🎯 Mục tiêu hôm nay

- [ ] Domain học chính: 
- [ ] Phần/chương cụ thể: 
- [ ] Số flashcard dự kiến: 
- [ ] Mock question dự kiến làm: 

---

## ⏱️ 1. SRS Review (15')

> Mở Command Palette → "Spaced Repetition: Review flashcards"

- Số thẻ đến hạn: 
- Số thẻ làm xong: 
- Thẻ khó nhất hôm nay: 

---

## 📖 2. Đọc note mới (25')

**File đã đọc:**
- [[]]

**Ý chính ghi nhanh (≤5 bullet, viết bằng lời mình):**
- 
- 
- 

**Thuật ngữ mới gặp:**
- `term` :: định nghĩa ngắn
- 

---

## 🧠 3. Active Recall — Quiz Scenario (15')

> Copy prompt sau vào Claude/ChatGPT, paste nội dung note vừa đọc:

```
Bạn là examiner của kỳ thi GH-600 GitHub Agentic AI Developer. 
Dựa trên nội dung sau, hãy tạo:
1. 3 câu trắc nghiệm scenario-based (4 đáp án A/B/C/D, có giải thích vì sao đúng/sai từng đáp án)
2. 1 tình huống mở: "Bạn là [role], agent X làm Y, bạn xử lý sao?"
3. 5 cloze deletion ngắn cho thuật ngữ then chốt (dùng dấu {{c1::từ-cần-điền}})

Format trả lời bằng markdown.

[NỘI DUNG NOTE]
```

→ Sau khi làm xong, **lưu Q&A vào**: [[03-Quiz/Quiz-<% date %>]]

**Tự chấm:**
- Câu đúng: __ / __
- Câu sai (link tới giải thích): 

---

## ✍️ 4. Feynman — Giải thích bằng lời mình (10')

> Đóng tất cả note. Giải thích chủ đề hôm nay như đang dạy cho đồng nghiệp **chưa biết gì về AI agent**. Tối thiểu 5 dòng.

**Chủ đề:** _________________

**Giải thích (KHÔNG nhìn note):**

```
[Viết ở đây — viết tay, viết sai cũng được, đừng sửa]
```

---

## 🔍 5. So sánh & Đánh dấu Gap (5')

> Đọc lại note gốc, so với phần Feynman ở trên. Chỗ nào viết vague / thiếu / sai → đó là **weak spot**.

**Weak spots tìm được hôm nay:**
- [ ] Khái niệm A — chưa rõ vì sao... → tạo flashcard
- [ ] 

→ Tạo file mới trong [[04-Weak-Spots/]] nếu phát hiện gap lớn cần đào sâu.

---

## 🃏 6. Flashcard tạo mới hôm nay

> Cú pháp inline plugin Spaced Repetition: `Câu hỏi::Câu trả lời` (1 dòng) hoặc dùng `?` cho multi-line.

#flashcard #domain/TBD

MCP server dùng để làm gì trong agentic AI workflow?
?
Cho phép agent truy cập external tools, APIs, data sources một cách bảo mật, thông qua protocol chuẩn hóa.
<!--SR:!2026-05-22,1,250-->

---

## 🌙 Nhật ký cuối ngày

**Cảm thấy thế nào (1-5):** 
**Khó nhất hôm nay:** 
**Sẽ điều chỉnh gì ngày mai:** 

---

## 🔗 Liên kết

- Domain đang học: [[00-System/Domain-Map]]
- Progress tracker: [[00-System/Progress-Tracker]]
- Weak-spot tổng: [[04-Weak-Spots/Index]]
