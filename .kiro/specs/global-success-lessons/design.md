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
