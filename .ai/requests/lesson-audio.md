# Âm thanh tạo sẵn cho bài học và đề thi thử
## Mục tiêu
Trên thiết bị không có giọng tiếng Anh của trình duyệt, trẻ vẫn nghe được từ trong thẻ từ, câu nghe của bài học, câu odd-one-out và lời khen của đề thi thử, giống nội dung cũ.

## Hành vi mong muốn
- `scripts/audio/generate-audio.ts` trích văn bản cần đọc từ toàn bộ câu hỏi (`ALL_QUESTIONS`: 253 câu cũ + câu `g-` + câu odd-one-out), từ trong `LESSONS` (thẻ từ, nút Nghe) và mọi lời khen tiếng Anh đang hiển thị (gồm "Good job! Keep going!", "Nice try! Let's practice more.", "Time's up!" nếu được đọc).
- Chạy `npm run audio:gen` một lần (Edge TTS, giọng Mỹ như cấu hình hiện có) để tạo mp3 còn thiếu vào `public/audio/` và cập nhật `manifest.json`; mp3 cũ được tái dùng, không tạo lại.
- Khi bấm Nghe ở thẻ từ, câu nghe bài học hoặc đề thi thử, app phát mp3 tạo sẵn; chỉ khi thiếu file mới chuyển sang Web Speech như hiện tại.

## Tiêu chí chấp nhận
- [ ] Test: mọi văn bản phát âm được của câu bài học, câu odd-one-out, từ trong LESSONS và lời khen hiển thị đều có trong `public/audio/manifest.json`, và file mp3 tương ứng tồn tại.
- [ ] Các mp3 cũ không đổi (hash giữ nguyên), chỉ thêm file mới.
- [ ] Thẻ từ `/lessons/?unit=1` và câu nghe bài học phát được tiếng khi tắt Web Speech (e2e với speechSynthesis bị gỡ).
- [ ] typecheck, lint, test, test:e2e xanh.

## Có đổi giao diện không
Không (chỉ thêm file âm thanh và sửa script).

## Có đổi nội dung học, dữ liệu lưu trữ hoặc dependency không
Không đổi nội dung học hay lưu trữ; thêm file mp3. Không thêm dependency. Gọi Edge TTS qua mạng một lần khi chạy `audio:gen`: người dùng đã duyệt ngày 28/11/2026, chỉ gửi văn bản tiếng Anh của nội dung học, không gửi dữ liệu trẻ, mã nguồn hay khóa API.

## Ngoài phạm vi
- Các việc đã ghi ở mục "Việc để run sau" trong `.kiro/specs/global-success-lessons/design.md` (trừ mục audio).
- Đổi giọng đọc hay cấu hình TTS.

## Ràng buộc
- Run này nền trên commit `05ebf7b` của nhánh `ai/lessons-and-mock-exam` (run `2026-11-27-lessons-and-mock-exam`), merge thay cho nhánh đó.
- Theo steering hiện có; chỉ `audio:gen` được ra mạng.
