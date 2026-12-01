# Tasks — UI v2 (Stitch) + cải tiến luyện tập

Tài liệu để audit các việc Kiro đã làm trong phiên này. Chưa commit (HEAD vẫn là `debe6dd`).
Quyết định thiết kế ghi ở `.kiro/specs/ioe-grade2/design.md` → mục "Nhật ký quyết định — UI v2".
Spec `global-success-lessons` **chưa làm** (theo yêu cầu, để sau).

Ký hiệu: `[x]` xong, có bằng chứng · `[ ]` chưa làm / chờ quyết · **(duyệt)** = người dùng đã duyệt trong chat.

---

## A. Thiết kế trên Stitch (không đổi code)
Project Stitch `8225666561380369084`, design system `assets/2dae1e58aeb945ae80599cb2c8c0f575`. Ảnh xuất ở `.stitch/exports/`.

- [x] A1. Trang chủ bản tablet (screen `40ceb1dd…`) **(duyệt)**: hero "Học tiếp", lộ trình 8 vòng, 7 chủ đề, khu phụ huynh thu gọn. Ảnh: `home-final.png`.
- [x] A2. Màn làm bài: trạng thái đúng (screen `6f8d72eb…`) **(duyệt)**. Ảnh: `play-final.png`.
- [x] A3. Màn làm bài: trạng thái sai (screen `ecc3de1b…`): vàng kem, 🌼, không dùng đỏ hay dấu X. Ảnh: `play-wrong.png`.
- [x] A4. 4 màn cho bài học Global Success (`gs-*.png`): **chỉ là thiết kế, chưa code**, dùng khi làm spec `global-success-lessons`.
- Đã loại khỏi bản Stitch gốc: "Chuẩn đề thi", "100% Offline", "An toàn tuyệt đối", chuỗi ngày học, cấp cây, sao ⭐⭐⭐, ảnh 3D lấy link ngoài, chủ đề "Toys".

## B. Áp thiết kế vào web (nội dung giữ nguyên)
- [x] B1. Token màu, nút, thẻ: `tailwind.config.ts`, `src/app/globals.css`, `src/components/ui/{Button,Card,ProgressBar}.tsx`.
- [x] B2. Trang chủ mới: `src/app/page.tsx`. Logic thuần ở `src/lib/home.ts` (test: `tests/unit/home.test.ts`, 6 test). Component mới: `GardenPath.tsx`, `Mascot.tsx` (SVG tự vẽ), `SoundToggle.tsx`, `topicMeta.ts`.
- [x] B3. Màn làm bài: `src/components/PlayClient.tsx` + `ProgressDots.tsx`, `Timer.tsx`, `AudioButton.tsx` (thêm kiểu nút `round`/`small`).
- [x] B4. 7 renderer theo kiểu mới, có nhãn A/B/C, đúng = xanh ✓, sai = vàng 🌱: `src/components/renderers/*.tsx` + `optionStyles.tsx`.
- [x] B5. Trang phụ: `rounds`, `topics`, `progress`, `ResultsClient` + `PageHeader.tsx`. Sửa luôn lỗi HTML cũ: `<button>` lồng trong `<a>` ở trang kết quả.
- [x] B6. Nút Nghe chỉ hiện khi đề thuần tiếng Anh; "Nghe lại" sau khi nộp: `src/lib/keyword.ts` (test: `tests/unit/keyword.test.ts`).
- Khác thiết kế Stitch, có chủ đích:
  - Khung phản hồi nằm dưới đáp án (không dính đáy), để không che ô đúng trên điện thoại.
  - Thanh trên chỉ dính đầu màn hình từ cỡ tablet trở lên.
  - Dùng 🌱 thay "↺" ở ô chọn sai.

## C. Luyện nhanh trộn dạng câu **(duyệt)**
- [x] C1. `src/lib/quickPick.ts` (mới) + `src/lib/session.ts`: 5 câu xoay vòng theo dạng, ổn định theo chủ đề, không lặp.
- [x] C2. Test: `tests/unit/session.test.ts` kiểm tra mỗi chủ đề có ≥3 dạng trong 5 câu. E2e dùng chung hàm thật thay vì chép lại logic.

## D. Đề bằng tranh **(duyệt)** — thay đổi nội dung dạy học
- [x] D1. Kiểu `PromptImage`, trường tùy chọn `promptImage` cho choice/fill: `src/types/index.ts`, `src/lib/validation.ts`.
- [x] D2. Bộ sinh `scripts/content/generate.ts` → sinh lại `src/data/questions.json`. Không sửa tay JSON.
- [x] D3. 46 câu đổi: c-001…006, c-041…046, c-081…085, c-114…119, f-007…012, f-047…052, f-086…090, f-120…125.
  - Đề: "Nhìn tranh, chọn từ tiếng Anh đúng." / "Điền từ tiếng Anh thích hợp với tranh." + "What is this?" (màu: "What color is this?").
  - Giải thích: "Đây là “con mèo”, tiếng Anh là “cat”."
  - **Không đổi:** đáp án, phương án nhiễu, độ khó, 8 vòng (`rounds.json` giống bản gốc).
- [x] D4. Hiển thị tranh trên thẻ đề (`PlayClient.tsx`). Chữ mẫu ô nhập đổi "Ví dụ: cat" → "Gõ ở đây…" vì chữ cũ lộ đáp án ở f-007.
- [x] D5. Audio: `scripts/audio/extract.ts` lấy thêm "What is this?" / "What color is this?". mp3 đã có (người dùng chạy `audio:gen`, file `0b12ba39….mp3`, `27c3c08a….mp3`).
- [x] D6. Validator `.kiro/skills/content-review/validate-content.ts`: câu điền có tranh không cần `___`; kiểm tra tranh tồn tại.
- [x] D7. Câu điền có tranh nhận "a/an + từ" **(duyệt)**: `cat`/`a cat`, `apple`/`an apple`. Không áp dụng cho `rice`, `bread`, `milk` và màu sắc.
- [x] D8. 40 câu family/alphabet/numbers **giữ nguyên** (chưa có tranh; người dùng: "bỏ qua").

## E. Làm lại khi sai **(duyệt: đúng lần 2 vẫn được 10 điểm)**
- [x] E1. Engine `src/lib/engine.ts`: sai lần 1 chưa chấm, ghi vào `Attempt.retryIds`; lần 2 mới chấm. Trường tùy chọn, giữ `schemaVersion` 1.
- [x] E2. UI `PlayClient.tsx`: "Chưa đúng, bé thử lại nhé!" + câu động viên + nút "↺ Thử lại". Vùng đáp án mờ và khóa (`inert`), không lộ đáp án. Sai lần 2 mới hiện đáp án và giải thích.
- [x] E3. Test: `tests/unit/engine.test.ts` (đúng lần 2 = 10 điểm, sai 2 lần = 0, lượt cũ không có `retryIds` vẫn chạy). E2e `interaction.spec.ts` "sai lần 1 … thử lại đúng được đủ 10 điểm".
- [x] E4. Sửa nhỏ kèm theo: `normalizeFill` gộp khoảng trắng thừa (`src/lib/scoring.ts`), khớp dòng hướng dẫn trên màn hình.

## F. Cập nhật test có sẵn
- [x] F1. E2e đổi `/play/round-1` → `/play/?round=round-1` (route cũ không còn từ khi dùng static export).
- [x] F2. `tests/e2e/helpers.ts`: `answerCurrent` tự xử lý bước "Thử lại".
- [x] F3. Smoke test theo trang chủ mới, thêm test "Học tiếp" và nút "Phụ huynh".
- [x] F4. `tests/unit/audioButton.test.tsx`: vùng chạm 44px → 48px (vẫn ≥44px).
- [x] F5. Test tung hoa cũ đã fail từ trước (dữ liệu không có câu choice đứng đầu) → sửa để dùng cả spell-fill.

---

## Bằng chứng kiểm thử (lần chạy cuối)
| Lệnh | Kết quả |
|---|---|
| `npx vitest run` | 233/233 đạt (gồm cả test orchestrator không phải của Kiro) |
| `npx playwright test` (desktop + mobile 360px) | 44/44 đạt |
| `npx next lint` | sạch |
| `npx next build` | thành công |
| `npx tsx .kiro/skills/content-review/validate-content.ts` | 0 FAIL, 1 WARN cũ (`u-187` "grandmother" dài 11 chữ) |
| `npx tsc --noEmit` | 1 lỗi ở `tests/unit/orchestrator/infra.test.ts` (không phải của Kiro); code Kiro sạch |

E2e chạy trên bản build tĩnh: `python3 -m http.server 3000 --directory out`, vì `npm run start` không chạy được với `output: "export"`.

## Cách audit nhanh
1. `git diff --stat HEAD`: so với danh sách file ở các mục B–F.
2. `git diff HEAD -- src/data/questions.json`: chỉ 46 câu ở mục D3 đổi. Không đổi `correctOptionId`/`options`; `acceptedAnswers` chỉ thêm dạng "a/an".
3. `git diff HEAD -- src/data/rounds.json`: phải rỗng.
4. `npm run dev`, mở `/`, rồi:
   - Bấm "Bắt đầu".
   - Chọn sai một câu → thấy "Thử lại", không lộ đáp án.
   - Thử lại đúng → điểm +10.
   - Mở Luyện nhanh một chủ đề → 5 câu có nhiều dạng.

## File Kiro KHÔNG sửa (đã có thay đổi từ trước hoặc do người dùng)
`.gitignore`, `README.md`, `package.json`, `.kiro/steering/{content-quality,product,tech,agent-workflow}.md`, `public/audio/manifest.json` + 2 mp3 mới, `.ai/`, `tools/`, `tests/unit/orchestrator/`, `.kiro/hooks/`, `.kiro/specs/ai-workflow-platform/`, `.kiro/specs/global-success-lessons/`.
Ngoại lệ: Kiro thêm mục "Nhật ký quyết định" vào cuối `.kiro/specs/ioe-grade2/design.md`.

## Còn mở / chờ quyết
- [x] G1. 40 câu chưa có tranh (family, alphabet, numbers): làm sau. Đề xuất: numbers dùng chữ số to; alphabet bỏ dạng "chữ A → A"; family cần 6 SVG mới.
- [x] G2. Spec `global-success-lessons` (Unit 1–4): chưa bắt đầu. Còn 5 điểm nội dung chờ duyệt (câu phonics viết tiếng Việt trong `design.md`, "bike" không bắt đầu bằng k, kitten/cat, sail, sea/river/road).
  - Đối chiếu 29/11/2026 (tech-debt TD-20): G1 làm ở run `2026-11-23-g1-picture-prompts` (v0.2.0, merge 62ae708): 26 câu family/numbers có tranh; 14 câu alphabet giữ nguyên theo quyết định run. G2 làm ở run `2026-11-27-lessons-and-mock-exam` và `2026-11-28-lesson-audio`, đã merge.
- [x] G3. Font Nunito chỉ hiện nếu máy đã cài (không tải font từ mạng). Quyết định 01/12/2026 (người dùng): giữ nguyên, không đóng gói font; máy chưa cài Nunito dùng font dự phòng.
- [x] G4. Chưa thử trên Safari/iPad thật và TTS thật. Quyết định 01/12/2026 (người dùng): không thực hiện, đóng mục; chưa có bằng chứng chạy trên Safari/iPad thật.
- [x] G5. Commit: đã commit ở `e6f4818` (21/11/2026, "Apply Stitch UI v2, picture prompts, retry on wrong answer"), có trong `main`. Đối chiếu 01/12/2026.
