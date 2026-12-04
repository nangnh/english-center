# Luyện phonics theo Unit
## Mục tiêu
Trẻ luyện nghe và nhận ra âm đích (phonics) của từng Unit trong sách Tiếng Anh 2 Global Success (vd /k/ trong kite, bike, kitten), bằng một bài luyện ngắn ngay trong bài học. Hiện dữ liệu đã có âm của cả 16 bài (`lessons.json` trường `phonics`: p, k, s, r, q, x, j, v, y, z, i, a, n, er, sh, t) nhưng chỉ hiện thành nhãn, chưa có bài luyện nào.

## Bối cảnh
- Người dùng chọn hướng 1 ngày 03/12/2026 sau khi review tổng web.
- Mỗi Unit có 3 từ (lesson-13 có 4), tranh và mp3 giọng Mỹ của từng từ. Không có mp3 cho âm đứng riêng.
- Sách: mỗi Unit có phần phonics với chữ cái/âm và 3 từ ví dụ (`.kiro/reference/lession english grade 2.md`).

## Hành vi mong muốn
- Trong mỗi bài học (`/lessons`), có phần luyện phonics của Unit đó (vd "Sounds" hoặc tên khác được duyệt), vào được bằng một chạm.
- Dạng bài đề xuất (analyst đề xuất, người dùng duyệt danh sách cuối):
  1. *Nghe âm, chọn từ*: nghe âm đích (hoặc mẫu "k, k, kite"), chọn tranh/từ bắt đầu bằng âm đó trong 3 phương án.
  2. *Nghe từ, chọn chữ*: nghe từ, chọn chữ cái/cụm chữ đầu (vd k / s / p; sh / t).
  3. *Tìm từ không có âm*: 3 tranh, chọn tranh không có âm đích.
- Âm thanh đi qua `playText` (MG-01). Âm đứng riêng khó đọc đúng bằng TTS: analyst phải đề xuất cách phát (chữ cái + từ mẫu, hay mp3 âm riêng), người dùng nghe thử mẫu trước khi dùng.
- English-first: đề bài và giải thích tiếng Anh ngắn, có tranh; không dịch nghĩa.
- Chấm điểm, làm lại khi sai, tiến bộ như các dạng câu bài học hiện có.

## Tiêu chí chấp nhận
- [ ] 16 bài đều có phần luyện phonics, mỗi bài đủ số câu đã duyệt.
- [ ] Mỗi câu đúng một đáp án; nhiễu là từ/âm đã học, không vô tình cũng có âm đích (vd "er" và "sh" cần kiểm vị trí âm).
- [ ] Mọi văn bản đọc to có mp3 trong manifest; mp3 mới chỉ tạo sau khi người dùng đồng ý (`npm run audio:gen`).
- [ ] e2e chạy được khi gỡ speechSynthesis; có chế độ thay thế khi không phát được.
- [ ] Không đổi id, từ đích hay đáp án câu cũ; key localStorage không đổi.
- [ ] UI đọc được ở 360px và 1440×760, chạm ≥ 44px, bàn phím dùng được.
- [ ] Nội dung qua bộ lọc tự động, skill `content-review` và reviewer độc lập.
- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e` xanh.

## Có đổi giao diện không
Có: trang bài học (`/lessons`, `LessonsClient`), màn làm bài (`/play`) nếu thêm renderer. Cần ui-designer ít nhất 2 phương án.

## Có đổi nội dung học, dữ liệu lưu trữ hoặc dependency không
- Nội dung học: Có. Câu mới (id mới) dùng từ và âm đã có; đề bài tiếng Anh mới. Qua cổng nội dung.
- Schema câu hỏi: có thể thêm `kind` mới; tương thích ngược; qua cổng duyệt.
- mp3: có thể cần mp3 cho âm hoặc đề bài mới; báo và chờ đồng ý.
- localStorage, dependency: Không.

## Ngoài phạm vi
- Nhận diện giọng nói, chấm phát âm của trẻ.
- Âm ngoài 16 âm của sách; từ mới.
- Đổi vòng luyện IOE cũ, đề thi thử, Góc chơi.

## Ràng buộc
- Theo steering: trẻ 7–8 tuổi, English-first, tiếng Anh-Mỹ, không thu thập dữ liệu trẻ, không tracker.
- `content-quality.md`: không tự chế từ/câu, một đáp án đúng; `memory-grid.md` MG-01.
