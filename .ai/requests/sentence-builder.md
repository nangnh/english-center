# Sắp xếp từ thành câu (sentence builder) cho bài học Unit 1–4
## Mục tiêu
Trẻ xếp các thẻ từ bị xáo trộn thành câu tiếng Anh đúng theo mẫu câu của Unit 1–4, rồi bấm loa để nghe cả câu hoàn chỉnh.

## Hành vi mong muốn
- Thêm dạng câu mới "Sắp xếp từ thành câu" (REQ-6 của run `2026-11-27-lessons-and-mock-exam`). Trẻ bấm thẻ từ để đưa vào khung đáp án theo thứ tự, bấm thẻ trong khung để trả về. Chỉ cần bấm, không bắt buộc kéo thả.
- Quy ước thẻ (người dùng đã duyệt 28/11/2026):
  - Dấu câu cuối (`.` `?` `!`) cố định ở cuối khung, không phải thẻ.
  - Thẻ đầu câu giữ chữ hoa.
  - Dạng rút gọn He's / She's / Let's / There's / It's là một thẻ.
  - Không có thẻ nhiễu.
- Chấm đúng khi thứ tự thẻ khớp đúng câu đích. Sai thì cho làm lại như các dạng câu bài học hiện có, không phạt nặng.
- Nghe câu: sau khi trẻ nộp (đúng hoặc sai), hiện câu đúng hoàn chỉnh kèm nút loa. Bấm loa thì đọc cả câu (giọng Mỹ, chậm). App phát mp3 tạo sẵn nếu có, thiếu thì dùng Web Speech như các câu khác. Lỗi hoặc thiếu giọng thì báo nhẹ, không phạt. Không tự phát trước khi trẻ làm vì sẽ lộ đáp án.
- Đề bài và giải thích bằng tiếng Anh ngắn (English-first), ví dụ "Put the words in order." Không dịch câu sang tiếng Việt.
- Câu sentence builder nằm trong vòng luyện của bài học Unit tương ứng.

## Nội dung (đã duyệt ở cổng nội dung của người dùng, 28/11/2026)
19 câu, mỗi câu lấy theo mẫu câu trong sách Tiếng Anh 2 Global Success. Nguồn và trang sách: `.ai/research/2026-11-28-sentence-builder/sources.md` và `sentence-patterns-proposal.md`. Câu do dự án tự viết, không chép hội thoại.
- Unit 1: I like pizza. / I like pasta. / The popcorn is yummy. / The pizza is yummy.
- Unit 2: He's flying a kite. / She's riding a bike. / She's playing with a kitten. / Is she flying a kite? / Is he riding a bike?
- Unit 3: I can see the sea. / I can see the sand. / Let's look at the sail! / Let's look at the sea! / It's a sunny day.
- Unit 4: There's a rainbow. / There's a river. / What can you see? / I can see a rainbow. / I can see a road.
Đã loại 3 câu phỏng theo: sb-u1-05, sb-u2-06, sb-u4-06. Không thêm, bớt hay sửa câu nào khác khi chưa hỏi người dùng.

## Tiêu chí chấp nhận
- [ ] Mỗi câu trong 19 câu có một câu hỏi sentence builder, gắn đúng Unit và truy được tới id `sb-u*-*` cùng nguồn trong `sources.md`.
- [ ] Test: với quy ước thẻ, mỗi câu chỉ có một thứ tự đúng. Thẻ khi hiển thị không trùng thứ tự đáp án.
- [ ] Test UI: xếp đúng thì được chấm đúng, xếp sai thì bị chấm sai. Bấm thẻ trong khung thì thẻ trả về.
- [ ] Sau khi nộp, nút loa đọc đúng câu hoàn chỉnh. E2e chạy được cả khi gỡ speechSynthesis (phát mp3), hoặc báo nhẹ nếu thiếu mp3.
- [ ] Nội dung qua bộ lọc tự động, skill `content-review` và reviewer độc lập `content-reviewer`.
- [ ] Giao diện dùng được ở màn 360px và desktop, nút đủ lớn cho trẻ, không cuộn ngang.
- [ ] typecheck, lint, test, test:e2e xanh. Câu hỏi cũ và tiến bộ đã lưu không đổi.

## Có đổi giao diện không
Có: thêm renderer mới cho dạng sentence builder trong trang làm bài của bài học (`QuestionRenderer`), kèm nút loa nghe câu sau khi nộp.

## Có đổi nội dung học, dữ liệu lưu trữ hoặc dependency không
- Nội dung học: thêm 19 câu nói trên, gồm loại câu mới trong schema/type câu hỏi (thêm vào, không migration).
- Lưu trữ: không đổi khóa localStorage.
- Dependency: không thêm.
- Âm thanh: tạo mp3 cho 19 câu bằng `npm run audio:gen` (Edge TTS, chỉ gửi văn bản tiếng Anh). Bước này ra mạng nên phải hỏi người dùng xác nhận trước khi chạy. Nếu không được duyệt thì dùng Web Speech.

## Ngoài phạm vi
- Đưa sentence builder vào đề thi thử.
- Câu trả lời ngắn (Yes, she is. / No, he isn't.), thẻ nhiễu, kéo thả bắt buộc.
- Unit 5–16 và các việc khác trong "Việc để run sau" của `.kiro/specs/global-success-lessons/design.md`.

## Ràng buộc
- Theo steering hiện có: trẻ 7–8 tuổi, tiếng Anh-Mỹ, chỉ chạy local, không thu thập dữ liệu trẻ.
- Chỉ `audio:gen` được ra mạng, và chỉ khi người dùng xác nhận.
