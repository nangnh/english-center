# Thiết kế — Đợt 1 sổ nợ (CT-05, CR-6, g1-polish)
Đọc cùng `requirements.md`. Đây là đề xuất; chưa thực thi.

## Câu hỏi đã hỏi (người dùng duyệt hết theo đề xuất, 29/11/2026)
- **Q1 (TD-03, Gate nội dung)**: thêm "mom", "dad", "grandma" vào `acceptedAnswers` của f-160, f-161, f-165? Đề xuất: **thêm**. Lý do: đều là tiếng Anh-Mỹ đúng và quen với trẻ; hiện trẻ viết đúng vẫn bị chấm sai. Không đổi đáp án hiển thị. Không thêm "mommy/daddy/granny" khi chưa hỏi.
- **Q2 (TD-02)**: nút "Xóa tiến bộ" trên `/progress` hiện chỉ xóa `english-garden:progress…` (`storage.clearAll`), không xóa `english-garden:mock-exam:v1`. Khi bảng thi thử hiện ngay trên trang này, phụ huynh bấm xóa mà bảng vẫn còn sẽ khó hiểu. Đề xuất: **xóa cả kết quả thi thử**, ghi rõ trong câu xác nhận. Phương án khác: giữ riêng, thêm nút xóa riêng (nhiều nút hơn cho phụ huynh).
- **Q3 (TD-04)**: giữ cả nút tròn "Nghe" ở thẻ đề và "Nghe lại" ở phần giải thích (phương án A của design-auditor), hay chỉ giữ nút ở thẻ đề? Đề xuất: **giữ cả hai** (thay đổi nhỏ nhất: bỏ điều kiện `!isSubmitted`).

## Hướng làm theo ticket
- **TD-01**: thêm `lang` có điều kiện, ví dụ `lang={current.promptEn ? "en" : undefined}` cho tiêu đề đề bài; `questionEn` và `explanationEn` luôn là tiếng Anh nên gắn `lang="en"` cố định. Vị trí đã tìm: `PlayClient.tsx:504,516`, `MockExamClient.tsx:303,306`, `ResultsClient.tsx:146,148`, `ListeningRenderer.tsx:40,43,60`, `FillRenderer.tsx:23`. Test: unit render một câu `g-` (có `lang="en"`) và một câu cũ `c-` (không có).
- **TD-02**: component mới `MockExamBestList` dùng `loadMockExamStore` (đã có ở `src/lib/mockExamStorage.ts`), đọc trong `useEffect`. Nếu `MockExamResult.tsx` đã có bảng tương tự, tách phần bảng ra dùng chung thay vì viết lại. Định dạng thời gian dùng lại `formatTime` của trang progress. Test: unit cho 0/1/5 kết quả và store hỏng; e2e: làm một đề thi thử rồi vào `/progress` thấy dòng kết quả.
- **TD-03**: sửa nguồn `scripts/content/source.ts`, chạy `generate.ts`; diff `questions.json` chỉ được chạm 3 mảng `acceptedAnswers`. Cập nhật test dữ liệu cũ nếu test đang khóa cứng 253 câu (ghi rõ lý do, không nới test khác).
- **TD-04**: bỏ `!isSubmitted` ở `PlayClient.tsx` (khối `cardListen`), giữ `key={current.id}`. Kiểm e2e câu sai 2 lần có nút nghe ở thẻ đề.
- **TD-05**: tăng kích thước `eg-q-img` ở breakpoint desktop thấp theo chiều cao màn (ví dụ dùng `min(…, …vh)` trong `globals.css`), giữ `g1-no-scroll` xanh ở 1440×760 và MacBook 13". Đo lại trước khi sửa vì có thể đã thay đổi sau v0.3.0.
- **TD-06**: ~~thêm `padding-bottom` cho vùng trả lời~~ (bị loại khi làm: padding chỉ thêm chỗ ở cuối trang, không gỡ được chỗ chồng ở giữa trang). Đã làm: thanh chỉ dính đáy khi đã có đáp án (`draft`), kèm `scroll-padding-bottom: 112px` cho `html:has(.eg-play)` để ô nhập/focus không nằm dưới thanh.
- **TD-07**: tách hàm nhỏ `promptImageFields(item)` trong `generate.ts`; xác minh bằng chạy bộ sinh và `git diff --exit-code src/data/questions.json`.
- **TD-08**: thay `G1_RANGES` bằng lọc câu có `promptImage` trong family/numbers từ `src/data`; bỏ assertion `byId.size > 0`, thay bằng so số câu lọc được với số câu đã kiểm.
- **TD-20**: chỉ sửa markdown.

## Rủi ro
| Rủi ro | Khả năng | Ảnh hưởng | Giảm thiểu |
|---|---|---|---|
| TD-05/TD-06 làm màn desktop thấp bị cuộn lại | Trung bình | Thấp | Chạy `g1-no-scroll` và e2e 360px trước/sau |
| TD-03 làm đỏ test khóa dữ liệu cũ | Cao | Thấp | Cập nhật đúng 3 câu trong test, ghi lý do |
| TD-02 hydration mismatch | Thấp | Trung bình | Đọc store sau mount, render rỗng ở server |
| TD-02 xóa nhầm dữ liệu thi thử | Thấp | Trung bình | Theo Q2; câu xác nhận nêu rõ phạm vi xóa |

## Cách chạy
Có thể chạy bằng team (`npm run ai`, cần viết thêm request trong `.ai/requests/`) hoặc làm trực tiếp theo `tasks.md`. Đợt này nhỏ, ít rủi ro nên đề xuất làm trực tiếp; TD-03 vẫn qua cổng nội dung.

## Nhật ký quyết định
- 29/11/2026: lập sổ nợ; CR-NEW-1 và CT-2 đóng; TD-09 (python3 trong Playwright) để sau vì đổi cấu hình test cần duyệt riêng.
- 29/11/2026 (thực thi đợt 1):
  - TD-01: thêm `enLang()` trong `src/lib/keyword.ts`, dựa trên `isEnglishOnly`. 14 câu cũ c-188…194, f-195…201 có `questionEn` lẫn chữ Việt ("chữ A") nên không gắn `lang="en"`, giữ `lang="vi"` của trang. Phương án bị loại: gắn `lang="en"` cố định cho `questionEn` (sai với 14 câu này).
  - TD-05: tranh to theo trạng thái (lớp `eg-q-img--idle`, `calc(100dvh - 552px)`), có transition 0,2s; `prefers-reduced-motion` đã tắt transition toàn cục. Đo 1440×760: tranh 124 → 192px, không cuộn. Đánh đổi: tranh co lại khi nộp, vì khung phản hồi cần chỗ; giữ một cỡ cho mọi trạng thái thì không thể to hơn.
  - TD-06: đo 360×740 trước khi sửa: thanh 658–718 che đáp án A 630–703. Sau khi sửa: lúc chưa chọn, thanh nằm cuối trang (1025–1085), không che. Còn lại: sau khi bé chạm A, thanh dính đáy che nửa dưới A (đáp án đã chọn), giống trước khi sửa.
  - TD-07: trước khi refactor, bộ sinh KHÔNG cho ra lại đúng `questions.json`: `scripts/content/source.ts` còn alt cũ của fish, duck, milk, ruler (đổi ở commit dfd5ce1, đã được duyệt theo `APPROVED_ALT` trong `g1-picture-prompts.test.ts`). Đã sửa `source.ts` cho khớp dữ liệu đang phát hành (khớp `<desc>` của SVG); dữ liệu phát hành không đổi. Sau đó refactor bằng `promptImageOf()`, `cmp` cho `questions.json` và `rounds.json` giống từng byte.
  - TD-03: thêm trường tùy chọn `extraAnswers` cho `WordItem` (chỉ dùng ở bộ sinh, không phải schema dữ liệu app). Test hồi quy so với BASE dùng chung `tests/unit/approved-content-changes.ts` để chỉ cho phép đúng 3 thay đổi đã duyệt.
  - TD-02: tách `MockExamBestList` dùng chung cho màn kết quả và `/progress`; thêm `clearMockExamStore()`. Khóa `english-garden:mock-exam:v1` và schema giữ nguyên.
- 29/11/2026 (đợt 2):
  - TD-11: thiết kế B (`.ai/runs/2026-11-27-lessons-and-mock-exam/artifacts/designs/B/lessons-list.png`). Lệch có chủ ý so với ảnh: (1) không có icon loa trong chip phonics, vì chip nằm trong link và không phát âm, icon loa sẽ gây hiểu nhầm; (2) dấu "⭐" thay cho "3/3"; (3) câu dưới CTA là "Tiến bộ chỉ lưu trên thiết bị này." thay cho "…lưu tự động trên thiết bị an toàn" (không hứa "an toàn"); (4) CTA chỉ dính đáy trên điện thoại, từ `sm` trở lên nằm cuối trang để không che thẻ 3–4 ở desktop thấp; (5) header avatar/loa là TD-12, chưa làm. Tên bài: bỏ `overflow-wrap:anywhere` (từng ngắt "countrysid|e"), dùng cỡ chữ `text-base` ở <400px.
  - TD-13: đo lại 1440×760: 11/12 câu unscramble `g-` cuộn 31px ở sai lần 2 (g-040 tình cờ ghép đúng nên không đo được). Nguyên nhân: hàng chữ đã dùng hết (ô xám bị khóa) vẫn chiếm ~90px dưới khung giải thích. Sửa: ẩn hàng chữ khi đã nộp và mọi chữ đã dùng; áp dụng cho mọi câu unscramble (kể cả `u-` cũ), vì hàng đó không còn thao tác được. Sau sửa: 0px ở cả 11 câu.
  - TD-14: hash nội dung JSON trong `toMatchInlineSnapshot`; bỏ test "git BASE đọc được" (không còn dùng git). Giá trị snapshot lấy lúc test cũ (so với b004527 + 3 đáp án đã duyệt) đang xanh. `legacy-questions-unchanged` và `g1-picture-prompts` vẫn so với git BASE; chưa đổi vì không nằm trong CR-5.
  - TD-17: `parseProposals` gán `group` bằng ô "Nhóm" khi bảng có cột "Từ khác loại"; chỉ ảnh hưởng hiển thị báo cáo (`group` không dùng để lọc).
  - TD-10 (người dùng chọn "tách 30/20"): làm dạng suất giữ riêng trong tổng 50, không phải hai ngăn cứng. Mỗi loại luôn còn ít nhất suất của mình (30 thi, 20 khác); chỗ loại kia chưa dùng hết thì dành cho lượt mới nhất của bất kỳ loại nào. Lý do: với hai ngăn cứng, máy đang có, ví dụ, 45 lượt thi sẽ mất ngay 15 lượt khi nâng cấp dù chưa có lượt bài học nào. "Khác" gồm vòng `lesson-0N`, luyện nhanh chủ đề và `quick-lesson-0N`. Đề thi thử lưu khóa riêng, không tính. Không đổi khóa/schema; lượt đang làm là lượt mới nhất nên luôn được giữ.
  - TD-09: người dùng chọn giữ nguyên. Bỏ qua `prebuild` là cố ý (`audio:gen` có thể gọi Edge TTS). CI (`deploy.yml`) không chạy e2e. Chỉ ghi yêu cầu `python3` vào README. Phương án bị loại: server tĩnh Node (`scripts/serve-static.mjs`), vì phải đổi `playwright.config.ts` mà không có lỗi thực tế.
  - TD-12 (người dùng chọn "thêm nút loa"): dùng lại `SoundToggle`; `PageHeader` có thêm prop `actions` (trang khác không truyền nên không đổi). Đề thi thử: nút loa thế chỗ ô trống bên phải tiêu đề. Không làm avatar, vì app không có tài khoản. Giới hạn: cài đặt này hiện chỉ điều khiển tiếng hiệu ứng và lời khen ở màn làm bài (`PlayClient`). Trang bài học và đề thi thử chưa phát âm thanh nào thuộc cài đặt này (nút "Nghe" là thao tác chủ động nên không bị tắt). Vì vậy bấm loa ở hai trang đó chỉ đổi cài đặt, có tác dụng khi vào làm bài. TD-16 (phát lời khen ở kết quả đề thi thử) sẽ là âm thanh đầu tiên của đề thi thử tuân theo nút này.
  - TD-15: người dùng chọn "cho đọc bình thường không sao". Giữ nguyên: c-188…c-194 vẫn tự đọc `questionEn` bằng Web Speech khi câu hiện lên (âm thanh bật). Nút "Nghe" thẻ đề và "Nghe lại" vẫn chặn chữ Việt như trước. Phương án bị loại: chặn tự đọc bằng `isEnglishOnly`; viết lại 7 câu English-first (đổi nội dung).
  - TD-16 (người dùng: "vẫn phát lời khen, nếu chưa có mp3 thì tạo file audio"): cả 3 lời khen có thể hiện đã có mp3 trong `public/audio/manifest.json` ("Great effort!" fa97eaccc05153c0, "Good job! Keep going!" a2cad481eab32422, "Nice try! Let's practice more." aea407ade3744a94), nên KHÔNG chạy `audio:gen` và không ra mạng. Phát trong effect lưu kết quả (chạy đúng một lần mỗi đề), đọc `soundOn` qua ref; nút loa ở header chuyển sang chế độ điều khiển để cùng trạng thái với `MockExamClient`. Không đọc tiền tố "Time's up!" (không có mp3). Hết giờ mà bé không thao tác thì trình duyệt có thể chặn tự phát, khi đó im lặng.
