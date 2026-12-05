# Yêu cầu — Sổ nợ kỹ thuật và đợt 1 (CT-05, CR-6, g1-polish)
Đọc cùng steering (product, content-quality, tech, agent-workflow). Lập ngày 29/11/2026 từ: backlog trong `.kiro/specs/global-success-lessons/design.md`, "Vấn đề đã biết" của release notes các run `2026-11-23-g1-picture-prompts`, `2026-11-27-lessons-and-mock-exam`, `2026-11-28-lesson-audio`, `2026-11-28-sentence-builder`, và `ui-v2-stitch/tasks.md`. Trạng thái từng mục đã đối chiếu lại với code tại `main` (2d112b4), trừ các mục ghi "chưa kiểm lại".

## Sổ nợ (toàn bộ)
Mã `TD-xx` là mã chung của sổ này; cột "Mã gốc" là mã trong review/run cũ để truy ngược.

| Mã | Mã gốc | Loại | Mức | Nội dung | Trạng thái 29/11 | Cổng | Đợt |
|---|---|---|---|---|---|---|---|
| TD-01 | CT-05 | Truy cập | P2 | Văn bản tiếng Anh (`promptEn`, `questionEn`, `explanationEn`) hiển thị trong trang `lang="vi"` mà không có `lang="en"`, trình đọc màn hình có thể đọc giọng Việt | **Xong 29/11** | Tự làm | 1 |
| TD-02 | CR-6 | Tính năng | P2 | Bảng 5 lần thi thử tốt nhất mới chỉ có ở màn kết quả, chưa có trên `/progress` | **Xong 29/11** (Q2: xóa cả thi thử) | Đã duyệt | 1 |
| TD-03 | CT-1 | Nội dung | P2 | f-160, f-161, f-165 chỉ nhận mother/father/grandmother, chưa nhận mom/dad/grandma | **Xong 29/11** (Q1 duyệt) | Đã duyệt | 1 (g1-polish) |
| TD-04 | DA-2 | UI | P2 | Nút "Nghe" ở thẻ đề biến mất sau khi nộp; chỉ còn "Nghe lại" | **Xong 29/11** (Q3: giữ cả hai nút) | Tự làm | 1 (g1-polish) |
| TD-05 | DA-3 | UI | P2 | Tranh đề chỉ 124px ở 1440×760 dù còn ~200px trống khi chưa làm | **Xong 29/11** (đo lại: còn lỗi trước khi sửa) | Tự làm | 1 (g1-polish) |
| TD-06 | DA-4 | UI | P2 | 360×740: thanh "Kiểm tra" dính đáy che đáp án A, B khi chưa cuộn | **Xong 29/11** (đo lại: còn lỗi trước khi sửa) | Tự làm | 1 (g1-polish) |
| TD-07 | CR-2 | Code | P2 | `scripts/content/generate.ts`: nhánh `promptAsset` lặp ở `makeChoice` và `makeFill` | **Xong 29/11** | Tự làm | 1 (g1-polish) |
| TD-08 | CR-3 | Test | P2 | `tests/e2e/g1-no-scroll.spec.ts`: `expect(byId.size).toBeGreaterThan(0)` vô nghĩa, `G1_RANGES` viết cứng | **Xong 29/11** | Tự làm | 1 (g1-polish) |
| TD-09 | CR-4 (g1) | Build | P2 | `playwright.config.ts` dùng `python3 -m http.server`, bỏ qua prebuild/audio check | **Đóng 29/11**: giữ nguyên, ghi README | Đã duyệt | 2 |
| TD-10 | CR-4 (lessons) | Storage | P2 | Lịch sử 50 lượt dùng chung vòng bài và vòng thi; vòng bài có thể đẩy mất lượt vòng thi | **Xong 29/11** (duyệt tách 30/20) | Đã duyệt | 2 |
| TD-11 | DA-002 | UI | P2 | `/lessons` chưa theo sát thiết kế B (thẻ pastel, mascot, chip "3 từ mới", CTA cố định đáy) | **Xong 29/11** | Tự làm | 2 |
| TD-12 | DA-009 | UI | P2 | Header kiểu thiết kế B (nút loa) cho trang bài học và đề thi thử | **Xong 29/11**: thêm nút loa, không làm avatar | Đã duyệt | 2 |
| TD-13 | — | UI | P2 | Unscramble bài học cuộn 31px ở 1440×760, trạng thái sai lần 2 | **Xong 29/11** (đo lại: 31px ở 11/12 câu) | Tự làm | 2 |
| TD-14 | CR-5 | Test | P2 | `tests/unit/sentence-builder-regression.test.ts` so với commit gắn cứng `b004527`; nên chuyển sang snapshot | **Xong 29/11** | Tự làm | 2 |
| TD-15 | — | Âm thanh | P2 | Câu cũ `c-` "chữ A..G" vẫn đọc Web Speech, không có mp3 vì đề có tiếng Việt | **Đóng 29/11**: chấp nhận, giữ tự đọc như hiện tại | Đã duyệt | 2 |
| TD-16 | — | Âm thanh | P2 | 2 lời khen đề thi thử có mp3 nhưng app chưa phát | **Xong 29/11** (duyệt phát) | Đã duyệt | 2 |
| TD-17 | — | Công cụ | P3 | Báo cáo bộ lọc: cột Nhóm của bảng odd-one-out hiện "-" | **Xong 29/11** | Tự làm | 2 |
| TD-18 | G3 | UI | P3 | Font Nunito chỉ hiện nếu máy đã cài (không tải font từ mạng) | **Đóng 29/11**: người dùng bỏ qua | Hỏi nếu muốn đổi (dependency/asset) | — |
| TD-19 | G4 | QA | P2 | Chưa thử Safari/iPad thật và giọng đọc thật | **Đóng 29/11**: người dùng bỏ qua | Người dùng | — |
| TD-20 | — | Sổ sách | P3 | `global-success-lessons/tasks.md` và `ui-v2-stitch/tasks.md` (G1, G2) chưa đánh dấu dù đã làm qua các run; mục audio cũ trong backlog chưa đóng | **Xong 29/11** | Tự làm (chỉ tài liệu) | 1 |
| TD-21 | — | Tính năng | — | Giai đoạn 2: bài học Unit 5–16 | **Xong 30/11**: run `2026-11-29-lessons-unit-5-16` COMPLETED, v0.4.0 (merge da333de, release 543231e) | **Gate nội dung + phạm vi** | Spec riêng |
| TD-22 | DA-03 (run lessons-unit-5-16, design-auditor) | UI | P2 | Spell-fill: từ dài bị tách 2–3 hàng trên điện thoại (ô 44px, ~5 chữ/hàng; "grandmother" 5+5+1) và 2 hàng ở 1440x760 (`SpellFillRenderer.tsx`); pool unscramble ≥sm cũng vậy. Đề xuất: co ô theo số chữ, sàn 44px | **Xong 30/11** (đợt 3) | Tự làm (UI) | 3 |
| TD-23 | DA-04 (run lessons-unit-5-16, design-auditor) | UI | P2 | Tranh gợi ý spell-fill/unscramble chỉ ~40px trên điện thoại (khung 56px), nhỏ hơn mức 64px đã duyệt; yams, zebu, zoo, village khó nhận ra. Đề xuất: chụp màn hình cỡ thật cho người dùng xem, hoặc tăng khung lên 72px | **Xong 30/11** (đợt 3) | Người dùng xem ảnh chụp | 3 |
| TD-24 | DA-05 (run lessons-unit-5-16, design-auditor) | Truy cập | P2 | Tên bài tiếng Anh ở h1 (`PageHeader` qua `LessonsClient.tsx`) và từ trên thẻ từ (`WordCard.tsx`) thiếu `lang="en"`, trình đọc màn hình đọc giọng Việt. Đề xuất: `lang="en"` cho `<p>` của WordCard, thêm titleLang cho PageHeader | **Xong 30/11** (đợt 3) | Tự làm | 3 |
| TD-25 | DA-07 (run lessons-unit-5-16, design-auditor) | Truy cập | P2 | SVG mới (`question.svg`, `quiz.svg`, `sliding.svg`, `riding.svg`) và nhiều SVG cũ dùng chung `<title id="t">`/`<desc id="d">` với `aria-labelledby="t d"`. Nạp qua `<img>` (alt lấy từ dữ liệu) nên id tách biệt, hiện không lỗi; nếu sau này nhúng SVG nội tuyến thì hai tranh trên cùng màn (chọn tranh, nối cặp) trùng id, tên truy cập sai. Đề xuất: id riêng theo file (vd `question-title`, `question-desc`) khi tạo lại các file này | **Xong 30/11** (đợt 3) | Tự làm | 3 |
| TD-26 | DA-08 (run game-corner, design-auditor) | Truy cập | P2 | Góc chơi, sheet chọn bài (`src/components/games/GameSheet.tsx`): dùng phím mũi tên, `scrollIntoView({block:"nearest"})` canh nhãn sát mép hộp cuộn nên viền focus (4px + offset 2px) bị cắt một cạnh ở mục giữa danh sách. Đề xuất: `scroll-m-1.5` cho nhãn hoặc `scroll-py-1.5` cho hộp cuộn; mở rộng e2e DA-07 để kiểm cả khung viền | **Xong 03/12** | Tự làm (UI) | — |
| TD-27 | CR-06 (run game-corner, code-reviewer) | Code | P2 | `GameSheet.tsx` gọi `el.scrollIntoView` không kiểm hàm tồn tại; jsdom không có hàm này nên unit test tương lai focus radio của sheet sẽ ném TypeError. Đề xuất: kiểm `typeof el.scrollIntoView === "function"` như `PlayClient.tsx` | **Xong 03/12** | Tự làm | — |
| TD-28 | CT-03 (run game-corner, content-reviewer) | Nội dung | P2 | alt/desc tranh yams (lesson-09, `lessons.json`) ghi "Two brown yams in a basket." nhưng hình có ba củ; alt hiện ở bài học và Góc chơi. Đề xuất: "Three brown yams in a basket." | **Xong 03/12** | **Gate nội dung** | — |
| TD-29 | DA-08 (run phonics-practice, design-auditor) | UI | P2 | Luyện âm: `fitWordStyle` (`src/components/phonics/SoundCard.tsx`) co từ dài quá mức; "volleyball" dưới tranh còn 12.8px ở 360px trong khi ô đủ ~16px. Đề xuất: hệ số 0.64 → ~0.55 hoặc sàn 15–16px | Mở 04/12 | Tự làm (UI) | — |
| TD-30 | CT-04 (run phonics-practice, content-reviewer) | Truy cập | P2 | Nhãn đọc màn hình nút loa không thống nhất: `PictureTile.tsx` "Nghe từ kite"/"Không phát được âm thanh từ kite", `SoundCard.tsx` "Nghe từ: kite"/"Không phát được âm thanh: kite". Đề xuất: dùng chung dạng có dấu hai chấm, cập nhật test | Mở 04/12 | Tự làm | — |
| TD-31 | ghi chú code-reviewer (run phonics-practice) | Code | P3 | `src/lib/phonics/validate.ts` dòng 15–23 còn comment "CHỜ GATE-CONTENT" dù C-5, C-6, C-7, C-10 đã duyệt | Mở 04/12 | Tự làm (chỉ comment) | — |
| TD-32 | DA-01 (run daily-review, design-auditor) | UI | P2 | Màn lượt ôn hiện "Câu x/n" hai lần (dưới hàng chấm và trong pill), tiêu đề "Ôn tập" nhỏ hơn thiết kế A (`PlayClient.tsx` ~650–665) | Mở 05/12 | Tự làm (UI) | — |
| TD-33 | DA-02 / CR-01 (run daily-review) | UI | P2 | Lịch 7 ngày (`StreakCalendar.tsx`) xếp cột T2…CN bằng CSS `order`, ngày cũ nhất có thể nằm sau hôm nay, ô hôm nay không đánh dấu; thứ tự nhìn khác thứ tự DOM. Đề xuất: 7 ngày gần nhất trái→phải, đánh dấu hôm nay | Mở 05/12 | **Hỏi người dùng (chạm C-9)** | — |
| TD-34 | DA-03 (run daily-review) | UI | P2 | Màn ôn khi sổ trống khác kiểu màn kết thúc (dán sát mép trên, không tiêu đề, khác nền) (`PlayClient.tsx` ~551–561) | Mở 05/12 | Tự làm (UI) | — |
| TD-35 | CR-02 (run daily-review) | Truy cập | P2 | Khi `ReviewResult` hiện, focus rơi về body; nên chuyển focus tới tiêu đề kết quả | Mở 05/12 | Tự làm | — |
| TD-36 | CR-03 (run daily-review) | Test | P2 | `review-ui.test.tsx:431-436` chấp nhận cả khóa progress lẫn review; `mock-exam-ui.test.tsx` ép `mockExamWrongIds` nên không chứng minh câu sai thật qua UI được ghi | Mở 05/12 | Tự làm | — |
| TD-37 | CR-04 (run daily-review) | Storage | P3 | `review/storage.ts` (cùng mẫu games/phonics) coi `schemaVersion` khác là hỏng và ghi đè; rủi ro khi hạ phiên bản | Mở 05/12 | Hỏi trước (schema) | — |
| TD-38 | DA-04 (run daily-review, ngoài phạm vi) | Truy cập | P2 | Trang Tiến bộ: mô tả huy hiệu chưa đạt chỉ 3.44:1 do `opacity-70` (có từ trước) | Mở 05/12 | Tự làm (UI) | — |

Đã đóng, không làm (ghi để khỏi mở lại):
- CR-NEW-1 (alt tranh sister "buns"/"pigtails"): đã sửa, `c-156`/`f-162` và SVG đều là "two pigtails".
- CT-2 (nhiễu one/two/three/four lặp ở c-214…220): người dùng đã chấp nhận, mỗi câu vẫn đúng một đáp án.
- CT-07, CT-10, CT-12, OO-09: giữ nguyên theo quyết định run `lessons-and-mock-exam`.
- Mục audio "từ/câu mới chưa có mp3, `generate-audio.ts` chưa truyền lessons, ENCOURAGEMENTS thiếu 2 lời khen": run `lesson-audio` đã làm (manifest có "Good job! Keep going!", `lessonsPath` đã có); phần còn lại tách thành TD-15, TD-16.

## Phạm vi đợt 2 (29/11/2026, người dùng: "tiếp tục các ticket khác trước khi làm feature mới")
Tự làm: TD-11, TD-13, TD-14, TD-17. Hỏi lần lượt: TD-10, TD-09, TD-12, TD-15, TD-16. Không làm: TD-18 (đã chấp nhận), TD-19 (người dùng tự thử trên máy thật), TD-21 (spec riêng).

## R7 — Đợt 2
- TD-11: `/lessons` có thẻ chào mascot "Vườn bài học Lớp 2", 4 thẻ pastel xoay vòng màu theo unit, số unit lớn (đọc được "Unit N" cho trình đọc màn hình), chip `/p/` và "N từ mới", CTA "Học bài tiếp theo" cuối trang (dính đáy trên điện thoại). Tên bài không bị ngắt giữa chữ ở 360px. Không đổi nội dung bài.
- TD-13: unscramble bài học, 1440×760, sai lần 2: trang SHALL không cuộn.
- TD-14: test hồi quy sentence builder SHALL không cần `git show` commit cố định; dùng snapshot.
- TD-17: báo cáo bộ lọc, bảng odd-one-out: cột Nhóm SHALL hiện các từ của nhóm.
- TD-12: header `/lessons`, trang từng bài và màn làm đề thi thử SHALL có nút loa bật/tắt âm thanh (`SoundToggle`, cài đặt chung `english-garden:sound-on:v1`). Không có avatar.
- TD-16: khi màn kết quả đề thi thử hiện ra, hệ thống SHALL phát lời khen đang hiển thị một lần (mp3 tạo sẵn; thiếu thì Web Speech; lỗi thì im lặng), chỉ khi nút loa bật. Thiếu mp3 thì tạo bằng `audio:gen` (người dùng đã cho phép).
- TD-10: trong 50 lượt lịch sử, hệ thống SHALL luôn giữ ít nhất 30 lượt vòng thi mới nhất và 20 lượt khác (vòng bài học, luyện nhanh) mới nhất, nếu có. Không đổi khóa hay schema localStorage.

## Phạm vi đợt 1
TD-01, TD-02, TD-03…TD-08 (gói g1-polish), TD-20. Ngoài phạm vi đợt 1: mọi mục "Sau", "Spec riêng" và "—".

## R1 — Đánh dấu ngôn ngữ cho văn bản tiếng Anh (TD-01)
WHEN hiển thị `promptEn`, `questionEn` hoặc `explanationEn`, phần tử chứa văn bản SHALL có `lang="en"`.
WHEN hiển thị `promptVi`/`explanationVi` (nội dung cũ), phần tử SHALL không có `lang="en"`.
Áp dụng ở: `PlayClient`, `MockExamClient`, `ResultsClient`, `ListeningRenderer` (kể cả `readingFallback`), `FillRenderer`.
Không đổi chữ hiển thị nào.

## R2 — Thi thử tốt nhất trên trang tiến bộ (TD-02)
Trang `/progress` SHALL có mục "Đề thi thử" liệt kê tối đa 5 lần tốt nhất đọc từ `english-garden:mock-exam:v1` (điểm/điểm tối đa, số câu đúng, thời gian, ngày), cùng thứ tự với màn kết quả.
IF chưa có lần thi nào, mục SHALL hiện thông báo ngắn và lối vào `/mock-exam`.
IF đọc store lỗi hoặc localStorage không dùng được, trang SHALL vẫn hiển thị phần còn lại, không crash.
Đọc store chỉ sau mount (tránh hydration mismatch). Không đổi schema hay khóa localStorage.
Hành vi nút "Xóa tiến bộ" với dữ liệu thi thử: theo quyết định Q2 trong `design.md`.

## R3 — Đáp án Mỹ cho câu điền gia đình (TD-03) — chờ Gate nội dung
IF người dùng duyệt, `acceptedAnswers` của f-160, f-161, f-165 SHALL thêm lần lượt "mom", "dad", "grandma" qua bộ sinh `scripts/content/`, rồi sinh lại `questions.json`.
Không đổi đề, tranh, độ khó, đáp án hiển thị trong giải thích. Chạy skill `content-review`.
IF người dùng không duyệt, giữ nguyên và đóng TD-03 là "chấp nhận".

## R4 — Thẻ đề và bố cục (TD-04, TD-05, TD-06)
- TD-04: sau khi nộp, thẻ đề SHALL vẫn có nút nghe (hoặc thống nhất một nút nghe duy nhất không biến mất). Không tự phát âm thanh.
- TD-05: ở desktop 1440×760, khi chưa làm, tranh đề SHALL lớn hơn 124px nếu còn chỗ, và màn vẫn không cuộn (test `g1-no-scroll` xanh).
- TD-06: ở 360×740, thanh "Kiểm tra" SHALL không che đáp án đầu tiên khi chưa cuộn (đáp án đầu nhìn thấy đủ, không bị phủ). Ô đang nhập hoặc được focus SHALL không nằm dưới thanh dính đáy.
- Giữ R1 của ioe-grade2: vùng chạm ≥44px, bàn phím, tương phản AA, không cuộn ngang.

## R5 — Dọn code/test (TD-07, TD-08)
- TD-07: gộp khối `promptAsset` lặp trong `generate.ts`; chạy bộ sinh SHALL cho `questions.json` giống hệt byte trước khi sửa.
- TD-08: bỏ assertion vô nghĩa; lấy danh sách câu G1 từ dữ liệu (câu có `promptImage` thuộc family/numbers) thay vì khoảng id cứng; test vẫn phủ đủ các câu cũ đang phủ.

## R6 — Sổ sách (TD-20)
Đánh dấu checkbox các task đã làm trong `global-success-lessons/tasks.md` và `ui-v2-stitch/tasks.md` kèm dẫn chứng (run, commit). Đóng mục audio cũ trong backlog `global-success-lessons/design.md`, trỏ sang TD-15/TD-16. Chỉ đổi tài liệu.

## Tiêu chí hoàn thành đợt 1
- [x] typecheck, lint, `npm test -- --run`, `npm run test:e2e` xanh; ghi output thật (xem `tasks.md` task 8).
- [x] Không đổi khóa/schema localStorage, không thêm dependency, không đổi cấu hình build/CI.
- [x] 253 câu cũ không đổi, trừ TD-03 đã duyệt (diff `questions.json` chỉ ở `acceptedAnswers` của f-160, f-161, f-165).
- [x] Sổ nợ ở trên cập nhật trạng thái từng TD đã làm.

## Đợt 3 (30/11/2026): TD-22…TD-25
Người dùng: "tiếp tục clear các nợ còn lại".
- TD-22: `SpellFillRenderer`/`UnscrambleRenderer`: từ ≥10 chữ dùng khe 8px ở ≥sm nên nằm một hàng ở 1440x760 (11 x 56 + 10 x 8 = 696px); spell-fill có tranh dùng khe 3px ở màn hẹp, 6 ô 44px/hàng ("grandmother" 6+5 thay vì 5+5+1). Ô vẫn ≥44px.
- TD-23: khung tranh gợi ý 80px, đệm 4px ở màn hẹp (hình ≥64px, mức người dùng đã duyệt); desktop giữ 72px để không cuộn.
- TD-24: `WordCard` `<p lang="en">`; `PageHeader` có prop `titleLang`, trang bài truyền `"en"`.
- TD-25: 81 SVG đổi `id="t"/"d"` thành `<tên-file>-t/-d`, `aria-labelledby` khớp.
- Test: `tests/e2e/tech-debt-3.spec.ts` (một hàng ở desktop, 2 hàng ở 360px, ô ≥44px, tranh ≥64px, lang="en"), `tests/unit/svg-ids-unique.test.ts`. Kết quả: unit 888/888, e2e 125 passed / 9 skipped (bản build cổng 3200), typecheck, lint sạch, validate-content 0 FAIL.

