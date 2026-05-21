---
tags: [gh600, system, prompts]
---

# 🤖 AI Prompt Library

> Tất cả prompt dùng để học GH-600 với Claude/ChatGPT/Copilot. Copy nguyên xi, paste vào AI, thay phần `[BRACKET]`.

---

## 📝 PROMPT 1 — Sinh Quiz Scenario từ Note (dùng hàng ngày)

```
Bạn là examiner của kỳ thi GH-600 GitHub Agentic AI Developer. 
Dựa trên nội dung sau, hãy tạo:

1. 3 câu trắc nghiệm scenario-based (4 đáp án A/B/C/D)
   - Câu hỏi PHẢI là tình huống thực tế ("Bạn là X, đang làm Y, gặp Z, làm gì?"), KHÔNG hỏi định nghĩa
   - Sau mỗi câu, giải thích vì sao mỗi đáp án đúng/sai
   - Phân bổ độ khó: 1 dễ, 1 trung bình, 1 khó

2. 1 tình huống mở (open-ended), không có đáp án sẵn
   - Mô tả vấn đề, hỏi cách tiếp cận
   - Liệt kê các "key points" mà 1 câu trả lời tốt phải đề cập

3. 5 cloze deletion ngắn cho thuật ngữ then chốt
   - Dùng format {{c1::từ-cần-điền}}
   - Mỗi câu chỉ giấu 1-2 từ quan trọng

Format trả lời bằng markdown, mỗi phần có heading rõ ràng.

[PASTE NỘI DUNG NOTE]
```

---

## 🧠 PROMPT 2 — Feynman Validator (kiểm tra hiểu)

```
Tôi vừa giải thích khái niệm [TÊN KHÁI NIỆM] bằng lời mình như sau. 
Hãy đánh giá:

1. Phần nào tôi nói SAI hoặc KHÔNG CHÍNH XÁC? (chỉ ra cụ thể)
2. Phần nào tôi BỎ SÓT mà 1 GH-600 candidate phải biết?
3. Phần nào tôi NÓI ĐÚNG nhưng có thể nói sâu hơn?
4. Cho tôi 1 đoạn giải thích "gold standard" để so sánh.

Đừng khen sáo. Tôi cần feedback thật để pass GH-600.

Phần giải thích của tôi:
"""
[PASTE PHẦN FEYNMAN]
"""
```

---

## 🎯 PROMPT 3 — Sinh Mock Exam 20 câu

```
Bạn là examiner GH-600. Tạo 20 câu hỏi mock exam theo phân bổ chính xác:

- 7 câu MCP Servers (heaviest domain)
- 3 câu Agent Workflows & Execution
- 3 câu Multi-agent Orchestration
- 3 câu AI-assisted Dev với Copilot
- 2 câu Human-in-the-loop & Supervision
- 2 câu AI Governance

Yêu cầu:
- 4 đáp án A/B/C/D, chỉ 1 đúng
- Câu hỏi PHẢI là tình huống thực tế
- Độ khó: 30% dễ, 50% trung bình, 20% khó
- Cuối mỗi câu: đáp án đúng + giải thích 2-3 dòng
- Ghi rõ "Domain: ..." trước mỗi câu

Trả lời theo format markdown table hoặc list, sao cho tôi dễ in/copy.

Nội dung tham khảo:
"""
[PASTE NHIỀU CHƯƠNG NOTE]
"""
```

---

## 🪨 PROMPT 4 — Đào sâu Weak Spot

```
Tôi đang yếu khái niệm [TÊN KHÁI NIỆM] trong GH-600. 
Cụ thể tôi không trả lời được những câu sau:
- [Câu hỏi 1 không trả lời được]
- [Câu hỏi 2]

Hãy giúp tôi master nó:

1. Giải thích khái niệm từ đầu, đi từ "vì sao tồn tại" đến "hoạt động ra sao"
2. 3 analogy/metaphor để dễ nhớ
3. 2 ví dụ cụ thể (kèm code/config nếu phù hợp)
4. Trả lời cụ thể từng câu hỏi tôi không hiểu ở trên
5. 3 misconception phổ biến cần tránh
6. Cách phân biệt với các khái niệm tương tự
7. 5 flashcard ngắn (Q::A format) để tôi ôn

Trả lời thẳng vào vấn đề, không cần lịch sự.
```

---

## 🔗 PROMPT 5 — Tạo Mind Map (concept relations)

```
Cho 1 mind map text-based về [DOMAIN/TOPIC] trong GH-600, format markdown bullet hierarchy.

Yêu cầu:
- Root = topic chính
- 5-7 nhánh chính
- Mỗi nhánh có 2-4 sub-bullet
- Ghi rõ MỐI QUAN HỆ giữa các khái niệm (depends on, alternative to, part of, etc.)
- Đánh dấu (⭐ critical for exam) các topic quan trọng

Output để tôi paste vào Obsidian, dùng được với plugin Mind Map.
```

---

## 🆚 PROMPT 6 — Phân biệt 2 khái niệm dễ nhầm

```
Trong GH-600, tôi hay nhầm giữa [KHÁI NIỆM A] và [KHÁI NIỆM B]. 

Hãy phân biệt rõ:

1. Bảng so sánh ngắn (5-7 dimension)
2. Khi nào DÙNG A thay vì B (3 use case)
3. Khi nào DÙNG B thay vì A (3 use case)
4. Câu hỏi tự test để biết tôi đã phân biệt được hay chưa

Trả lời ngắn gọn, đậm key word.
```

---

## 💻 PROMPT 7 — Hands-on Practice (code/config)

```
Cho tôi 1 bài tập hands-on để thực hành [TOPIC] trong GH-600.

Format:
1. Bối cảnh thực tế (1 đoạn ngắn)
2. Yêu cầu cụ thể (checklist 3-5 items)
3. Code/config skeleton để tôi điền vào
4. Đáp án mẫu để so sánh sau khi làm xong
5. 2-3 follow-up questions để mở rộng

Tôi muốn LÀM, không phải đọc lý thuyết.
```

---

## 🔄 PROMPT 8 — Generate Flashcard từ Note (nếu không dùng SRAI)

```
Sinh flashcard từ nội dung sau, theo format plugin Obsidian Spaced Repetition:

- Câu hỏi đơn giản 1 dòng: `Câu hỏi::Câu trả lời`
- Câu phức tạp: dùng multi-line
  ```
  Câu hỏi dài
  ?
  Câu trả lời dài
  ```
- Cloze cho thuật ngữ: `Định nghĩa với ==từ-bị-che==`

Yêu cầu:
- 1 thẻ = 1 ý duy nhất (atomic principle)
- Câu hỏi MỞ chứ không Yes/No
- Tránh các câu chỉ đọc note là trả lời được — phải đòi hỏi NHỚ
- Tối đa 15 thẻ cho note này

[PASTE NOTE]
```

---

## 🎓 PROMPT 9 — Cuối tuần: Self-test toàn diện

```
Tôi học GH-600 tuần này về: [LIST DOMAIN/TOPIC]

Hãy hỏi tôi 10 câu self-test, MIX độ khó và domain:
- 3 câu khái niệm cơ bản
- 4 câu scenario thực tế
- 2 câu so sánh/phân biệt
- 1 câu "thiết kế hệ thống" mở

Hỏi từng câu một, ĐỪNG cho đáp án trước. Sau khi tôi trả lời, mới chấm và giải thích.
Câu nào tôi sai → hỏi 1 follow-up question đào sâu.

Bắt đầu với câu 1.
```

---

## 📅 PROMPT 10 — Lập kế hoạch tuần

```
Tôi đang học GH-600. Trạng thái hiện tại:

- Đã học: [LIST DOMAIN/TOPIC ĐÃ COVER]
- Còn lại: [LIST CHƯA COVER]
- Weak spots top 3: [LIST]
- Thời gian/ngày: [60-90 phút]
- Ngày thi dự kiến: [DATE]

Hãy lập kế hoạch chi tiết cho 7 ngày tới:
- Mỗi ngày: domain nào, file/chương nào, ước lượng thời gian
- Cuối tuần: 1 buổi mock + review
- Cân bằng: học mới vs review vs weak-spot
- Áp dụng nguyên tắc INTERLEAVING (xen kẽ domain, không học 1 domain liên tục cả tuần)

Format: table 7 hàng.
```

---

## 🎁 BONUS — Prompt Tiếng Anh (để luyện cho exam EN)

> Đề thi GH-600 bằng tiếng Anh, nên thỉnh thoảng cần luyện bằng EN.

```
You are a GH-600 GitHub Agentic AI Developer exam writer.

Generate 5 scenario-based multiple choice questions in English on the topic of [TOPIC].

Requirements:
- Each question = realistic workplace scenario (DevOps engineer, security engineer, etc.)
- 4 options, only 1 correct
- After each question: correct answer + 2-3 sentence explanation
- Mix difficulty: 1 easy, 3 medium, 1 hard
- Use exam-style vocabulary (governance, scoping, orchestration, etc.)

Reference content:
"""
[PASTE NOTE]
"""
```

---

## 🛠️ Tip dùng prompt hiệu quả

1. **Luôn paste context cụ thể** — đừng hỏi chung chung "MCP là gì", paste note rồi hỏi "dựa trên đoạn này, hỏi tôi 3 câu"
2. **Đòi feedback thẳng** — "đừng khen, chỉ ra chỗ sai"
3. **Lưu câu trả lời tốt** — vào file weak-spot hoặc quiz
4. **Multi-turn** — không hài lòng câu đầu? "Đào sâu hơn câu 2", "Cho ví dụ khác"
5. **Đổi model** — Claude tốt cho giải thích sâu, ChatGPT/GPT-4 tốt cho code, Copilot tốt cho hands-on trong VS Code

---

## 🔗 Liên kết

- [[README]]
- [[Templates/Daily-Template]]
- [[Templates/Quiz-Template]]
