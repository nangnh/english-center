---
name: content-review
description: "Rà soát và đánh giá chất lượng nội dung dạy học lớp 2 (câu hỏi, quiz, bài học): đúng tiếng Anh, đúng tiếng Việt, phù hợp lứa tuổi, đúng đáp án. Dùng khi review nội dung, kiểm tra quiz, đánh giá bài học, content review, hoặc trước khi sửa src/data."
---

# Rà soát chất lượng nội dung (lớp 2)

Mục tiêu: đảm bảo nội dung dạy học đúng, chuẩn và phù hợp trẻ 7–8 tuổi TRƯỚC khi coi là hoàn tất. Luôn tuân thủ nguyên tắc trong steering `content-quality.md`: KHÔNG tự ý thay đổi nội dung sư phạm — chỉ báo cáo và chờ xác nhận.

## Phạm vi dữ liệu
- `src/data/questions.json` — ngân hàng câu hỏi (7 dạng).
- `src/data/rounds.json` — cấu trúc vòng (20 câu / 4 chặng).
- Văn bản học hiển thị trong `src/components/**` và `src/app/**`.
- Đối chiếu với `.kiro/reference/lession english grade 2.md` (bài, phonics, từ vựng) và `.kiro/reference/ioe-method.md` (dạng bài).

## Quy trình 4 bước
1. **Kiểm tự động**: chạy script validate để bắt lỗi cấu trúc và lỗi máy phát hiện được.
   ```bash
   npx tsx .kiro/skills/content-review/validate-content.ts
   ```
   Nếu dự án chưa có `tsx`, dùng `npx ts-node` hoặc chạy qua test runner có sẵn. Sửa mọi lỗi FAIL trước khi review thủ công.
2. **Rà thủ công theo checklist** bên dưới cho từng câu (hoặc từng câu mới/đã đổi).
3. **Lập báo cáo**: liệt kê từng vấn đề theo `id`, loại lỗi, trích dẫn nội dung sai, lý do, và đề xuất sửa. Phân loại: Blocker (sai kiến thức/đáp án), Lỗi (chính tả/ngữ pháp), Góp ý (diễn đạt).
4. **Chờ xác nhận** cho mọi thay đổi nội dung sư phạm. Chỉ tự sửa lỗi hiển nhiên & an toàn (ký tự lỗi, khoảng trắng thừa) và phải ghi lại.

## Checklist chung (mọi câu)
- [ ] `promptVi` đúng chính tả tiếng Việt, có dấu đầy đủ, ngắn gọn, thân thiện với trẻ.
- [ ] `explanationVi` giải thích đúng, khớp đáp án đúng, không lộ nhầm.
- [ ] Nghĩa Việt ↔ từ Anh khớp đúng ngữ cảnh.
- [ ] Từ vựng nằm trong tầm lớp 2 và trong phạm vi chủ đề đã chốt.
- [ ] `difficulty` (1–3) tương xứng độ quen thuộc của từ.
- [ ] Nội dung trong sáng, tích cực, không bạo lực/định kiến.
- [ ] Chính tả & từ vựng tiếng Anh nhất quán theo tiếng Anh-Mỹ (color, gray, eraser, pants, soccer, cookie, mom...). Không trộn lẫn British.

## Checklist theo dạng câu
- **choice / picture-choice / listening-choice**: đúng 1 đáp án đúng; `correctOptionId` trỏ tới option có thật; các distractor cùng nhóm nghĩa/loại từ và KHÔNG có cái nào vô tình cũng đúng; `questionEn` đúng ngữ pháp. Với `picture-choice`: mỗi option có `asset` tồn tại trong `public/illustrations/` và `alt` mô tả đúng. Với `listening-choice`: `speechTextEn` tự nhiên, `readingFallback` không lộ sớm đáp án.
- **matching**: đúng 3 cặp; mỗi `leftEn` ↔ `rightVi` chính xác; không có cặp mơ hồ ghép chéo được.
- **fill**: `questionEn` có đúng một chỗ trống `___`; `acceptedAnswers` bao phủ các cách viết hợp lệ (hoa/thường) và không nhận nhầm đáp án sai.
- **spell-fill**: `blankIndexes` nằm trong độ dài `answerEn`; từ sau khi điền đúng chính tả; số ô khuyết hợp lý với lớp 2.
- **unscramble**: `answerEn` đúng chính tả; độ dài từ phù hợp (không quá dài để xáo trộn gây nản).

## Kiểm cấp vòng (rounds.json)
- [ ] Mỗi vòng đủ số câu quy định; mọi `questionIds` trỏ tới câu có thật.
- [ ] Không trùng câu trong cùng vòng; phân bố dạng câu và độ khó hợp lý.
- [ ] `passScore`, `stageSize`, `durationSeconds` đúng cấu hình thiết kế.

## Nguyên tắc khi báo cáo
- Luôn nêu `id` cụ thể để người dùng tra được.
- Không khẳng định "tất cả đã đúng" nếu chưa kiểm hết từng tiêu chí; nêu rõ phần nào chưa kiểm được và vì sao.
- Trình bày đề xuất sửa dưới dạng "hiện tại → đề xuất" để người dùng dễ duyệt.
