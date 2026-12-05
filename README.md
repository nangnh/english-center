# English for Tom — Luyện tiếng Anh lớp 2

Website luyện tiếng Anh cho học sinh lớp 2 (7–8 tuổi), lấy cảm hứng từ mô hình
vòng tự luyện của ioe.vn nhưng **nội dung, hình ảnh và nhận diện hoàn toàn tự
sáng tác**. Đây là sản phẩm luyện tập độc lập, **không liên kết, không phải bản
sao và không được tài trợ bởi IOE**. Toàn bộ dữ liệu chỉ lưu trên thiết bị.

MVP đã được Kiro xây hoàn chỉnh và kiểm thử. Hướng dẫn bên dưới là cách chạy
thật.

## Yêu cầu hệ thống
- Node.js ≥ 18.18 (đã kiểm thử trên Node v20.18.1, npm 10).
- Trình duyệt hiện đại. Tính năng nghe (TTS) cần giọng tiếng Anh cài sẵn trong
  hệ điều hành/trình duyệt.

## Cài đặt và chạy
```bash
npm install
npm run dev
```
Mở địa chỉ localhost hiển thị trong terminal (mặc định http://localhost:3000).

Chạy bản production cục bộ:
```bash
npm run build
npm run start
```

## Kiểm thử
```bash
npm run lint        # ESLint
npm run typecheck   # TypeScript strict (tsc --noEmit)
npm test            # Unit + component (Vitest + Testing Library)
npm run build       # Build production
npm run test:e2e    # End-to-end (Playwright)
```

Lần chạy gần nhất (cục bộ, macOS, Node v20.18.1):
- lint: không lỗi/cảnh báo.
- typecheck: không lỗi.
- unit: **96/96** test qua (13 file).
- build: compiled successfully, 7 route.
- e2e: **38/38** test qua trên desktop (Chromium) và mobile 360px (Pixel 5).

Lần đầu chạy e2e cần cài trình duyệt Playwright:
```bash
npx playwright install chromium
```

e2e tự build bằng `npx next build` (bỏ qua `prebuild`/`audio:gen` để không ra mạng) rồi phục vụ thư mục
`out/` bằng `python3 -m http.server 3000`, nên máy chạy e2e cần có `python3`. Nếu cổng 3000 đã có server,
Playwright dùng lại server đó (nhớ build lại trước khi chạy).

### Bằng chứng video e2e
`npm run test:e2e` được cấu hình `video: "on"`, mỗi test sinh một file `.webm`
trong thư mục `test-results/` (giữ nguyên định dạng webm). Muốn tắt quay video,
đổi `video` trong `playwright.config.ts`.

## Phạm vi và cách chơi
- Trang chủ → Luyện nhanh / Vòng luyện / Tiến bộ.
- **Luyện nhanh**: chọn 1 trong 7 chủ đề, làm 5 câu, không giới hạn giờ, không
  ảnh hưởng việc mở khóa vòng.
- **Vòng luyện**: 8 vòng × 20 câu (4 chặng × 5), mỗi vòng 30 phút. Đạt ≥150/200
  để mở vòng tiếp theo. Vòng 1 mở sẵn.
- **7 dạng câu**: chọn đáp án, chọn tranh, nối cặp (3 cặp/câu), điền từ, nghe
  chọn đáp án, điền chữ cái còn thiếu (spell-fill), sắp xếp chữ cái
  (unscramble). Nối cặp và sắp xếp chữ dùng click hoặc bàn phím, không bắt buộc
  kéo thả. Hai dạng trò chơi chữ là nội dung phổ thông tự sáng tác, không mô
  phỏng nhận diện IOE.
- **Tiến bộ**: điểm tốt nhất mỗi vòng, huy hiệu và bảng thành tích — tất cả
  "Trên thiết bị này". Có nút xóa dữ liệu xác nhận hai bước cho phụ huynh.

### Bài học Unit 1–16 (`/lessons`)
- 16 bài theo danh sách bài của sách Tiếng Anh 2 Global Success (tệp tham khảo
  `.kiro/reference/`), mỗi bài 3 từ (Unit 13 có 4 số: eleven, thirteen,
  fourteen, fifteen). Đây là tham khảo, không phải sản phẩm liên kết với sách.
- Mỗi bài có **thẻ từ** kèm hình và nút **Nghe**. Lời hướng dẫn và giải thích
  của bài học dùng tiếng Anh đơn giản, hình ảnh đi trước.
- Có 16 vòng `lesson-01`…`lesson-16`, **luôn mở**, không nằm trong chuỗi mở
  khóa và **không ảnh hưởng việc mở khóa 8 vòng thi**.
- Đạt ≥150 điểm ở một bài sẽ nhận huy hiệu `lesson-N-done` (N = 1…16).
- Mỗi bài có **Luyện nhanh 5 câu** riêng (không giới hạn giờ).
- Thêm dạng câu **tìm từ khác loại** (odd-one-out): chọn từ không cùng nhóm với
  các từ còn lại. Dạng này là phần thêm, không nằm trong bộ 7 dạng bắt buộc của
  mỗi vòng.
- Thêm dạng câu **Nghe rồi ghép chữ** (`listen-spell`, duyệt 01/12/2026): bé
  nghe một từ hoặc một câu ngắn, rồi bấm chữ trong kho để ghép từ đích vào các
  ô. Mỗi bài có 2 câu dạng này (1 nghe từ, 1 nghe câu), thay 2 câu trong vòng
  bài; vòng vẫn 20 câu. Dạng này chỉ có trong bài học (vòng bài và luyện nhanh
  theo bài), không vào đề thi thử, không nằm trong bộ 7 dạng bắt buộc.
- Âm thanh của dạng này cần mp3 tạo sẵn (Web Speech khi thiếu hoặc lỗi mp3).
  Khi không phát được âm thanh, trang tự chuyển (hoặc bé bấm "Không nghe
  được? Dùng tranh thay thế") sang **đề thay thế** "Look and spell." (xem tranh
  rồi ghép chữ), không bị trừ điểm.
- Mọi văn bản bài học được đọc to có **mp3 tạo sẵn** (Unit 5–16 thêm 220 mp3,
  giọng en-US-AriaNeural); Web Speech chỉ dùng khi thiếu hoặc lỗi mp3.
- Tranh lấy từ **Noto Emoji** (Apache 2.0) và tạo bằng **Google Stitch**; nguồn
  từng file ở `public/illustrations/ATTRIBUTION.md`. Tranh còn yếu đã biết:
  `yams.svg` (rổ che bớt củ), `zebu.svg` (đầu hơi rối ở cỡ nhỏ).

### Đề thi thử (`/mock-exam`)
- 20 câu, **15 phút**, lấy từ câu của bài học **Unit 1–4** và câu tìm từ khác
  loại (Unit 5–16 chưa vào đề thi thử). Hết giờ thì **tự nộp bài**.
- Chỉ lưu **5 lần làm tốt nhất, trên thiết bị này**. Không có bảng xếp hạng
  toàn quốc.
- Đây là đề luyện do dự án tự thiết kế, **không phải quy chế hay đề thi IOE**.

### Góc chơi (`/games`)
- Trang chủ có khối **Góc chơi** dẫn tới `/games`. Bé chọn một trong 4 trò
  (hoặc bấm **Chơi ngẫu nhiên**), chọn một bài hoặc **Trộn bài đã học**, rồi
  bấm **Bắt đầu**.
- 4 trò, mỗi lượt **60 giây** (đếm ngược 3-2-1 rồi "Go!"):
  - **Find the Pairs**: lật thẻ tìm cặp từ và tranh của bài.
  - **Listen and Find**: nghe từ rồi chọn 1 trong 3 tranh cùng bài.
  - **Quick Sentences**: xếp thẻ từ thành câu, chỉ một thứ tự đúng.
  - **Missing Word**: xem tranh, chọn từ còn thiếu trong câu (3 phương án).
- Từ và câu lấy lại từ bài học Unit 1–16 đã duyệt, không có từ hay câu mới.
  "Bài đã học" là bài đã hoàn thành ít nhất một lượt; chưa có bài nào thì dùng
  Unit 1.
- Đúng liên tiếp được hệ số x2/x3 và thưởng nhanh; sai không trừ điểm, không
  trừ giây, không cộng giây thưởng. Có nút **Tạm dừng**; đồng hồ cũng dừng khi
  chuyển tab và khi đang phát âm thanh.
- Kết quả trò chơi **không ảnh hưởng** điểm vòng, huy hiệu, mở khóa hay lịch sử
  lượt. Rời trang hoặc tải lại giữa lượt thì lượt đó bị hủy, không lưu.
- **Kỷ lục** (theo trò và bài đã chọn) chỉ lưu **trên thiết bị này**, ở khóa
  riêng `english-garden:games:v1`. Không có bảng xếp hạng. Nút xóa dữ liệu ở
  trang **Tiến bộ** xóa luôn kỷ lục trò chơi.
- Âm thanh: trò Nghe phát mp3 tạo sẵn (Web Speech khi thiếu hoặc lỗi mp3), cần
  thao tác của bé nên trình duyệt có thể chặn phát tự động. Khi không phát được,
  trò tự chuyển sang hiện chữ, không phạt. Lời trong trò ("Ready?", "Go!",
  "Time's up!", "New record!") chỉ hiện chữ, không đọc to.

### Luyện âm (`/sounds`)
- Trên thẻ bài (trang chi tiết bài ở `/lessons`) có nút **Luyện âm …** kèm âm
  của bài (vd "Luyện âm k", "Luyện âm qu"), dưới nút **Luyện nhanh 5 câu**. Nút
  mở `/sounds/?unit=N`; nút ← quay về bài.
- Mỗi lượt có 3 bước:
  - **Meet**: xem chữ đích và các từ của bài, bấm loa để nghe từ. Bước này không
    chấm điểm.
  - **Find**: chọn tranh có âm của bài (3 tranh mỗi câu).
  - **Odd one out**: chọn tranh không có âm của bài (3 tranh mỗi câu).
- Âm được nghe qua **mp3 của từ** (vd kite, bike, kitten); chữ đích trong từ
  được **tô màu**. Không có mp3 âm đứng riêng, không đọc tên chữ cái.
- Bé chọn tranh rồi bấm **Kiểm tra**. Sai lần 1 thì được **thử lại** (không lộ
  đáp án); lần 2 mới chấm và hiện đáp án kèm giải thích. Không giới hạn giờ.
- Hết lượt bé nhận **1–3 sao** (3 sao khi đúng hết, 2 sao khi đúng ít nhất 60%).
  Kết quả không ảnh hưởng điểm vòng, huy hiệu, mở khóa hay lịch sử lượt. Rời
  trang hoặc tải lại giữa lượt thì lượt đó bị hủy, không lưu.
- **Kết quả tốt nhất** mỗi bài (sao hiện cạnh nút Luyện âm) chỉ lưu **trên
  thiết bị này**, ở khóa riêng `english-garden:phonics:v1`. Nút xóa dữ liệu ở
  trang **Tiến bộ** xóa luôn khóa này.
- Khi không phát được âm thanh, trang hiện **chữ của từ dưới mỗi tranh** cho
  cả lượt (chưa tô chữ đích trước khi chấm), không trừ điểm.

### Ôn tập hằng ngày (trang chủ, `/progress`)
- Trang chủ có thẻ **Ôn tập hôm nay**, nằm ngay dưới thẻ chào. Thẻ cho biết có
  bao nhiêu câu cần ôn, chuỗi ngày học và nút **Ôn ngay**. Sổ trống thì thẻ gợi
  ý **Học Bài N** (bài đầu tiên chưa đạt), dẫn tới `/play/?round=lesson-NN`.
- **Ghi sổ khi sai ở lần trả lời đầu**: ở bài học, vòng luyện và luyện nhanh,
  câu bị chấm sai ở lần 1 vào sổ ngay (làm đúng ở lần làm lại vẫn ở trong sổ).
  Ở **đề thi thử**, các câu đã trả lời mà sai được ghi lúc nộp bài (kể cả tự nộp
  khi hết giờ); câu bỏ trống không ghi. Góc chơi và Luyện âm không ghi sổ.
- **Lượt ôn** có tối đa **5 câu**, không giới hạn giờ, ở `/play/?round=review`.
  Lượt ôn dùng lại màn làm bài sẵn có, ưu tiên câu lâu chưa ôn nhất. Kết quả hiện
  ngay tại màn làm bài, **không** vào lịch sử lượt.
- **Ra khỏi sổ** khi câu được trả lời **đúng ngay ở lần 1** trong lượt ôn vào
  **2 ngày lịch khác nhau** (ngày trùng với lần sai gần nhất không tính). Sai lại
  ở bất kỳ đâu thì tính lại từ đầu.
- **Chuỗi ngày** tính khi bé xong một lượt ôn, một lượt vòng bài học
  (`lesson-NN`), luyện nhanh theo bài hoặc Luyện âm. Góc chơi, vòng thi, luyện
  nhanh theo chủ đề và đề thi thử không tính. Ngày tính theo giờ thiết bị; học
  hôm qua thì chuỗi vẫn hiện, bỏ quá một ngày thì về 0 (không có lời trách).
- Trang **Tiến bộ** có mục **Sổ ôn tập** (các từ cần ôn, kèm số lần sai) và
  **Chuỗi ngày học** (lịch 7 ngày gần nhất).
- Sổ và chuỗi ngày chỉ lưu **trên thiết bị này**, ở khóa riêng
  `english-garden:review:v1`. Sổ giữ tối đa 100 câu. Nút xóa dữ liệu ở trang
  **Tiến bộ** xóa luôn khóa này. Sổ ôn tập **không** vào điểm, huy hiệu, mở khóa
  hay lịch sử lượt. Không có tiếng mới: lượt ôn dùng đường âm thanh sẵn có.

Cấu trúc MVP (8 vòng, 30 phút, mốc 150 điểm…) là **quyết định thiết kế riêng**,
không phải cấu trúc hay quy chế thi IOE chính thức. Nội dung phù hợp lứa tuổi
nên được phụ huynh/giáo viên duyệt trước khi dùng rộng rãi.

## Lưu trữ, âm thanh và quyền riêng tư
- **Không backend, không tài khoản, không tracker, không thanh toán, không API
  trả phí.** Không gửi dữ liệu ra ngoài thiết bị.
- Tiến bộ lưu trong `localStorage` theo schema versioned. Dữ liệu **không đồng
  bộ** giữa máy/trình duyệt và sẽ mất nếu xóa dữ liệu trình duyệt.
- Đề thi thử lưu ở khóa riêng `english-garden:mock-exam:v1`. Khóa tiến bộ cũ
  `english-garden:progress:v1` và `schemaVersion` giữ nguyên, nên tiến bộ đã có
  không bị mất.
- Nếu `localStorage` bị chặn/hỏng/khác phiên bản, ứng dụng không crash mà chuyển
  sang chế độ bộ nhớ tạm và báo rõ.
- Thời gian vòng tính theo mốc deadline tuyệt đối: reload hay chuyển tab không
  đặt lại 30 phút.
- Nghe qua Web Speech API (`speechSynthesis`), tốc độ chậm (~0.8). **TTS phụ
  thuộc giọng cài sẵn của trình duyệt, không đảm bảo offline hay trên mọi trình
  duyệt.** Khi không có giọng tiếng Anh, câu nghe cho dùng **bài đọc thay thế**
  cùng độ khó/điểm (ghi rõ đây không phải bài nghe), không phạt trẻ.
- **Tương tác**: khi câu (không phải dạng nghe) hiển thị, hệ thống tự đọc từ
  khóa tiếng Anh một lần; trình duyệt có thể chặn phát tự động lần đầu (chính
  sách autoplay) nên vẫn có nút Nghe để phát lại. Dạng nghe **không bao giờ tự
  phát** để không lộ đáp án.
- Trả lời đúng: hiệu ứng **tung hoa** + âm thanh chúc mừng; trả lời sai: âm báo
  nhẹ + lời động viên tiếng Việt. Âm thanh **tổng hợp bằng Web Audio API** (không
  tải file ngoài). Có nút **bật/tắt âm thanh** (lưu trên thiết bị); hiệu ứng tôn
  trọng `prefers-reduced-motion`.
- Câu nhập chữ (điền từ, điền chữ còn thiếu) **tự động đưa con trỏ vào ô nhập**.
- Không có bảng xếp hạng công khai hay cơ chế chống gian lận/chỉnh đồng hồ.

## Cấu trúc mã nguồn
```
src/
  app/            Next.js App Router: /, /topics, /rounds,
                  /play/[roundId], /results/[attemptId], /progress
  components/     UI trẻ em, QuestionRenderer + 5 renderer theo dạng,
                  AudioButton, Timer, ProgressBar, PlayClient, ResultsClient,
                  hook useProgress
  lib/            Logic thuần tách UI: validation, engine (reducer/chấm điểm),
                  scoring, storage (versioned + fallback), tabs (khóa đa tab),
                  speech, session, shuffle, badges, letters (trò chơi chữ),
                  sound (Web Audio), keyword (tự phát từ khóa)
  data/           questions.json (253 câu), rounds.json (8 vòng), loader
  types/          Discriminated unions: Question, Round, Attempt, Progress
public/illustrations/   23 tranh SVG tự vẽ, có mô tả truy cập (alt)
scripts/content/        Bộ sinh dữ liệu gốc + nội dung nguồn (source.ts)
tests/unit/     11 file unit/component (Vitest + Testing Library)
tests/e2e/      Playwright: smoke, quick, round, timeout, progress,
                audio fallback, matching bằng bàn phím, trò chơi chữ cái
```

Tái sinh dữ liệu câu hỏi (sau khi sửa `scripts/content/source.ts`):
```bash
npx tsx scripts/content/generate.ts
```
Bộ sinh tự kiểm tra ≥160 câu, mỗi chủ đề ≥15, mỗi dạng ≥15, 8 vòng ×20 đủ 5 dạng
và báo lỗi nếu thiếu.

### Sinh dữ liệu bài học
```bash
npx tsx scripts/content/generate-lessons.ts --dry-run   # chỉ in, không ghi file
npx tsx scripts/content/generate-lessons.ts             # ghi dữ liệu bài học
```
Nguồn nội dung là `scripts/content/lessons-source.ts`; mỗi mục có `sourceRef`
(truy ngược tới `sources.md`, chỉ nằm trong script, không ghi vào JSON). Nội
dung tham khảo từ web chỉ là đề xuất và phải qua nhiều lớp trước khi vào
`src/data`: bộ lọc tự động `scripts/content/filter-proposals.ts`, skill
`content-review`, reviewer độc lập, rồi người dùng duyệt.

## Cách demo nhanh
1. `npm install && npm run dev`, mở localhost.
2. Trang chủ → **Luyện nhanh** → chọn một chủ đề → làm 5 câu → xem kết quả.
3. Trang chủ → **Vòng luyện** → Vòng 1 → làm vài câu, thử nút Nghe (nếu máy có
   giọng tiếng Anh) hoặc chọn "Dùng bài đọc thay thế".
4. Hoàn thành vòng để xem điểm; đạt ≥150 sẽ mở Vòng 2.
5. Trang chủ → **Tiến bộ** để xem huy hiệu, bảng thành tích và nút xóa dữ liệu
   hai bước.

## Quy trình AI Agent (orchestrator)

Orchestrator (`tools/orchestrator/`, cấu hình trong `.ai/`) điều phối một feature qua state machine, có 4 điểm người dùng duyệt. Thiết kế: `.kiro/specs/ai-workflow-platform/design.md`.

Làm một feature mới:

1. Commit hoặc stash mọi thay đổi (working tree chính phải sạch trước khi tạo worktree).
2. Viết yêu cầu vào một file markdown, rồi `npm run ai -- new <feature-id> --request <file.md>`.
3. Nếu feature có giao diện (`has_ui`), agent `ui-designer` tạo tối thiểu 2 phương án UI/UX bằng Google Stitch. Xem `approvals/5-package.md` và ảnh trong `artifacts/designs/`, rồi chọn: `npm run ai -- approve <run-id> --checkpoint 5 --by <tên> --design <id>`. Muốn thiết kế lại thì `request-changes` kèm `--feedback`.
4. `npm run ai -- advance <run-id>` chạy các bước tự động đến điểm dừng. `npm run ai -- next <run-id>` in hướng dẫn cho agent ở bước hiện tại (đưa cho Kiro hoặc agent khác làm). Agent chỉ ghi artifact ở `.ai/runs/<run-id>/artifacts/` hoặc sửa file trong worktree.
5. Tại mỗi checkpoint, đọc `.ai/runs/<run-id>/approvals/<n>-package.md` rồi chạy `approve`, `request-changes` hoặc `reject` (hai lệnh sau bắt buộc `--feedback`). Quyết định gắn với hash của artifact; artifact đổi thì phải duyệt lại.
6. Sau checkpoint #4, tự merge nhánh `ai/<feature-id>`, rồi `confirm-merged`. Orchestrator không merge và không deploy.

`npm run ai` không có tham số in danh sách lệnh. Run bị `BLOCKED` (ngoài scope, gate đỏ lặp lại, hết ngân sách, quá thời gian) chỉ tiếp tục khi bạn chạy `resume` hoặc `cancel`.

Giới hạn hiện tại: orchestrator chưa tự gọi agent (bạn hoặc Kiro thực hiện bước agent theo `next`); quyền của agent được thực thi bằng worktree riêng, allowlist file và kiểm tra diff, chưa có sandbox hệ điều hành; chưa chạy thử với một feature thật.

## Giới hạn đã biết (chưa kiểm thử)
- Tranh `yams.svg` và `zebu.svg` (Unit 9, 10) chưa thật rõ ở cỡ nhỏ; người dùng
  chấp nhận tạm, ghi là điểm yếu đã biết.
- Câu spell-fill và unscramble của bài học **chưa có hình gợi ý**.
- Chưa chạy thủ công trên Safari/Chrome thật để xác nhận giọng TTS và thao tác
  chạm vật lý; e2e dùng speechSynthesis giả lập, không dùng TTS thật.
- Kiểm tra khả năng tiếp cận ở mức cơ bản (vai trò/aria, focus, vùng chạm, tương
  phản, điều hướng bàn phím). Chưa kiểm thử đầy đủ với trình đọc màn hình thực;
  tuân thủ WCAG đầy đủ cần kiểm thử thủ công với công nghệ hỗ trợ và chuyên gia.

- Lịch sử 50 lượt gần nhất dùng chung cho vòng bài và vòng thi, nên luyện nhiều
  vòng bài có thể đẩy lượt vòng thi cũ ra khỏi lịch sử. Điểm tốt nhất và trạng
  thái mở khóa không bị mất (CR-4).
- Câu điền từ theo hình của bài học chỉ chấp nhận từ của bài, ví dụ hình sand
  không nhận “beach” dù hợp lý (CT-07).

## Nguồn tham khảo và mức độ xác minh
Xem `.kiro/steering/product.md`. Các thông số MVP là thiết kế riêng, không phải
quy định IOE chính thức.
