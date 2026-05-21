---
tags: [gh600, system, readme]
created: 2026-05-21
---

# 🎯 Hệ thống học GH-600 — Obsidian Edition

> Bộ template áp dụng **Active Recall + Spaced Repetition + Feynman + Interleaving** cho kỳ thi GH-600 Agentic AI Developer.

## 📁 Cấu trúc thư mục

```
gh600-study-system/
├── 00-System/              → Tracker tổng, dashboard, syllabus map
├── 01-Daily/               → Daily note (Feynman + log mỗi ngày)
├── 02-Weekly/              → Review tuần, điều chỉnh kế hoạch
├── 03-Quiz/                → Câu hỏi scenario do AI sinh (theo chương)
├── 04-Weak-Spots/          → Vùng yếu cần ưu tiên ôn
├── 05-Mock-Exam/           → Mock test trước thi
└── Templates/              → Các template để tạo note mới nhanh
```

## 🚀 Cài đặt 5 phút

### Bước 1: Copy folder vào vault Obsidian
Copy nguyên folder `gh600-study-system/` vào vault Obsidian của bạn (cùng cấp với `gh600-training-obsidian`).

### Bước 2: Cài plugin bắt buộc
Vào **Settings → Community plugins**, tìm và cài:

| Plugin | Mục đích | Bắt buộc |
|---|---|---|
| **Spaced Repetition** (st3v3nmw) | Flashcard `Q::A` + cloze, FSRS scheduling | ✅ |
| **Templater** | Tự động chèn template với biến date | ✅ |
| **Dataview** | Dashboard tracking weak-spots | ✅ |
| **Spaced Repetition AI** (SRAI) | AI sinh flashcard từ note | ⭐ Khuyên dùng |
| **Tag Wrangler** | Đổi tên tag hàng loạt | Optional |

### Bước 3: Cấu hình Templater
Settings → Templater → Template folder location: `gh600-study-system/Templates`

### Bước 4: Cấu hình Spaced Repetition
- Flashcard tags: `#flashcard`
- Tags để search note review: `#review`
- Inline card separator: `::`
- Inline reversed card separator: `:::`
- Multiline card separator: `?`

### Bước 5: (Optional) Cấu hình SRAI nếu dùng
- API key OpenAI hoặc local LM Studio
- Output folder: `gh600-study-system/SR-AI-Cards`

---

## 📅 Workflow hàng ngày (60-90 phút)

```
┌─────────────────────────────────────────────────────────┐
│  1. [15'] Review SRS flashcard đến hạn                  │
│  2. [25'] Đọc 1 phần note mới trong gh600-training-*    │
│  3. [15'] Prompt AI sinh quiz → lưu vào 03-Quiz/        │
│  4. [10'] Viết Feynman vào 01-Daily/YYYY-MM-DD          │
│  5. [5']  Convert phần gap → flashcard mới              │
└─────────────────────────────────────────────────────────┘
```

**Mỗi Chủ Nhật**: làm Weekly Review (1 file trong `02-Weekly/`).

**2 tuần trước thi**: bắt đầu Mock Exam mỗi ngày trong `05-Mock-Exam/`.

---

## 🎓 Triết lý 4 lớp

| Lớp | Phương pháp | File liên quan |
|---|---|---|
| 1 | **Spaced Repetition** — flashcard đến hạn ôn | Inline trong note + plugin SR |
| 2 | **Active Recall** — quiz scenario do AI sinh | `03-Quiz/` |
| 3 | **Feynman** — giải thích lại bằng lời mình | `01-Daily/` |
| 4 | **Interleaving + Mock** — trộn domain, thi thử | `05-Mock-Exam/` |

---

## 📊 6 Domain GH-600 (theo trọng số)

> Cập nhật lại nếu Microsoft Learn thay đổi syllabus.

1. 🔥 **MCP Servers & Tool Integration** (heaviest weight)
2. **Agent Workflows & Execution Environments**
3. **Multi-agent Orchestration**
4. **AI-assisted Software Development (Copilot)**
5. **Human-in-the-loop & Supervision**
6. **AI Governance & Safe Delivery**

Track tiến độ từng domain trong `00-System/Progress-Tracker.md`.

---

## 🔗 Tài liệu gốc

- Repo của bạn: `gh600-training-vn/` (tiếng Việt) | `gh600-training-en/` (tiếng Anh) | `gh600-training-obsidian/` (Obsidian format)
- Study guide chính thức: aka.ms/GH600-StudyGuide

---

## ❓ FAQ nhanh

**Q: Tôi nên học ngôn ngữ gì — VN hay EN?**
A: Học bằng VN cho dễ hiểu khái niệm, nhưng **mock exam phải bằng EN** vì đề thi tiếng Anh. Tag note bằng `#lang/vn` hoặc `#lang/en` để filter.

**Q: Bao nhiêu flashcard/ngày là đủ?**
A: 15-30 thẻ cho 90' đọc note. Sinh quá nhiều = không kịp ôn = phản tác dụng.

**Q: Tôi quên 1 ngày, làm sao?**
A: FSRS tự điều chỉnh, không cần catch-up. Chỉ cần resume bình thường hôm sau.
