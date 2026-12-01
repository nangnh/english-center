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


## Giai đoạn 2: Unit 5–16 (run `2026-11-29-lessons-unit-5-16`, 29–30/11/2026)
Quyết định: `design.md` mục "Giai đoạn 2". Bằng chứng kiểm thử chạy trong worktree ngày 30/11/2026: `npx vitest run` 865/865 pass, `npm run typecheck` và `npm run lint` sạch, `validate-content.ts` 622 câu / 24 vòng / 16 bài, 0 FAIL.

- [x] T-1. Đề xuất quyết định D-1…D-12 (`content-decisions-proposal.md`). Bằng chứng: Cổng A đóng 29/11/2026.
- [x] T-2. `badges.ts` theo `LESSONS`; `examPool()` chỉ lấy `MOCK_EXAM_LESSON_IDS`. Bằng chứng: `badges-lessons.test.ts`, `exam-pool-lessons.test.ts` pass.
- [x] T-3. Hàng rào hash tập con Unit 1–4 + snapshot sb-*, vòng lesson-01…04. Bằng chứng: `sentence-builder-regression.test.ts` 12/12 pass, giữ chuỗi `bebbd8e4…`.
- [x] T-4. Đề xuất dữ liệu + bộ lọc tự động (`lesson-proposals.md`, `filter-report.md`, `sources.md`). Bằng chứng: `filter-report.md`, Cổng B duyệt.
- [x] T-5. Tranh Unit 5–16 (thay bằng Stitch/Noto theo D-13, C-0…C-0c). Bằng chứng: kiểm SVG an toàn + asset/alt trong `lessons-unit-5-16.test.ts` pass; người dùng duyệt ảnh `contact-sheet-final.png` (Cổng C).
- [x] T-6. Test cho T-2. Bằng chứng: 2 file test trên pass (6 + 5 ca).
- [x] T-7. Kiểm duyệt lớp 2 (`proposals-review.md`). Bằng chứng: Cổng B xử lý các mục CT-xx.
- [x] T-8. Reviewer độc lập (`independent-review-report.md`). Bằng chứng: Cổng B xử lý IR-xx, Q1–Q8.
- [x] T-9. Sinh dữ liệu: 16 bài, `g-085`…`g-343`, vòng `lesson-05…16`. Bằng chứng: `lessons-unit-5-16.test.ts` 133/133, `lesson-content.test.ts` 33/33 pass, `validate-content.ts` 0 FAIL.
- [x] T-10. Ngoại lệ hẹp "café" trong `validate-content.ts`. Bằng chứng: `validate-content.ts` 0 FAIL với "At the café"; ca "café" trong `lesson-content.test.ts` pass.
- [x] T-11. Test dữ liệu Unit 5–16. Bằng chứng: `lessons-unit-5-16.test.ts` pass.
- [x] T-12. Content review sau khi sinh (`content-review-report.md`). Bằng chứng: Cổng C đóng 30/11/2026.
- [x] T-13. UI 16 thẻ: không cần sửa `LessonCard`/`LessonsClient` (render theo `LESSONS`). Bằng chứng: `lessons-unit-5-16-ui.test.tsx` 20/20 pass. Tràn chữ 360px kiểm ở T-15 (pass).
- [x] T-14. Test UI Testing Library. Bằng chứng: `lessons-unit-5-16-ui.test.tsx` 20/20 pass.
- [x] T-15. E2E `lessons.spec.ts` (16 thẻ, 360px và 1440×760, bàn phím Unit 13/16). Bằng chứng: e2e toàn bộ 100 passed, 8 skipped trên bản build cổng 3200.
- [x] T-16. `npm run audio:gen` một lần: 220 mới, 185 tái dùng, 0 lỗi. Bằng chứng: `audio-gen-report.md` (`shasum` mp3 cũ OK, `audio-coverage.test.ts` 9/9 lúc chạy).
- [x] T-17. Ca "covers the Unit 5–16 lesson words explicitly" trong `audio-coverage.test.ts` pass (bỏ `questionEn` của listening-choice khỏi danh sách trực tiếp vì app chỉ hiển thị, không phát). Bằng chứng: vitest 865/865.
- [x] T-18. README, `design.md`, `tasks.md` (bản này).
- [x] Review code, QA cuối (gồm `npm run test:e2e`) và phát hành. Bằng chứng (run `.ai/runs/2026-11-29-lessons-unit-5-16`, state COMPLETED, merge 30/11/2026): `qa-report.json` build/lint/typecheck/unit/e2e pass (unit 886/886, e2e 120 passed, 8 skipped); `reviews/code-reviewer.json` chỉ còn 2 P2, `reviews/content-reviewer.json` P1 CT-01 đã giải quyết, `validate-content` 0 FAIL; `reviews/design-auditor.json` approved (P2 chuyển sang TD-22…25, đã làm ở v0.4.1). Phát hành v0.4.0 (commit `543231e`).
