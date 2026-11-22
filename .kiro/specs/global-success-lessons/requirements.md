# Yêu cầu — Tích hợp bài học Global Success (thí điểm Unit 1–4)
Đọc cùng steering (product, content-quality) và spec ioe-grade2. Nguồn: `.kiro/reference/lession english grade 2.md`. Tham khảo sách: https://taphuan.nxbgd.vn/tap-huan/doc-sach/tieng-anh-2-global-success.4914084740#page=0 (chỉ để đối chiếu, không sao chép nội dung/hình sách).

## Phạm vi và giả định
- Giai đoạn 1 (thí điểm): Unit 1–4. Giai đoạn 2: Unit 5–16 sau khi người dùng duyệt thí điểm.
- Bài học (lesson) mở sẵn hết. Chỉ “bài thi” khóa tuần tự: giữ nguyên chuỗi mở khóa 8 vòng hiện có (round-1…round-8). Vòng ôn theo nhóm bài (Unit 1–4…) hoãn sang giai đoạn 2 và sẽ hỏi lại cách khóa.
- Nguyên tắc English-first: nội dung bài học dùng tiếng Anh; tên bài giữ tiếng Anh; từ vựng được minh họa bằng HÌNH ẢNH (và âm thanh), không dịch nghĩa tiếng Việt. Tiếng Việt chỉ còn ở phần điều hướng chung của app (nút, menu, thông báo cho phụ huynh), không nằm trong thẻ từ, đề bài hay giải thích của bài học.
- Nội dung đã chốt từ nguồn: tên bài, âm phonics, từ vựng. Mẫu câu/hội thoại: CHƯA có, ngoài phạm vi cho tới khi người dùng báo.
- Chuẩn Mỹ theo content-quality. Không tuyên bố đã được thẩm định hay khớp chính thức sách.

## L1 — Dữ liệu bài học
Hệ thống SHALL có 4 bài (Unit 1–4) gồm: id, unit, titleEn, phonics, danh sách từ (en, asset, alt). Không có trường dịch nghĩa tiếng Việt.
Mỗi từ SHALL có hình SVG; `alt` mô tả bằng tiếng Anh đơn giản.
WHEN tải dữ liệu, hệ thống SHALL kiểm tra: unit duy nhất, mỗi từ có asset tồn tại, `lessonId` hợp lệ.
IF một từ không vẽ được thành hình rõ nghĩa, quy trình SHALL dừng và báo người dùng, không thay bằng bản dịch Việt.

## L2 — Câu hỏi theo bài
Hệ thống SHALL sinh câu hỏi cho từng bài bằng 7 dạng hiện có, id tiền tố `g-`, không đổi 253 câu cũ.
Đề bài (`promptEn`) và giải thích (`explanationEn`) SHALL là tiếng Anh ngắn, câu đơn giản, từ lớp 2 (vd. “Look and choose.”, “Listen and choose.”, “Match the word to the picture.”, “Fill in the missing letter.”, “Put the letters in order.”). Không dùng tiếng Việt.
Dạng nối cặp của bài SHALL nối từ tiếng Anh với HÌNH (không với nghĩa Việt).
Dạng chọn đáp án của bài SHALL dùng hình làm đề (“What is this?”) thay cho “nghĩa Việt”.
Mỗi bài SHALL có đủ 7 dạng.
Hệ thống SHALL có câu phonics (nhận biết từ bắt đầu bằng âm/chữ của bài) dùng các dạng sẵn có; âm thanh phonics SHALL đọc qua từ ví dụ, không đọc âm đơn lẻ.
WHERE nhiễu cần chọn, hệ thống SHALL ưu tiên từ cùng nhóm nghĩa; chỉ một đáp án đúng.

## L3 — Vòng luyện theo bài
Hệ thống SHALL có vòng `lesson-01`…`lesson-04`, mỗi vòng 20 câu, 4 chặng, đủ 7 dạng, ≥70% câu thuộc bài đó, phần còn lại ôn từ bài trước (bài 1 dùng từ bài 1 và chủ đề cũ phù hợp).
WHEN trẻ làm vòng bài, hệ thống SHALL chấm như R3 (10 điểm/câu, pass 150/200) nhưng KHÔNG ảnh hưởng chuỗi mở khóa 8 vòng thi.
Vòng bài SHALL luôn mở; vẫn lưu điểm tốt nhất và lịch sử.

## L4 — Học từ và giao diện
Hệ thống SHALL có trang `/lessons` liệt kê bài (unit, tên tiếng Anh, âm phonics, số từ) và trang bài `/lessons/?unit=N` hiển thị thẻ từ: tranh lớn, từ tiếng Anh, nút Nghe (không có nghĩa Việt).
Trang bài SHALL có nút “Luyện bài này” (vòng bài) và “Luyện nhanh 5 câu” (5 câu của bài).
Trang chủ SHALL có lối vào “Bài học”.
Giao diện SHALL đáp ứng R1 (360px+, vùng chạm ≥44px, bàn phím, AA).

## L5 — Âm thanh và tranh
Từ vựng và câu mới SHALL có mp3 tạo sẵn qua pipeline hiện có; thiếu mp3 SHALL suy biến sang Web Speech như hiện tại.
Mỗi từ của bài SHALL có SVG tự vẽ kèm `alt` tiếng Anh; vì hình thay cho nghĩa, từ không minh họa được phải được người dùng quyết định riêng.

## L6 — Lưu trữ và tiến bộ
Thay đổi lưu trữ SHALL chỉ cộng thêm (id vòng bài mới), giữ `schemaVersion` 1, dữ liệu cũ vẫn đọc được.
Trang tiến bộ SHALL hiển thị điểm tốt nhất theo bài; có huy hiệu hoàn thành bài (đạt ≥150).

## L7 — Chất lượng nội dung
WHEN thay đổi `lessons`/`lesson-questions`/`lesson-rounds`, hệ thống SHALL chạy skill content-review và báo từng tiêu chí.
Phản hồi đúng/sai cho bài học dùng câu động viên tiếng Anh sẵn có (encouragements). Nội dung nghi vấn (vd. “zebu”, “jelly”, “yams”, “maths”) SHALL được báo cho người dùng, không tự sửa.
