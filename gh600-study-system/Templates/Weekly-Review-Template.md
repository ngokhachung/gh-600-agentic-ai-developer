<%*
const today = tp.date.now("YYYY-MM-DD")
const weekStart = tp.date.now("YYYY-MM-DD", -6)
const weekNum = tp.date.now("WW")
const year = tp.date.now("YYYY")
-%>
---
tags: [gh600, weekly-review]
week: <% year %>-W<% weekNum %>
start: <% weekStart %>
end: <% today %>
---

# 📊 Weekly Review — Tuần <% weekNum %>/<% year %>

Từ <% weekStart %> đến <% today %>

[[02-Weekly/Review-<% year %>-W<% Number(weekNum) - 1 %>|⬅️ Tuần trước]] | [[00-System/Progress-Tracker|📊 Dashboard]]

---

## 1. Số liệu tuần

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Tổng giờ học | | |
| Số ngày học | __/7 | |
| Flashcard tạo mới | | |
| Flashcard review | | |
| Quiz đã làm | | |
| Mock question | | |
| Weak spots phát hiện | | |
| Weak spots đã giải quyết | | |

---

## 2. Domain coverage tuần này

> Đánh % tự đánh giá độ vững (0-100) cho mỗi domain đã chạm tới tuần này.

- [ ] MCP Servers & Tool Integration: __%
- [ ] Agent Workflows & Execution: __%
- [ ] Multi-agent Orchestration: __%
- [ ] AI-assisted Software Dev (Copilot): __%
- [ ] Human-in-the-loop & Supervision: __%
- [ ] AI Governance: __%

---

## 3. Wins 🏆

Điều gì tuần này làm tốt? (kiến thức nắm chắc, kỹ thuật học hiệu quả, thói quen mới)

- 
- 

---

## 4. Struggles 🪨

Phần khó nhất tuần này? Mắc kẹt ở đâu?

- 
- 

---

## 5. Top 3 Weak Spots cần ưu tiên tuần sau

> Lấy từ [[04-Weak-Spots/Index]], sort theo tần suất gặp + độ quan trọng.

1. [[]]
2. [[]]
3. [[]]

---

## 6. Tự kiểm tra cuối tuần (Active Recall toàn diện)

> KHÔNG nhìn note, viết ra:

**6.1. Giải thích 1 khái niệm khó nhất tuần này bằng 3 câu:**

```
[Viết ở đây]
```

**6.2. Vẽ/mô tả mind map của 1 domain đã học (text cũng được):**

```
[Mô tả ở đây]
```

**6.3. Đưa 1 ví dụ thực tế cho 1 chủ đề đã học:**

```
[Viết ở đây]
```

---

## 7. Điều chỉnh kế hoạch tuần sau

**Domain ưu tiên tuần sau:** 

**Thay đổi gì trong workflow:**
- [ ] 

**Thử nghiệm mới:**
- [ ] 

---

## 8. Mock Exam (nếu ≤4 tuần trước thi)

- [ ] Đã làm mock đầy đủ tuần này: link [[05-Mock-Exam/]]
- Điểm: __/__
- Domain yếu nhất trong mock: 

---

## 9. Daily notes tuần này

```dataview
LIST
FROM "01-Daily"
WHERE date >= date("<% weekStart %>") AND date <= date("<% today %>")
SORT date ASC
```

---

## 🔗 Liên kết

- [[00-System/Progress-Tracker|Dashboard tổng]]
- [[00-System/Domain-Map|Domain map]]
- [[04-Weak-Spots/Index|Weak-spot index]]
