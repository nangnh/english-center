# Tasks — Bài học Global Success (thí điểm Unit 1–4)
Làm lần lượt. Thứ tự: 0 → 1 → 2 → 3 → 4 → 4b → 5 … Sau mỗi nhóm: chạy test phù hợp, chỉ tick khi có bằng chứng. Không deploy.

- [x] 0. Chốt hướng English-first: không cần nghĩa Việt. Pilot Unit 1–4 đều là danh từ cụ thể, vẽ được. Đã cập nhật steering `content-quality.md` (mục “Ngôn ngữ giảng dạy: English-first, hình ảnh trước”).
- [ ] 0b. Cập nhật skill content-review và `validate-content.ts` để chấp nhận `promptEn`/`explanationEn` cho nội dung `g-` và kiểm tra tiếng Anh/hình thay vì tiếng Việt.
- [ ] 1. Types + data: thêm `Lesson`, `LessonWord` (không có vi), `lessonId`, `promptEn`/`explanationEn`, `rightAsset`/`rightAlt`, nới `promptVi`/`explanationVi`/`rightVi` thành tùy chọn có ràng buộc “Vi hoặc En”, `Topic "lessons"` (ẩn khỏi `/topics`), `Round.kind`; cập nhật `TOPIC_LABELS_VI`, `validation` (R: L1, L2, L3).
- [ ] 2. Loader: `lessons.json`, `lesson-questions.json`, `lesson-rounds.json` (ban đầu rỗng hợp lệ); gộp trong `src/data/index.ts`, thêm getter; test data (L1, L3).
- [ ] 3. Mở khóa: tách vòng thi và vòng bài trong `engine`/`storage`/`session`; test không hồi quy chuỗi 8 vòng và vòng bài luôn mở (L3, L6).
- [ ] 4. Tranh: vẽ SVG cho 12 từ Unit 1–4 (mọi từ cần hình), có `alt` tiếng Anh (L5).
- [ ] 4b. UI tương thích: `PlayClient`, `ResultsClient`, `MatchingRenderer`, `ListeningRenderer` hiển thị En khi có, ảnh cho cặp nối; test renderer câu cũ không đổi (L2).
- [ ] 5. Sinh nội dung: `lessons-source.ts` + `generate-lessons.ts`; sinh `g-` và `lesson-01…04`; dừng nếu từ thiếu hình (L1, L2, L3).
- [ ] 6. Content review: chạy skill content-review + `validate-content.ts` cho dữ liệu mới, báo từng tiêu chí; chờ người dùng duyệt các điểm nghi vấn (L7).
- [ ] 7. UI: `/lessons`, `/lessons/?unit=N` (thẻ từ, Nghe, Luyện bài, Luyện nhanh 5 câu), lối vào ở trang chủ; `/play` hỗ trợ `lesson-0N` và `quick-lesson-0N`; responsive 360px (L4).
- [ ] 8. Tiến bộ/huy hiệu: điểm tốt nhất theo bài, huy hiệu hoàn thành bài (L6).
- [ ] 9. Âm thanh: cập nhật `extract.ts` nếu cần, chạy `audio:gen`, kiểm manifest đủ; phonics đọc qua từ ví dụ (L5).
- [ ] 10. QA: lint, typecheck, test, build, e2e hành trình “vào bài → học từ → luyện bài”; cập nhật README; báo output thật và giới hạn chưa kiểm.
- [ ] 11. Dừng chờ người dùng duyệt thí điểm. Giai đoạn 2 (Unit 5–16, vòng ôn, mẫu câu nếu có) lập tasks riêng sau.
