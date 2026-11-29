# Tasks — Bài học Global Success (thí điểm Unit 1–4)
Làm lần lượt. Thứ tự: 0 → 1 → 2 → 3 → 4 → 4b → 5 … Sau mỗi nhóm: chạy test phù hợp, chỉ tick khi có bằng chứng. Không deploy.

- [x] 0. Chốt hướng English-first: không cần nghĩa Việt. Pilot Unit 1–4 đều là danh từ cụ thể, vẽ được. Đã cập nhật steering `content-quality.md` (mục “Ngôn ngữ giảng dạy: English-first, hình ảnh trước”).
- [x] 0b. Cập nhật skill content-review và `validate-content.ts` để chấp nhận `promptEn`/`explanationEn` cho nội dung `g-` và kiểm tra tiếng Anh/hình thay vì tiếng Việt.
- [x] 1. Types + data: thêm `Lesson`, `LessonWord` (không có vi), `lessonId`, `promptEn`/`explanationEn`, `rightAsset`/`rightAlt`, nới `promptVi`/`explanationVi`/`rightVi` thành tùy chọn có ràng buộc “Vi hoặc En”, `Topic "lessons"` (ẩn khỏi `/topics`), `Round.kind`; cập nhật `TOPIC_LABELS_VI`, `validation` (R: L1, L2, L3).
- [x] 2. Loader: `lessons.json`, `lesson-questions.json`, `lesson-rounds.json` (ban đầu rỗng hợp lệ); gộp trong `src/data/index.ts`, thêm getter; test data (L1, L3).
- [x] 3. Mở khóa: tách vòng thi và vòng bài trong `engine`/`storage`/`session`; test không hồi quy chuỗi 8 vòng và vòng bài luôn mở (L3, L6).
- [x] 4. Tranh: vẽ SVG cho 12 từ Unit 1–4 (mọi từ cần hình), có `alt` tiếng Anh (L5).
- [x] 4b. UI tương thích: `PlayClient`, `ResultsClient`, `MatchingRenderer`, `ListeningRenderer` hiển thị En khi có, ảnh cho cặp nối; test renderer câu cũ không đổi (L2).
- [x] 5. Sinh nội dung: `lessons-source.ts` + `generate-lessons.ts`; sinh `g-` và `lesson-01…04`; dừng nếu từ thiếu hình (L1, L2, L3).
- [x] 6. Content review: chạy skill content-review + `validate-content.ts` cho dữ liệu mới, báo từng tiêu chí; chờ người dùng duyệt các điểm nghi vấn (L7).
- [x] 7. UI: `/lessons`, `/lessons/?unit=N` (thẻ từ, Nghe, Luyện bài, Luyện nhanh 5 câu), lối vào ở trang chủ; `/play` hỗ trợ `lesson-0N` và `quick-lesson-0N`; responsive 360px (L4).
- [x] 8. Tiến bộ/huy hiệu: điểm tốt nhất theo bài, huy hiệu hoàn thành bài (L6).
- [x] 9. Âm thanh: cập nhật `extract.ts` nếu cần, chạy `audio:gen`, kiểm manifest đủ; phonics đọc qua từ ví dụ (L5).
- [x] 10. QA: lint, typecheck, test, build, e2e hành trình “vào bài → học từ → luyện bài”; cập nhật README; báo output thật và giới hạn chưa kiểm.
- [x] 11. Dừng chờ người dùng duyệt thí điểm. Giai đoạn 2 (Unit 5–16, vòng ôn, mẫu câu nếu có) lập tasks riêng sau.

## Đối chiếu trạng thái (29/11/2026, sổ nợ `tech-debt` TD-20)
Các task 0b–11 đã làm qua run orchestrator, không theo từng checkbox ở trên: `2026-11-27-lessons-and-mock-exam` (commit 898eda3, 687e5f8, 05ebf7b), `2026-11-28-lesson-audio` (merge 1fbca3d, gồm task 9) và được người dùng merge vào `main`. Bằng chứng: `qa-report.json` và `content-review-report.md` của các run; tại `main` 2d112b4 có `src/data/lessons.json` (4 bài, 12 từ, đủ SVG), `/lessons`, `tests/e2e/lessons.spec.ts`, `tests/unit/lesson-unlock.test.ts`, `badges-lessons.test.ts`, README mục "Bài học Unit 1–4"; `validate-content.ts` chấp nhận `promptEn` (363 câu, 0 FAIL). Task 11: thí điểm đã được duyệt khi merge; giai đoạn 2 (Unit 5–16) là TD-21 trong `.kiro/specs/tech-debt/requirements.md`.

