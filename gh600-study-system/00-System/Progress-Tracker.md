---
tags: [gh600, system, dashboard]
---

# 📊 GH-600 Progress Dashboard

> **Mục tiêu:** Pass GH-600 với score ≥ 80%.
> **Ngày bắt đầu:** _________
> **Ngày dự thi:** _________
> **Còn lại:** __ ngày

---

## 🎯 Quick Stats

> Yêu cầu: cài plugin **Dataview**

### Tổng giờ học (last 30 days)

```dataview
TABLE WITHOUT ID
  sum(rows.study-minutes) / 60 as "Giờ học",
  length(rows) as "Số ngày học"
FROM "01-Daily"
WHERE study-minutes > 0 AND date >= date(today) - dur(30 days)
```

### Streak hiện tại

```dataview
LIST WITHOUT ID
  "🔥 " + length(rows) + " ngày liên tiếp"
FROM "01-Daily"
WHERE study-minutes > 0 AND date >= date(today) - dur(7 days)
```

---

## 📈 Domain Coverage

> Đánh giá thủ công sau mỗi tuần — chỉnh số bên dưới.

| Domain | Mục tiêu | Hiện tại | Gap |
|---|---|---|---|
| 🔥 MCP Servers & Tool Integration | 90% | 0% | -90% |
| Agent Workflows & Execution | 85% | 0% | -85% |
| Multi-agent Orchestration | 80% | 0% | -80% |
| AI-assisted Dev (Copilot) | 85% | 0% | -85% |
| Human-in-the-loop & Supervision | 80% | 0% | -80% |
| AI Governance | 75% | 0% | -75% |

→ Detail: [[00-System/Domain-Map]]

---

## 🪨 Weak Spots còn open

```dataview
TABLE 
  severity as "Severity",
  domain as "Domain",
  created as "Ngày tạo",
  review-count as "Đã review"
FROM "04-Weak-Spots"
WHERE resolved = false
SORT severity DESC, created ASC
```

→ Index đầy đủ: [[04-Weak-Spots/Index]]

---

## 📝 Daily notes 7 ngày gần nhất

```dataview
TABLE 
  day as "Thứ",
  study-minutes as "Phút",
  domain-focus as "Domain",
  flashcards-created as "Thẻ mới",
  weak-spots-found as "WS"
FROM "01-Daily"
WHERE date >= date(today) - dur(7 days)
SORT date DESC
```

---

## 📊 Mock Exam scores

```dataview
TABLE
  score as "Điểm",
  weakest-domain as "Domain yếu nhất",
  mock-number as "#"
FROM "05-Mock-Exam"
WHERE score != null
SORT date DESC
```

---

## 🗓️ Weekly Reviews

```dataview
LIST 
  "Tuần " + week + " — " + start + " → " + end
FROM "02-Weekly"
SORT week DESC
LIMIT 5
```

---

## 🎯 Hành động hôm nay

- [ ] Daily note: [[01-Daily/]] (tạo nếu chưa có)
- [ ] Review SRS đến hạn
- [ ] 1 quiz mới
- [ ] 1 entry Feynman
- [ ] Update weak-spots nếu phát hiện

---

## 📚 Quick Links

- 🏠 [[README]]
- 🗺️ [[00-System/Domain-Map]]
- 📅 [[01-Daily/]]
- 🧠 [[03-Quiz/]]
- 🪨 [[04-Weak-Spots/Index]]
- 📝 [[05-Mock-Exam/]]
- 📂 Repo gốc: `gh600-training-obsidian/`

---

## 🔧 Plugin checklist

- [ ] Spaced Repetition (st3v3nmw)
- [ ] Templater
- [ ] Dataview
- [ ] Spaced Repetition AI (optional)

---

## 📌 Phase đang ở

- [ ] **Phase 1 — Foundation (Tuần 1-4):** Cover toàn bộ 6 domain ở mức cơ bản
- [ ] **Phase 2 — Deep Dive (Tuần 5-8):** Đào sâu MCP + Multi-agent, hands-on thực tế
- [ ] **Phase 3 — Practice (2-3 tuần cuối):** Mock exam mỗi ngày, fill weak spots
- [ ] **Phase 4 — Final Review (1 tuần cuối):** Chỉ review weak-spots + flashcard, không học mới
