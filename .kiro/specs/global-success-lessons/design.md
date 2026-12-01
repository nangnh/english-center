# Thiết kế — Bài học Global Success (thí điểm Unit 1–4)

## Nguyên tắc
Cộng thêm, không sửa dữ liệu đã review. Dữ liệu cũ (`questions.json`, `rounds.json`) giữ nguyên; dữ liệu bài ở file riêng và được gộp trong `src/data/index.ts`.

## Dữ liệu
- `src/data/lessons.json`: `Lesson[]`.
- `src/data/lesson-questions.json`: `Question[]`, id `g-NNN`, có `lessonId`.
- `src/data/lesson-rounds.json`: `Round[]` id `lesson-01`…`lesson-04`.

```ts
interface LessonWord { en: string; asset: string; alt: string } // alt: tiếng Anh; không có trường vi
interface Lesson { id: string; unit: number; titleEn: string; phonics: string; words: LessonWord[] }
// QuestionBase += lessonId?: string, promptEn?: string, explanationEn?: string
// QuestionBase.promptVi/explanationVi -> optional; validation: phải có Vi HOẶC En (câu cũ giữ Vi)
// MatchingPair: rightVi? -> thêm rightAsset?/rightAlt?; hợp lệ khi có rightVi HOẶC rightAsset
// ListeningChoice.readingFallback.promptVi -> thêm promptEn? (hợp lệ khi có một trong hai)
// Topic += "lessons" (ẩn khỏi /topics; từ trùng chủ đề cũ vẫn gắn lessonId)
```
`Round` thêm trường tùy chọn `kind?: "exam" | "lesson"` (mặc định exam). Chuỗi mở khóa chỉ xét `exam`.

## Gộp dữ liệu (`src/data/index.ts`)
`QUESTIONS` = cũ + bài; `ROUNDS` (thi) giữ 8 vòng; thêm `LESSONS`, `LESSON_ROUNDS`, `getLesson`, `getQuestionsByLesson`. Trang `/rounds` chỉ liệt kê vòng thi; `/lessons` liệt kê bài.

## Sinh nội dung
`scripts/content/lessons-source.ts` (dữ liệu bài do người dùng duyệt) và `scripts/content/generate-lessons.ts` (sinh `g-` ghi ra 3 file mới, KHÔNG ghi đè file cũ). Dừng và báo nếu từ thiếu asset. Dùng lại `validateBank`; mở rộng `validation.ts` kiểm lesson (unit duy nhất, asset tồn tại, lessonId hợp lệ, vòng lesson 20 câu đủ 7 dạng, ≥70% câu của bài). Kiểm tra “đủ 7 dạng” và độ dài vòng áp dụng cho cả `exam` lẫn `lesson`.

Công thức câu mỗi bài (3 từ): choice (hình + “What is this?” hoặc “Which word starts with …?”), fill, spell-fill, unscramble, listening cho mỗi từ; picture-choice cho mọi từ (“Find the pizza.”); matching 1 câu (3 từ, nối từ với hình); phonics: choice “Từ nào bắt đầu bằng chữ p?” (nhiễu khác chữ cái đầu) + listening phonics. Vòng 20 câu chọn từ bank và ôn xoắn ốc từ bài trước/chủ đề cũ.

## Giao diện
- `/lessons` (client/server tĩnh) lưới 4 thẻ bài; `/lessons/?unit=N` thẻ từ + nút luyện. Dùng query như `/play/?round=` để hợp static export.
- `/play/` nhận `round=lesson-0N`; `session.ts` tạo lượt từ `LESSON_ROUNDS`; luyện nhanh bài dùng `round=quick-lesson-0N`.
- Renderer/UI: `PlayClient` và `ResultsClient` hiển thị `promptEn ?? promptVi` và `explanationEn ?? explanationVi`; `MatchingRenderer` hiển thị ảnh khi cặp có `rightAsset`; `ListeningRenderer` dùng `promptEn ?? promptVi`. Câu cũ giữ nguyên hành vi.
- Component mới: `LessonCard`, `WordCard` (tái dùng `AudioButton`, `Card`).
- Mở khóa: `engine`/`storage` chỉ mở round kế khi round hiện tại `kind` exam; vòng bài không vào `unlockedRoundIds`.

## Lưu trữ
`bestByRound` dùng id `lesson-0N`; `schemaVersion` 1. Bộ đọc cũ bỏ qua khóa lạ vô hại. Huy hiệu mới: `lesson-N-done` trong `badges.ts`.

## Âm thanh/tranh
`audio:gen` tự trích từ nội dung mới (cần cập nhật `scripts/audio/extract.ts` nếu nó chỉ đọc questions.json). Phonics đọc dạng “p, pizza”. SVG mới (mô tả `alt` bằng tiếng Anh) cho pasta, popcorn, pizza, kite, bike, kitten, sail, sand, sea, rainbow, river, road theo phong cách hiện có. Vì hình thay nghĩa Việt nên mọi từ đều cần hình; từ khó minh họa (giai đoạn 2: question, quiz, village, zebu…) cần quyết định riêng với người dùng.

## Rủi ro/giảm thiểu
Đổi id cũ → tách file. Hồi quy mở khóa → test engine/storage. Câu lặp → ôn xoắn ốc. TTS âm đơn → đọc qua từ ví dụ.

## Nhật ký run `2026-11-27-lessons-and-mock-exam` (28/11/2026)
Quyết định đã chốt: thiết kế B; đề thi thử 20 câu / 15 phút / câu bài học + odd-one-out / lưu 5 lần tốt nhất (khóa `english-garden:mock-exam:v1`); `QUESTIONS` = 253 câu cũ, câu mới trong `ALL_QUESTIONS`; trường tùy chọn `hintAsset/hintAlt` (spell-fill, unscramble) và `asset/alt` (odd-one-out); thu thập web có kiểm duyệt nhiều lớp (ngoại lệ 27/11/2026 trong steering). Chi tiết: `.ai/runs/2026-11-27-lessons-and-mock-exam/artifacts/content-decisions.md`, `remediation-decisions.md`.

### Việc để run sau (người dùng duyệt hoãn)
- [x] Sentence builder (REQ-6): xong trong run `2026-11-28-sentence-builder` (xem mục nhật ký bên dưới).
- [x] (Xong 29/11/2026, tech-debt TD-02) CR-6: bảng 5 lần thi thử tốt nhất trên `/progress` (hiện chỉ có ở màn kết quả).
- [ ] CR-4: lịch sử 50 lượt dùng chung vòng bài và vòng thi; cân nhắc ưu tiên giữ lượt vòng thi (đổi hành vi storage, cần duyệt).
- [ ] DA-002: `/lessons` theo sát hình thức thiết kế B (thẻ pastel, mascot chào, chip "3 từ mới", CTA cố định đáy).
- [ ] DA-009: header kiểu thiết kế B (nút loa) cho trang bài học và đề thi thử.
- [ ] Unscramble bài học cuộn 31px ở desktop 1440×760, trạng thái sai lần 2.
- [ ] Báo cáo bộ lọc: cột Nhóm của bảng odd-one-out hiển thị "-" thay vì 3 từ.
- [x] (Đóng 29/11/2026, tech-debt TD-20: run `lesson-audio` đã làm; phần còn lại là TD-15, TD-16) Audio: từ và câu mới chưa có mp3 tạo sẵn (đang dùng Web Speech); `generate-audio.ts` chưa truyền `lessons` cho `extractPronounceableTexts`; 2 lời khen mới ("Good job! Keep going!", "Nice try! Let's practice more.") chưa có trong `ENCOURAGEMENTS`.
- [ ] Giai đoạn 2: Unit 5–16 (từ khó minh họa cần quyết định riêng). Đang làm trong run `2026-11-29-lessons-unit-5-16`, chờ review và phát hành (xem mục "Giai đoạn 2" bên dưới).
- Giữ nguyên theo quyết định (không làm): CT-07 (chỉ chấp nhận từ của bài), CT-10 (tên bài seaside/countryside theo sách), CT-12 (cat và kitten có thể cùng đề thi thử, khác câu), OO-09 giữ với nguồn là câu cũ.
- Chính sách: `max_remediation_rounds` tạm nâng 3 → 4 cho run này, đã trả về 3 sau run.
- [x] Audio bài học: chuyển sang run `lesson-audio` (nền trên nhánh tính năng).
  - Xong trong run `2026-11-28-lesson-audio` (merge 1fbca3d): 167 mp3 (51 cũ nguyên hash), mặc định không xóa mp3, `--prune` opt-in. Bằng chứng: `evidences/2026-11-28-lesson-audio-no-voice-360.mp4`.
- [ ] Câu cũ `c-` "Choose the word for “chữ A..G”" vẫn đọc bằng Web Speech (không tạo mp3 vì có tiếng Việt); cần quyết định đọc gì cho các câu này.
- [ ] 2 lời khen đề thi thử ("Good job! Keep going!", "Nice try! Let's practice more.") đã có mp3 nhưng app chưa phát; quyết định có đọc lời khen ở màn kết quả không.
- Sự cố 28/11/2026: 7 chuỗi có tiếng Việt (câu "chữ A..G") từng bị gửi Edge TTS; đã xóa mp3/manifest và chặn bằng `isEnglishOnly` trong `scripts/audio/extract.ts`. Không có dữ liệu trẻ.

## Nhật ký run `2026-11-28-sentence-builder` (28/11/2026)
Dạng câu mới "Sắp xếp từ thành câu" (sentence builder) cho Unit 1–4. Người dùng duyệt plan và thiết kế A. Chi tiết: `.ai/runs/2026-11-28-sentence-builder/artifacts/content-decisions.md`, `plan.json`.

- Nguồn: sách Tiếng Anh 2 Global Success (ngoại lệ 28/11/2026 trong `tech.md`), chỉ lấy cấu trúc mẫu câu và từ vựng. Nghiên cứu ở `.ai/research/2026-11-28-sentence-builder/`; nguồn đăng ký lại thành S-16…S-25 trong `artifacts/sources.md` của run. Nội dung qua đủ 4 lớp kiểm duyệt (bộ lọc, `content-review`, reviewer độc lập, người dùng).
- 17 câu, Unit 1/2/3/4 là 4/5/4/4. Bỏ sb-u1-05, sb-u2-06, sb-u4-06 (câu phỏng theo); bỏ sb-u4-03 "What can you see?" (cùng bộ thẻ xếp được "What can see you?", trẻ bị chấm sai oan); bỏ sb-u3-05 "It's a sunny day." (chép nguyên dòng bài hát, không có từ đích).
- Quy ước thẻ: dấu câu cuối cố định ngoài thẻ; thẻ đầu viết hoa; dạng rút gọn (He's, She's, Let's, There's, It's) là một thẻ; không thẻ nhiễu. Mỗi câu chỉ một thứ tự được chấm đúng.
- Kiểu dữ liệu: `kind: "sentence-builder"`, `words: string[]` (đúng thứ tự, không dấu câu), `endPunctuation: "." | "?" | "!"`, `nonsenseOrders?` tùy chọn (các cách xếp đúng ngữ pháp nhưng vô nghĩa, reviewer lập, người dùng duyệt). Thêm vào `ALL_QUESTION_KINDS`, giữ `QUESTION_KINDS` 7 dạng. Không đổi Progress/Attempt/`schemaVersion`. `promptEn` "Put the words in order.", `explanationEn` là chính câu đích.
- Cách xếp trong `nonsenseOrders`: hiện "Good try! That sounds funny. Try again.", thẻ trả về, không tính lượt sai, không trừ điểm.
- D-1: giữ vòng 20 câu / 4 chặng / tối đa 200 / đạt 150; câu sentence builder thay ô ôn bài (ô R của `ROUND_PATTERN`). lesson-01 thay g-003, g-005, g-010, g-016, giữ g-021; lesson-02 thay cả 5; lesson-03 và lesson-04 thay 4, giữ g-042 và g-063. Câu bị thay vẫn ở ngân hàng; `bestByRound` và huy hiệu cũ giữ nguyên.
- D-2: không đưa vào luyện nhanh `quick-lesson-0N` (`session.ts` lọc bỏ). Không đưa vào đề thi thử (`MockExamClient` lọc bỏ; validation chặn câu sentence builder trong vòng exam).
- D-3: làm lại như unscramble: sai lần 1 hiện "Thử lại", thẻ về chỗ, không xáo lại (xáo ổn định theo id). Câu hoàn chỉnh và nút Listen chỉ hiện khi chấm xong (đúng, hoặc sai lần 2).
- D-4: `npm run audio:gen` chạy đúng một lần (sau khi người dùng duyệt trong chat), gửi 18 văn bản tiếng Anh (17 câu + "Put the words in order."). Không chạy `npm run build`, không `--prune`. Báo cáo: `artifacts/audio-gen-report.md`.
- D-5: không hình, không trường hình trong kiểu câu.
- Phương án bị loại: tăng vòng lên 24/25 câu (phải đổi validation 20 câu, `stageSize`, `MAX_ROUND_SCORE`, điểm cũ /200 không so được); bộ "Sentence practice" riêng mỗi Unit (không khớp REQ-6 "nằm trong vòng luyện của bài"); thiết kế B.
- Từ 29/11/2026 các việc còn mở ở trên được theo dõi trong `.kiro/specs/tech-debt/requirements.md` (mã TD-xx).

## Giai đoạn 2: Unit 5–16 (29–30/11/2026)
Run `2026-11-29-lessons-unit-5-16`, thiết kế A. Nguyên văn quyết định: `.ai/runs/2026-11-29-lessons-unit-5-16/artifacts/content-decisions.md`; nguồn: `sources.md` (S-00 là tệp `.kiro/reference/`, đối chiếu mẫu câu theo sách, ngoại lệ 29/11/2026 trong `tech.md`). Nguyên tắc chung từ 29/11/2026: mặc định theo sách, chỉ lệch khi sách dùng Anh-Anh hoặc tranh sách làm lộ đáp án.

### Quyết định Cổng A
- D-1 (U5 question, quiz, square): giữ cả 3. Tranh question/quiz là bạn nhỏ đang làm hành động; giải thích "She's answering a question." / "He's doing a quiz.". Phần square được thay ở Cổng B.
- D-2 (U13): giữ "In the maths class" như sách (ngoại lệ Anh-Anh chỉ cho tên bài); không câu nào dùng "maths".
- D-3 (U11 sliding, riding, driving): đề "What is she/he doing?", giải thích theo sách ("She's riding a bike.", "He's driving a car.", "They're sliding."); cả 3 thay câu điền chữ bằng chọn tranh. Cấm bike↔riding, van↔driving.
- D-4 (U9, U15 số nhiều): giữ số nhiều như sách; "What are these?" / "These are …"; yogurt "This is yogurt."; giữ yams (độ khó 3); yo-yos không dùng unscramble.
- D-5 (U10): giữ zebu (độ khó 3); ox và zebu không cùng câu; zoo không có chữ.
- D-6 (U8): village = cụm 3 nhà giữa cây cỏ; không dùng road/river làm nhiễu.
- 12.1 (U7): jelly theo nghĩa sách (thạch); juice/jam/jelly không đếm được ("This is jam.", không "a").
- D-7: titleEn "At the café" (ngoại lệ hẹp đúng chuỗi "café" trong `validate-content.ts`); U13 giữ đúng 4 số, không thêm twelve; fill chỉ nhận chữ, không nhận "11".
- D-8 (U14): dùng lại `family-brother/sister/grandmother.svg`, không sửa file.
- D-9: đề thi thử giữ Unit 1–4 + odd-one-out (`MOCK_EXAM_LESSON_IDS` trong `session.ts`).
- D-10 (phonics): câu "ends with"/"has the letter" cho U6, 11, 12, 13, 14; "starts with "sh"" cho U15; mẫu cũ cho bài còn lại. Câu Unit 1–4 không đổi.
- D-11 (vòng): 15 câu của bài + 5 câu ôn bài liền trước; CTA "Học bài tiếp theo" dẫn tới bài đầu tiên chưa đạt, đạt cả 16 thì về Unit 1.
- 12.2: mỗi mẫu chữ khuyết chỉ khớp một phương án (ví dụ `b _ x`, `f _ x`, `_ x`).
- D-12: `audio:gen` chạy một lần sau Cổng C; ghi quyết định vào spec này.
- D-13: tranh do conductor tạo bằng Google Stitch, không agent tự vẽ; không bắt buộc SVG.

### Quyết định Cổng B (29/11/2026)
CT-01 (nhiễu jam: juice, milk); IR-01/02 square = hình vuông đỏ trên giấy, "What is this?" / "This is a square." / "Find the square."; Q3/Q4 (lesson-05 fill1, lesson-11 thêm "She's ___ a bike."); Q2 matching được chứa cặp tranh dễ lẫn, cặp cấm chỉ áp cho chọn tranh và nhiễu; Q6/CT-02 quy ước alt như Unit 1–4, Unit 14 alt không lộ đáp án; Q5/IR-12 phonics U16 "Which word ends with "t"?"; độ khó ox 2, unscramble ≥8 chữ và fill yo-yos 3; U13 matching 3 cặp; Q8 giữ "In the clothes shop".

### Quyết định Cổng C (30/11/2026)
- C-0 (A): từ có emoji đúng nghĩa dùng Noto Emoji (17 từ, ví dụ fox, ox, zebra, box, van, tent); từ không có emoji khớp vẽ lại bằng Stitch theo phong cách emoji (12 từ, ví dụ zebu, quiz, jam, sliding, driving). Số 11–15 giữ kiểu number-10.
- C-1: validator chặn câu fill có tranh nhiều hơn một "___".
- C-2 (b): vẽ lại square bằng Stitch; quiz vẫn là nhiễu.
- C-3: `<desc>` của yogurt/zebu/cake khớp alt.
- C-4: bỏ ca examPool trong `sentence-builder-content.test.ts`; D-9 do `exam-pool-lessons.test.ts` canh giữ.
- C-0b/C-0c: vẽ lại yogurt, yams, jelly, zebu, zoo. zoo ghép cổng Stitch + hươu Noto (1f992); yams bản c4; zebu giữ c3. Điểm yếu đã biết: yams, zebu.

### Phương án bị loại
"In the math class" và "cafe" (D-2, D-7); thêm twelve; "Who is …?" cho U11 và bản tranh/câu D-1 đầu tiên (thay theo sách); vẽ mới tranh U14; đưa Unit 5–16 vào đề thi thử; agent tự vẽ SVG (thay bằng Stitch, rồi Noto khi có emoji); square bản 1–2; U13 matching 4 cặp (phải đổi type khác).

### Giữ bất biến Unit 1–4
- id `g-001`…`g-084` và nội dung câu Unit 1–4, sb-*, odd-one-out, vòng `lesson-01…04` không đổi; id mới bắt đầu từ `g-085` (hiện tới `g-343`).
- `tests/unit/sentence-builder-regression.test.ts` băm tập con (bài unit ≤ 4, câu g- của lesson-01…04 theo id) và giữ chuỗi snapshot cũ (`bebbd8e4…`, 84 câu); thêm snapshot cho sb-* và vòng lesson-01…04, ghi trước khi có dữ liệu mới.
- Huy hiệu bài theo `LESSONS` (`LESSON_BADGE_COUNT = LESSONS.length`); không đổi `storage.ts`, khóa localStorage hay `schemaVersion`.

### Tranh
Quy trình: Stitch (SVG nội tuyến lấy từ HTML) → thay bằng Noto Emoji khi có emoji đúng nghĩa → kiểm SVG an toàn, `content-review`, reviewer độc lập → người dùng duyệt ảnh chụp ở cỡ hiển thị thật. Không sửa tay nội dung hình; hình sai ý thì tạo lại bằng Stitch. Nguồn từng file: `public/illustrations/ATTRIBUTION.md`; bản Stitch cũ và ảnh chụp ở `stitch-illustrations/` của run.

### Âm thanh (MG-01)
Mọi văn bản phát cho trẻ đi qua `playText` (mp3 trong `public/audio/manifest.json` trước, Web Speech chỉ khi thiếu/lỗi); không gọi thẳng `speak()` từ UI. T-16 chạy `npm run audio:gen` một lần: 220 mp3 mới, 185 cũ không đổi (kiểm `shasum`), không `--prune`. Báo cáo: `artifacts/audio-gen-report.md`.

## Nghe rồi ghép chữ (01/12/2026)
Run `2026-12-01-listen-and-spell`, thiết kế B. Nguyên văn quyết định: `.ai/runs/2026-12-01-listen-and-spell/artifacts/content-decisions.md` (Cổng A, Đợt duyệt B, Đợt duyệt C); plan: `artifacts/plan.json`.

### Quyết định cổng plan
- P-1: thêm kind `listen-spell` (biến thể `word`/`sentence`; trường `answerEn`, `speechTextEn`, `hintAsset`, `hintAlt`, `readingFallback.promptEn`) và Answer `{ kind: "listen-spell", slots }`. Chỉ cộng thêm; không đổi khóa localStorage, `schemaVersion`. Không thuộc `QUESTION_KINDS` (bộ 7 dạng), có trong `ALL_QUESTION_KINDS`.
- P-2: id câu mới `ls-uNN-MM` (vd `ls-u01-01`), không tiếp dãy `g-`.
- P-3: ô đang chọn mặc định là ô trống đầu tiên; bấm hạt chữ thì đặt vào ô đó và chuyển sang ô trống kế tiếp; bấm ô để chọn hoặc trả chữ về kho. Mọi ô/hạt là `<button>`.
- P-4: chip dạng "Nghe rồi ghép chữ", nút sau nộp "Nghe lại". Không thêm dòng phụ tiếng Việt dưới đề.

### Quyết định Cổng A
- C-1: mỗi bài 2 câu (1 nghe-từ, 1 nghe-câu, khác từ đích), tổng 32. Không dùng yo-yos, ox làm đích.
- C-2: loại câu nguồn "Find …", "Which one is …"; chấp nhận "This is …"/"These are …"/"That's …"/"It's …" dù trùng câu khác trong vòng; chỉ câu cùng bài, không chứa từ đích bài khác (Unit 2 dùng `sb-u2-03`, Unit 11 dùng `g-213`); duyệt 16 câu nguồn nguyên văn.
- C-3: `promptEn` "Listen and spell."; `explanationEn` nghe-từ `The word is "X".`, nghe-câu là chính câu nguồn; đề thay thế "Look and spell.".
- C-4: độ khó nghe-từ bằng câu `unscramble` cùng từ; nghe-câu +1, tối đa 3.
- C-5: giữ vòng 20 câu; mỗi vòng thay listening-choice ô 1.3 và choice ô 2.1; câu bị thay vẫn ở ngân hàng câu.
- C-6: có trong luyện nhanh theo bài, không có trong đề thi thử (`examPool()` loại kind này).
- C-7: không gợi ý ngoài viên vàng và số ô.
- C-8: `npm run audio:gen` chạy một lần: thêm 1 mp3 cho "Listen and spell.", 405 mp3 cũ không đổi (`artifacts/audio-gen-report.md`).

### Đợt duyệt B và C
- Đợt duyệt B: sinh đúng 32 câu `ls-u01-01` … `ls-u16-02` và thay 32 câu trong 16 vòng. Chấp nhận các mục P2: IR-01 (tên file tranh chứa từ đích), IR-02/CT-03 (tranh brother/sister/village ở đề thay thế), IR-03 (tranh xe đồ chơi cho "He's driving a car."), CT-02/IR-05 (đồng âm sail/sale, see/sea), IR-04 (hai biến thể cùng đề "Listen and spell."), IR-06 (câu nghe đã hiện thành chữ trước đó trong vòng).
- Đợt duyệt C: chấp nhận 32 câu đã sinh và dạng mới. Mở rộng scope thêm `tests/unit/lesson-content.test.ts`, chỉ để ca "lesson-01 chỉ chứa câu g- hoặc sb-u1-" nhận thêm tiền tố `ls-u01-`; vẫn kiểm "không chứa câu cũ".

### Phương án bị loại
Thiết kế A; tăng vòng bài lên 24 câu (C-5 phương án B, phải đổi quy tắc 20 câu); chỉ ở luyện nhanh (C-5 phương án C); id `g-344…` (làm đỏ hàng rào hồi quy Unit 1–4); yo-yos với dấu gạch nối cố định.

### Giữ bất biến câu cũ
- `tests/unit/approved-content-changes.ts` có `APPROVED_ROUND_SWAPS`: mỗi vòng `lesson-NN` ghi 2 cặp id mới → id cũ. Test hồi quy hoàn nguyên đúng các cặp này (`revertApprovedSwaps`) rồi mới băm vòng, nên chuỗi snapshot cũ giữ nguyên.
- `tests/unit/listen-spell-regression.test.ts` ghi snapshot hash một lần trước khi có dữ liệu mới: câu không phải `listen-spell`, vòng, luyện nhanh theo chủ đề, đề thi thử. Cấm chạy `vitest -u` trên file này; hash lệch thì dừng và báo người dùng.
- `sentence-builder-regression.test.ts` giữ chuỗi snapshot cũ của Unit 1–4.

### Việc để sau
- Khi sai lần 2, viên từ đích ở màn kết quả vẫn tick xanh; chưa phân biệt với lúc làm đúng.
- Ở 360px, câu "It's thirteen." có dấu chấm đứng riêng một dòng.

### Ảnh thiết kế Stitch
Ảnh phương án tải bằng công cụ MCP `download_file` của Stitch. Gọi REST bằng API key bị từ chối (401), nên không dùng cách này.
