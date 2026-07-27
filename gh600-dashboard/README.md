# GH-600 Study Dashboard

> Bảng điều khiển học tập cho chứng chỉ **GitHub Certified: Agentic AI Developer (GH-600)**.
> Đọc/ghi trực tiếp file markdown trong Obsidian vault — không có database riêng.

## 🚀 Cài đặt & chạy

```bash
cd gh600-dashboard
npm install        # chỉ cần chạy 1 lần
npm start          # mở trình duyệt tại http://127.0.0.1:3600
```

**Yêu cầu:**
- Node.js 20+
- Claude Code CLI (`claude` trên PATH) — chỉ cần cho tính năng sinh quiz; mọi thứ khác chạy bình thường nếu không có

## ⚙️ Cấu hình

Mở `config.json`, sửa 2 trường quan trọng nhất:

| Trường | Ý nghĩa |
|---|---|
| `examDate` | Ngày dự thi (VD: `"2026-09-27"`) — cũng có thể sửa từ trang Progress |
| `startDate` | Ngày bắt đầu học (VD: `"2026-07-27"`) |

Các trường khác: domain targets, exam weights, parser patterns — ít khi cần đụng đến.

## 📖 Hướng dẫn sử dụng

### Workflow hàng ngày (60-90 phút)

Mỗi ngày bạn sẽ làm theo quy trình 5 bước, gói gọn trong 2 trang của dashboard:

```
┌─────────────────────────────────────────────────────────┐
│  1. Mở dashboard → vào trang ✍️ Today                    │
│  2. Học 1 phần trong gh600-training-en (ngoài dashboard) │
│  3. Quay lại Today → điền form + viết Feynman            │
│  4. Sang 🧠 Quiz → chọn bài → Generate → làm quiz        │
│  5. Xem kết quả quiz → wrong answers → + weak spot       │
└─────────────────────────────────────────────────────────┘
```

**Chi tiết từng bước:**

### Bước 1: Mở dashboard, xem tổng quan 📈

Mở `http://127.0.0.1:3600` — trang **Progress** hiện ra đầu tiên:

- **KPI tiles**: tổng giờ học 30 ngày qua, số ngày học, readiness score, điểm quiz trung bình 7 ngày
- **Readiness curve**: đường expected (đứt nét xám) vs actual (xanh dương) — nếu actual nằm dưới expected, bạn đang chậm tiến độ
- **Heatmap**: ô vuông xanh hiển thị ngày nào bạn học, màu càng đậm = càng nhiều phút
- **Settings card** ở cuối trang: đổi ngày thi nếu cần

> 💡 **Mẹo:** Mỗi sáng mở dashboard, nhìn readiness curve. Nếu actual dưới expected quá −10%, ưu tiên học domain có gap lớn nhất hôm đó.

### Bước 2: Học nội dung mới (ngoài dashboard, ~25 phút)

Mở `gh600-training-en/`, đọc 1 file Theory hoặc làm 1 Lab. Dashboard không thay thế việc đọc — nó là công cụ theo dõi và kiểm tra.

### Bước 3: Điền nhật ký ngày — ✍️ Today

Vào trang **Today**, điền form:

| Trường | Cách điền |
|---|---|
| **Study minutes** | Số phút đã học hôm nay (VD: 45) |
| **Domain** | Chọn domain vừa học (MCP, Architecture...) |
| **Self-rating ⭐** | Tự đánh giá mức hiểu: 1☆ = mơ hồ, 3☆ = giải thích được khi có note, 5☆ = dạy lại được cho người khác |
| **Quiz score** | Để trống nếu chưa làm quiz; dashboard sẽ tự điền sau khi bạn làm quiz ở bước 4 |
| **Feynman ✍️** | **QUAN TRỌNG NHẤT** — đóng hết note, giải thích lại chủ đề vừa học bằng lời của bạn. Viết như đang dạy đồng nghiệp chưa biết gì. Tối thiểu 3-5 dòng |
| **Hardest thing** | Khái niệm nào khó nhất hôm nay? (VD: "OAuth flow trong MCP server") |
| **Adjust tomorrow** | Ngày mai sẽ làm gì khác? (VD: "review Lab 08") |
| **Mood** | Cảm thấy thế nào (1-5) |

Nhấn **💾 Save** — file `01-Daily/YYYY-MM-DD.md` được tạo/cập nhật. Form sẽ tự pre-fill khi bạn mở lại.

**Checklist bên phải** tự động cập nhật: ☑ khi bạn đã review SRS, đã đọc, đã làm quiz, đã viết Feynman, đã tạo flashcard.

**Suggested focus** gợi ý domain nên học tiếp — luôn là domain có gap âm lớn nhất.

### Bước 4: Làm quiz — 🧠 Quiz

Vào trang **Quiz**:

**Màn hình Setup:**
1. Chọn bài học từ dropdown (hiển thị toàn bộ Theory + Labs trong `gh600-training-en`)
2. Tích "include related labs" nếu muốn quiz bao gồm cả lab liên quan
3. Chọn loại quiz:
   - **Daily scenario quiz** — 3 MCQ + 1 open + 5 cloze (dùng hàng ngày)
   - **Mock exam 20** — 20 câu phân bổ theo tỉ lệ đề thi thật
   - **Weekly self-test** — 10 câu mix độ khó
   - **English drill** — 5 MCQ tiếng Anh (luyện cho đề thi)
4. Chọn ngôn ngữ: EN (khuyên dùng — đề thi bằng tiếng Anh) hoặc VN
5. Nhấn **⚡ Generate quiz** — Claude sẽ viết quiz trong ~30-60 giây

**Màn hình Taking:**
- **MCQ**: chọn đáp án → giải thích hiện ra ngay bên dưới
- **Cloze**: điền từ vào ô trống
- **Open-ended**: viết câu trả lời → nhấn "Reveal key points" → tự chấm ✓/✗

Nhấn **Submit quiz** khi làm xong.

**Nếu Claude CLI không khả dụng:** Dashboard sẽ hiện fallback — copy prompt, paste vào Claude/ChatGPT chat, copy JSON response paste lại vào dashboard.

**Màn hình Results:**
- Điểm số + phần trăm
- Danh sách câu sai — mỗi câu có nút **+ weak spot** (tạo file weak spot trong `04-Weak-Spots/` với 1 click)
- Quiz được lưu vào `03-Quiz/Quiz-YYYY-MM-DD-<topic>.md`
- Điểm quiz được tự động cập nhật vào daily note hôm nay

### Bước 5: Xem lại & cải thiện

- **📝 Reflections**: xem timeline các bài Feynman đã viết, lọc theo domain hoặc "low-rated only" (chỉ xem ngày tự đánh giá ≤2☆ — những ngày bạn thấy khó)
- **🪨 Weak Spots**: bảng các lỗ hổng kiến thức, sắp xếp theo severity. Resolve khi đã hiểu (1 click). Quick-add để thêm thủ công
- **🎯 Domains**: xem gap từng domain. ⚠ **Overconfident flag** = khi self-rating cao hơn hẳn quiz score — bạn *nghĩ* mình hiểu nhưng quiz chứng minh ngược lại. Đây là rủi ro lớn nhất khi đi thi

## 📊 Các trang

| Trang | Mục đích | Khi nào dùng |
|---|---|---|
| **📈 Progress** | Tổng quan: KPI, đường cong readiness, heatmap | Mỗi sáng — xem mình có đang đúng tiến độ không |
| **✍️ Today** | Form nhật ký + Feynman + checklist | Sau mỗi buổi học — log những gì đã làm |
| **🎯 Domains** | Gap từng domain, overconfidence flag | Cuối tuần — review domain nào đuối nhất |
| **🧠 Quiz** | Claude sinh quiz từ bài học, chấm điểm | Sau khi đọc xong 1 chương — kiểm tra hiểu |
| **📝 Reflections** | Timeline các bài Feynman | Cuối tuần — đọc lại những gì đã hiểu |
| **🪨 Weak Spots** | Quản lý lỗ hổng kiến thức | Mỗi khi quiz phát hiện gap — resolve dần |

## 🔧 Cách dashboard hoạt động

Dashboard **đọc/ghi trực tiếp** file markdown trong `../gh600-study-system/`:

```
gh600-study-system/
├── 01-Daily/          ← Today page ghi daily note
├── 03-Quiz/           ← Quiz page lưu quiz đã làm
├── 04-Weak-Spots/     ← Quiz page + Weak Spots page tạo/resolve weak spot
├── 05-Mock-Exam/      ← Progress page đọc điểm mock exam
└── Templates/         ← Today page dùng template để tạo note mới
```

- **Không có database riêng** — mọi thứ là file markdown, Obsidian đọc được ngay
- **Ghi an toàn**: chỉ sửa các field đã biết, giữ nguyên mọi thứ khác (kể cả flashcard `<!--SR:...-->`)
- **.bak backup**: lần đầu sửa file trong ngày → tạo bản backup trong thư mục temp
- **Quiz generation**: chạy `claude -p` với prompt từ `Prompt-Library.md`, parse JSON response

## 🧪 Tests

```bash
npm test    # Node --test built-in, không cần cài thêm gì
            # 35 tests, 0 failures
```

## 🛠️ Cấu trúc thư mục

```
gh600-dashboard/
├── server.js          Express API, 11 routes
├── config.json        Cấu hình (ngày thi, domain targets...)
├── lib/
│   ├── config.js      Load/validate/update config
│   ├── vault.js       Đọc/ghi markdown (daily notes, weak spots, mock exams, lessons)
│   ├── metrics.js     Tính toán (curve, gap, streak, heatmap, dashboard payload)
│   └── quiz.js        Prompt assembly, JSON extraction, grading, Claude CLI job runner
├── public/
│   ├── index.html     SPA shell
│   ├── styles.css     CSS custom properties + responsive grid
│   └── js/
│       ├── api.js     9 fetch wrappers
│       ├── main.js    Hash router (6 trang)
│       └── pages/     progress.js, today.js, domains.js, quiz.js, reflections.js, weakspots.js
└── test/              35 tests (config, vault, metrics, quiz, api)
```

## ❓ FAQ

**Q: Tôi quên không điền Today page 1 ngày, có sao không?**
A: Không sao. Ngày không có daily note sẽ hiển thị màu xám trên heatmap. Streak sẽ reset về 0. Chỉ cần resume bình thường hôm sau.

**Q: Tự đánh giá self-rating sao cho đúng?**
A: Dùng quiz score để calibrate. Nếu self-rating 4☆ mà quiz chỉ đạt 50% → bạn đang overconfident. Dashboard sẽ gắn cờ ⚠. Giảm self-rating xuống 2-3☆ và học lại domain đó.

**Q: Quiz không generate được vì không có Claude CLI?**
A: Dashboard hiển thị fallback — copy prompt, paste vào Claude/ChatGPT chat, copy JSON response paste lại. Hoạt động với mọi AI tool.

**Q: Tôi muốn đổi ngày thi?**
A: Vào trang Progress, kéo xuống Settings card, đổi ngày → Save. Hoặc sửa trực tiếp `config.json`.

**Q: Làm sao để mock exam xuất hiện trên dashboard?**
A: Tạo file markdown trong `05-Mock-Exam/` với frontmatter: `date`, `score`, `weakest-domain`, `mock-number`. Dashboard sẽ tự động parse và hiển thị.

**Q: Có cần Obsidian để dùng dashboard không?**
A: Không. Dashboard đọc/ghi file markdown trực tiếp. Obsidian chỉ cần để xem lại note, làm flashcard SRS. Dashboard và Obsidian có thể chạy cùng lúc.

**Q: File daily note bị hỏng thì sao?**
A: Dashboard tự tạo `.bak` trong thư mục temp mỗi ngày trước khi ghi. Nếu có vấn đề, backup nằm ở `%TEMP%/gh600-dashboard-bak/`.
