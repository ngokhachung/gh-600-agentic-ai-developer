---
tags: [gh600, system, weak-spot-index]
---

# 🪨 Weak Spot Index

> Tổng hợp tất cả weak spot. **Đây là nơi quan trọng nhất để ôn tập trước thi.**

---

## 🔴 High severity — phải xử lý ngay

```dataview
TABLE 
  domain as "Domain",
  created as "Phát hiện",
  review-count as "Reviews"
FROM "04-Weak-Spots"
WHERE resolved = false AND severity = "high"
SORT created ASC
```

---

## 🟡 Medium severity

```dataview
TABLE 
  domain as "Domain",
  created as "Phát hiện",
  review-count as "Reviews"
FROM "04-Weak-Spots"
WHERE resolved = false AND severity = "medium"
SORT created ASC
```

---

## 🟢 Low severity

```dataview
TABLE 
  domain as "Domain",
  created as "Phát hiện"
FROM "04-Weak-Spots"
WHERE resolved = false AND severity = "low"
SORT created ASC
```

---

## ✅ Đã giải quyết (Resolved)

```dataview
TABLE 
  domain as "Domain",
  created as "Tạo",
  resolved-date as "Resolved"
FROM "04-Weak-Spots"
WHERE resolved = true
SORT resolved-date DESC
LIMIT 20
```

---

## 📊 Thống kê theo domain

```dataview
TABLE WITHOUT ID
  domain as "Domain",
  length(rows) as "Tổng WS",
  length(filter(rows, (r) => r.resolved = false)) as "Còn open"
FROM "04-Weak-Spots"
GROUP BY domain
SORT length(rows) DESC
```

---

## 🎯 Hành động

1. **Mỗi tuần**: chọn top 3 weak-spots high severity → focus ôn
2. **Mỗi mock exam**: câu sai → tạo weak-spot mới
3. **Trước thi 1 tuần**: chỉ review weak-spot, KHÔNG học mới

---

## 🔗 Liên kết

- [[00-System/Progress-Tracker]]
- [[00-System/Domain-Map]]
- Template: [[Templates/Weak-Spot-Template]]
