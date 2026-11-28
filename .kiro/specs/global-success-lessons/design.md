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
- [ ] Sentence builder (REQ-6): cần người dùng cung cấp/duyệt danh sách mẫu câu trước.
- [ ] CR-6: bảng 5 lần thi thử tốt nhất trên `/progress` (hiện chỉ có ở màn kết quả).
- [ ] CR-4: lịch sử 50 lượt dùng chung vòng bài và vòng thi; cân nhắc ưu tiên giữ lượt vòng thi (đổi hành vi storage, cần duyệt).
- [ ] DA-002: `/lessons` theo sát hình thức thiết kế B (thẻ pastel, mascot chào, chip "3 từ mới", CTA cố định đáy).
- [ ] DA-009: header kiểu thiết kế B (nút loa) cho trang bài học và đề thi thử.
- [ ] Unscramble bài học cuộn 31px ở desktop 1440×760, trạng thái sai lần 2.
- [ ] Báo cáo bộ lọc: cột Nhóm của bảng odd-one-out hiển thị "-" thay vì 3 từ.
- [ ] Audio: từ và câu mới chưa có mp3 tạo sẵn (đang dùng Web Speech); `generate-audio.ts` chưa truyền `lessons` cho `extractPronounceableTexts`; 2 lời khen mới ("Good job! Keep going!", "Nice try! Let's practice more.") chưa có trong `ENCOURAGEMENTS`.
- [ ] Giai đoạn 2: Unit 5–16 (từ khó minh họa cần quyết định riêng).
- Giữ nguyên theo quyết định (không làm): CT-07 (chỉ chấp nhận từ của bài), CT-10 (tên bài seaside/countryside theo sách), CT-12 (cat và kitten có thể cùng đề thi thử, khác câu), OO-09 giữ với nguồn là câu cũ.
- Chính sách: `max_remediation_rounds` tạm nâng 3 → 4 cho run này, đã trả về 3 sau run.
- [x] Audio bài học: chuyển sang run `lesson-audio` (nền trên nhánh tính năng).
  - Xong trong run `2026-11-28-lesson-audio` (merge 1fbca3d): 167 mp3 (51 cũ nguyên hash), mặc định không xóa mp3, `--prune` opt-in. Bằng chứng: `evidences/2026-11-28-lesson-audio-no-voice-360.mp4`.
- [ ] Câu cũ `c-` "Choose the word for “chữ A..G”" vẫn đọc bằng Web Speech (không tạo mp3 vì có tiếng Việt); cần quyết định đọc gì cho các câu này.
- [ ] 2 lời khen đề thi thử ("Good job! Keep going!", "Nice try! Let's practice more.") đã có mp3 nhưng app chưa phát; quyết định có đọc lời khen ở màn kết quả không.
- Sự cố 28/11/2026: 7 chuỗi có tiếng Việt (câu "chữ A..G") từng bị gửi Edge TTS; đã xóa mp3/manifest và chặn bằng `isEnglishOnly` trong `scripts/audio/extract.ts`. Không có dữ liệu trẻ.
