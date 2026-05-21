---
tags: [gh600, system, getting-started]
---

# 🚀 Bắt đầu trong 30 phút

> Hướng dẫn ngày đầu tiên dùng hệ thống. Sau khi hoàn thành 5 bước này, bạn có thể chạy workflow hàng ngày.

---

## ☑️ Step 1: Copy folder vào vault (1')

Folder `gh600-study-system/` đặt **cùng cấp** với `gh600-training-obsidian/`:

```
your-obsidian-vault/
├── gh600-training-vn/
├── gh600-training-en/
├── gh600-training-obsidian/          ← repo gốc của bạn
└── gh600-study-system/               ← folder mới này
    ├── 00-System/
    ├── 01-Daily/
    └── ...
```

Mở Obsidian, vault sẽ tự nhận folder mới.

---

## ☑️ Step 2: Cài 4 plugin (10')

**Settings → Community plugins → Browse**, cài:

1. **Spaced Repetition** (tác giả: Stephen Mwangi / st3v3nmw) — bắt buộc
2. **Templater** (tác giả: SilentVoid) — bắt buộc
3. **Dataview** (tác giả: Michael Brenan) — bắt buộc
4. **Spaced Repetition AI** (SRAI) — khuyên dùng, cần OpenAI key

Sau khi cài, **Enable** cả 4.

---

## ☑️ Step 3: Cấu hình Templater (3')

**Settings → Templater**:

- **Template folder location**: `gh600-study-system/Templates`
- **Trigger Templater on new file creation**: ON
- **Folder Templates** → Add new:
  - Folder: `gh600-study-system/01-Daily` → Template: `Daily-Template`
  - Folder: `gh600-study-system/02-Weekly` → Template: `Weekly-Review-Template`
  - Folder: `gh600-study-system/03-Quiz` → Template: `Quiz-Template`
  - Folder: `gh600-study-system/04-Weak-Spots` → Template: `Weak-Spot-Template`
  - Folder: `gh600-study-system/05-Mock-Exam` → Template: `Mock-Exam-Template`

→ Bây giờ mỗi khi tạo file mới trong các folder này, template tự chèn.

---

## ☑️ Step 4: Cấu hình Spaced Repetition (3')

**Settings → Spaced Repetition**:

- **Flashcard tags**: `flashcard`
- **Convert "highlights" to clozes**: ON (cho phép `==text==` thành cloze)
- **Inline card separator**: `::`
- **Inline reversed**: `:::`
- **Multiline separator**: `?`
- **Multiline reversed**: `??`
- **Hide hash-tag suffix**: ON

→ Sau đó vào `0-System/Progress-Tracker.md` để chắc Dataview hoạt động (sẽ thấy bảng trống ban đầu, OK).

---

## ☑️ Step 5: Tạo daily note đầu tiên (5')

1. Mở Command Palette (`Ctrl/Cmd+P`)
2. Gõ "New file in folder" → chọn `01-Daily`
3. Đặt tên: `2026-05-21` (theo format YYYY-MM-DD)
4. Templater tự chèn daily template
5. Điền **Mục tiêu hôm nay**: chọn 1 chương từ `gh600-training-obsidian/` để học

→ Tham khảo: [[01-Daily/2026-05-21-EXAMPLE]] để xem 1 daily note đã điền đầy đủ.

---

## ☑️ Step 6: Chạy workflow lần đầu (8')

Theo thứ tự trong daily note:

1. **Skip phần SRS** (chưa có thẻ)
2. **Đọc 1 chương** trong repo gốc (15-25')
3. **Mở [[00-System/Prompt-Library]]**, copy **Prompt 1**
4. Mở Claude/ChatGPT, paste prompt + nội dung note
5. Tạo file mới `03-Quiz/Quiz-2026-05-21-[topic]`, paste kết quả AI
6. Làm câu hỏi, chấm điểm
7. Quay lại daily note, viết **Feynman** không nhìn note (10')
8. Phát hiện gap → tạo file `04-Weak-Spots/[concept]`
9. Tạo 5-10 flashcard inline trong daily note với cú pháp `Q::A`
10. Update frontmatter: `study-minutes`, `flashcards-created`, etc.

---

## 🎯 Sau ngày đầu

Ngày 2 trở đi:

- Mở Command Palette → "Spaced Repetition: Review flashcards" — sẽ có thẻ ngày hôm qua chờ ôn
- Lặp lại workflow
- **Chủ Nhật**: tạo file mới trong `02-Weekly/`, dùng Weekly Review template

---

## ❓ Troubleshooting nhanh

**Q: Template không tự chèn khi tạo file mới**
→ Settings → Templater → Folder Templates → kiểm tra path. Phải khớp **chính xác**.

**Q: Dataview query hiện code mà không render**
→ Settings → Dataview → Enable JavaScript Queries: ON. Refresh vault.

**Q: Flashcard không nhận diện**
→ File phải có tag `#flashcard` ở đầu (frontmatter hoặc trong content). Cú pháp `Câu hỏi::Trả lời` phải có **chính xác 2 dấu `:`**.

**Q: SRAI không generate được**
→ Cần OpenAI API key có credit. Nếu không có, bỏ qua plugin này, dùng Prompt 8 trong Prompt Library để Claude/ChatGPT sinh thẻ thủ công.

**Q: Tôi muốn học trên mobile**
→ Cài Obsidian Mobile, sync qua Obsidian Sync ($) hoặc iCloud/Dropbox (free). Plugin SR hoạt động tốt trên mobile.

---

## 📅 Goal tuần 1

- [ ] 7/7 daily note hoàn thành
- [ ] ≥ 50 flashcard tạo mới
- [ ] ≥ 3 quiz scenario hoàn thành
- [ ] ≥ 5 weak-spot identified
- [ ] 1 Weekly Review xong Chủ Nhật

→ Nếu đạt 70% goal trên = đủ habit để chạy hệ thống lâu dài.

---

## 🔗 Tiếp theo

- [[README]] — Tổng quan triết lý
- [[00-System/Progress-Tracker]] — Dashboard
- [[00-System/Domain-Map]] — Roadmap 6 domain
- [[00-System/Prompt-Library]] — Toàn bộ prompt AI
