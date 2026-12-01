# Trò "Nghe rồi ghép chữ" theo bài học
## Mục tiêu
Trẻ nghe tiếng Anh rồi ghép chữ cái thành từ đích của bài: nghe chính từ đó, hoặc nghe cả câu có chứa từ đó. Đây là một dạng câu mới, bổ sung cho 2 trò chữ hiện có (điền chữ còn thiếu, sắp xếp chữ) trong 16 bài học.

## Bối cảnh
- Người dùng chọn ngày 01/12/2026: thêm dạng mới "Nghe rồi ghép chữ" (hướng A, dạng 2), có thêm biến thể "nghe cả câu, ghép từ" (phương án a). Run cũ `2026-12-01-letter-games-variety` (hướng làm phong phú 2 trò cũ) đã hủy vì hiểu sai hướng.
- Hiện có trong `src/data/lesson-questions.json`: 49 câu `spell-fill`, 48 câu `unscramble`, đều dùng tranh gợi ý. Cả 49 từ bài học đều có mp3 trong `public/audio/manifest.json`. Cả 49 từ đều xuất hiện trong ít nhất một câu tiếng Anh đã có trong dữ liệu (câu sắp xếp câu Unit 1–4, đề bài hoặc giải thích của Unit 5–16); conductor đối chiếu tự động, analyst cần kiểm lại.

## Hành vi mong muốn
- **Hai biến thể của dạng mới**:
  1. *Nghe từ*: bấm loa nghe từ đích (vd "pasta"), rồi ghép chữ cái thành từ đó.
  2. *Nghe câu*: bấm loa nghe cả câu có chứa từ đích (vd "I like pasta."), rồi ghép chữ cái thành từ đích. Câu chỉ để nghe, không hiển thị chữ của câu trước khi nộp (sẽ lộ đáp án).
- Không có tranh gợi ý trước khi nộp (đây là bài nghe). Sau khi nộp: hiện từ đúng, tranh của từ và nút nghe lại (biến thể câu: nghe lại cả câu và hiện câu).
- Ghép bằng cách bấm ô chữ cái (giống `unscramble`), bấm ô đã đặt để trả về; dùng được chuột, chạm, bàn phím. Không yêu cầu gõ bàn phím thật.
- Âm thanh: phát mp3 tạo sẵn qua `playText` (MG-01), chỉ phát khi trẻ bấm hoặc theo quy tắc tự phát hiện có của câu nghe (không tự phát nếu quy tắc hiện tại không cho). Thiếu giọng hoặc lỗi âm thanh: có chế độ thay thế không phạt trẻ, như câu `listening-choice` hiện nay (vd hiện tranh để ghép).
- Chấm điểm, làm lại khi sai lần 1, điểm và tiến bộ như các dạng câu hiện có. Câu mới nằm trong vòng luyện của bài tương ứng.
- Đề bài và giải thích bằng tiếng Anh ngắn (English-first), vd "Listen and spell." Đề bài cụ thể do người dùng duyệt.

## Tiêu chí chấp nhận
- [ ] Có dạng câu mới, mỗi bài trong 16 bài có câu thuộc cả hai biến thể (số câu mỗi bài do người dùng duyệt ở cổng nội dung).
- [ ] Mỗi câu nghe-câu dùng một câu tiếng Anh đã có trong dữ liệu và đã có mp3, có chứa đúng từ đích; ghi rõ câu nguồn (id câu gốc) để truy ngược. Câu mới chưa có thì báo, không tự viết.
- [ ] Test: mỗi câu chỉ có một cách ghép đúng; trước khi nộp không hiển thị từ đích, tranh hay chữ của câu nghe.
- [ ] Test âm thanh: phát đúng mp3 của từ hoặc câu qua `playText`; e2e chạy được khi gỡ speechSynthesis (phát mp3); chế độ thay thế dùng được khi không phát được.
- [ ] Không đổi id, từ đích hay đáp án của câu cũ; key localStorage không đổi; lượt đang làm cũ vẫn mở được.
- [ ] UI đọc được ở 360px và 1440×760, chạm ≥ 44px, dùng được bằng bàn phím.
- [ ] Nội dung qua bộ lọc tự động, skill `content-review` và reviewer độc lập `content-reviewer`.
- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e` xanh.

## Có đổi giao diện không
Có: renderer mới cho dạng "Nghe rồi ghép chữ" trong màn làm bài (`/play`), giữ phong cách giao diện hiện có (tham khảo `UnscrambleRenderer`, `ListeningRenderer`).

## Có đổi nội dung học, dữ liệu lưu trữ hoặc dependency không
- Nội dung học: Có. Thêm câu hỏi mới (id mới) cho 16 bài, chỉ dùng từ đích và câu tiếng Anh đã có. Danh sách câu, câu nguồn, đề bài tiếng Anh phải qua cổng duyệt nội dung.
- Schema dữ liệu câu hỏi: Có. Thêm một `kind` mới vào union `Question` (vd `listen-spell`), tương thích ngược. Cập nhật validation, engine chấm, trích xuất audio. Qua cổng duyệt.
- `product.md` hiện ghi 7 dạng câu: cần cập nhật khi người dùng duyệt.
- localStorage: Không đổi key. Dependency: Không.
- mp3: Dự kiến không cần mp3 mới. Nếu đề bài mới (vd "Listen and spell.") chưa có mp3 thì báo, chạy `npm run audio:gen` sau khi người dùng đồng ý.

## Ngoài phạm vi
- Biến thể "nghe câu, ghép câu" (phương án b), trò đoán chữ từng chữ cái, trò chọn chữ trong 3 phương án.
- Đổi 2 trò chữ hiện có (`spell-fill`, `unscramble`) và câu cũ ngoài bài học, đề thi thử.
- Viết câu tiếng Anh mới hoặc thêm từ vựng.
- Nhận diện giọng nói.

## Ràng buộc
- Theo steering hiện có: trẻ 7–8 tuổi, English-first cho bài học, tiếng Anh-Mỹ, không thu thập dữ liệu trẻ, không tracker.
- Nội dung theo `content-quality.md`: không tự chế câu hay từ, một đáp án đúng, AI không tự quyết nội dung sư phạm.
- Âm thanh theo `memory-grid.md` MG-01.
