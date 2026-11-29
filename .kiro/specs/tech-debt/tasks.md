# Tasks — Đợt 1 sổ nợ
Chỉ đánh dấu khi có bằng chứng kiểm thử. Các task không phụ thuộc nhau trừ khi ghi rõ.

- [x] 0. Người dùng duyệt sổ nợ và phạm vi đợt 1; Q1, Q2, Q3 duyệt theo đề xuất (29/11/2026).
- [x] 1. TD-01: `enLang()` + `lang` cho văn bản tiếng Anh ở `PlayClient`, `MockExamClient`, `ResultsClient`, `ListeningRenderer`, `FillRenderer`. Test: `tests/unit/lang-en.test.tsx` (5 test).
- [x] 2. TD-04: bỏ `!isSubmitted` ở nút Nghe thẻ đề. Test: e2e "nút Nghe ở thẻ đề sau khi nộp" trong `g1-no-scroll.spec.ts`.
- [x] 3. TD-07: `promptImageOf()` trong `generate.ts`; `cmp` `questions.json`/`rounds.json` giống từng byte (sau khi đồng bộ alt cũ trong `source.ts`, xem design.md).
- [x] 4. TD-08: `g1-no-scroll.spec.ts` lấy câu G1 theo chủ đề family/numbers (26 câu, khớp đúng tập id cũ), chặn dưới ≥26, bỏ assertion vô nghĩa.
- [x] 5. TD-05, TD-06: đo lại thấy còn lỗi; sửa trong `globals.css` + `PlayClient`. Đo sau sửa: 1440×760 tranh 192px, không cuộn; 360×740 thanh không che đáp án A khi chưa chọn. `g1-no-scroll` xanh.
- [x] 6. TD-02: mục "Đề thi thử" trên `/progress`, `MockExamBestList`, `clearMockExamStore`. Test: `tests/unit/mock-exam-progress.test.tsx` (5 test), 2 e2e mới trong `progress.spec.ts`.
- [x] 7. TD-03: `extraAnswers` trong bộ sinh; f-160/f-161/f-165 nhận mom/dad/grandma. Test: `tests/unit/family-us-answers.test.ts`; `validate-content.ts` 363 câu, 0 FAIL (1 WARN u-187 có sẵn).
- [x] 8. QA (29/11/2026, local): typecheck pass; lint "No ESLint warnings or errors"; unit 49 file / 689 test pass; e2e 83 passed, 7 skipped (1 skip mới: test TD-04 chỉ chạy desktop); `next build` pass.
- [x] 9. TD-20: đánh dấu `global-success-lessons/tasks.md`, `ui-v2-stitch/tasks.md` G1/G2 kèm dẫn chứng; đóng mục audio cũ và CR-6 trong backlog `global-success-lessons/design.md`. Sổ nợ cập nhật trạng thái.

## Đợt 2
- [x] 10. TD-11: `LessonCard` pastel + thẻ chào + CTA cuối trang. Test: `lessons.spec.ts` kiểm thẻ chào, `/p/`, "3 từ mới", tên bài không tràn ở 360px.
- [x] 11. TD-13: ẩn hàng chữ đã dùng hết sau khi nộp. Test: e2e mới trong `letter-games.spec.ts` (4 câu, mỗi Unit một câu, 0px cuộn).
- [x] 12. TD-14: `sentence-builder-regression.test.ts` dùng snapshot nội tuyến, không cần git.
- [x] 13. TD-17: cột Nhóm của odd-one-out. Test: `content-filter.test.ts`.
- [x] 14. QA (29/11/2026, local): typecheck pass; lint sạch; unit 49 file / 688 test pass (bớt 1 test kiểm git của TD-14); `next build` pass; e2e 84 passed, 8 skipped (skip mới: test TD-13 chỉ chạy desktop).
- [x] 15. TD-10: suất 30/20 trong `boundHistory` (`src/lib/storage.ts`). Test: 5 test mới trong `storage.test.ts`; unit 693 pass, e2e 84 passed / 8 skipped, build pass.
- [x] 16. TD-09: đóng, giữ nguyên; thêm ghi chú `python3` cho e2e vào README.
- [x] 17. TD-12: nút loa ở header bài học và đề thi thử. Test: e2e mới trong `lessons.spec.ts` (tắt ở `/lessons` thì `/lessons/?unit=1` và `/play/?round=lesson-01` cũng tắt), kiểm nút loa trong `mock-exam.spec.ts`. Unit 693 pass; e2e 86 passed / 8 skipped; build pass.
- [x] 18. TD-15: đóng, chấp nhận hành vi hiện tại (không đổi code).
- [x] 19. TD-16: phát lời khen ở kết quả đề thi thử. mp3 đã có đủ, không cần tạo. Test: 2 e2e mới trong `mock-exam.spec.ts` (nộp bài trống phát đúng mp3 "Nice try! Let's practice more."; tắt loa thì không phát). Unit 693 pass; e2e 90 passed / 8 skipped; typecheck, lint, build pass.

