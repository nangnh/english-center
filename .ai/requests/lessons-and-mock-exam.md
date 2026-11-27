# Bài học Global Success và đề thi thử
## Mục tiêu
Trẻ học từ vựng theo bài (Unit 1–4) bằng hình và âm thanh, luyện theo bài, rồi làm đề thi thử có tính điểm và giới hạn thời gian để quen dạng bài thi. Phụ huynh xem điểm tốt nhất theo bài và theo đề thi thử trên cùng thiết bị.

## Hành vi mong muốn
- Trang chủ có lối vào "Bài học". Trang `/lessons` liệt kê 4 bài (unit, tên tiếng Anh, âm phonics, số từ); bài luôn mở sẵn.
- Trang bài hiển thị thẻ từ: tranh lớn, từ tiếng Anh, nút Nghe; không có nghĩa tiếng Việt.
- Trang bài có nút "Luyện bài này" (vòng bài 20 câu, 4 chặng, đủ 7 dạng hiện có) và "Luyện nhanh 5 câu".
- Vòng bài chấm như vòng hiện có (10 điểm/câu, đạt 150/200), lưu điểm tốt nhất và lịch sử, và KHÔNG ảnh hưởng chuỗi mở khóa 8 vòng thi.
- Hoàn thành bài (đạt từ 150) nhận huy hiệu; trang tiến bộ hiện điểm tốt nhất theo bài.
- Dạng câu mới "Tìm từ khác loại" (odd one out): chọn từ không cùng nhóm, dùng từ đã có trong bài hoặc chủ đề cũ.
- Dạng câu mới "Sắp xếp từ thành câu" (sentence builder): chỉ làm khi người dùng duyệt danh sách mẫu câu ở cổng nội dung; chưa duyệt thì dừng hỏi, không tự soạn câu.
- Đề thi thử (mock exam): đề tổng hợp nhiều dạng câu, có đồng hồ đếm ngược, tính điểm, hiện kết quả và so với điểm tốt nhất trước đó. Bảng xếp hạng chỉ là các lần thi tốt nhất trên thiết bị này, không giả vờ có xếp hạng toàn quốc.
- Hết giờ thì nộp bài tự động và chấm các câu đã làm; trẻ không bị phạt nặng, có lời động viên tiếng Anh.

## Tiêu chí chấp nhận
- [ ] `/lessons` và trang bài mở được ở 360px, vùng chạm ≥44px, dùng được bàn phím.
- [ ] Thẻ từ chỉ có hình, từ tiếng Anh và nút Nghe; kiểm tra bằng test rằng không có chữ tiếng Việt trong thẻ từ, đề bài, giải thích bài học.
- [ ] Mỗi bài có vòng 20 câu, 4 chặng, đủ 7 dạng, ít nhất 70% câu thuộc bài đó.
- [ ] Làm vòng bài không đổi trạng thái khóa/mở của 8 vòng hiện có (có test).
- [ ] Dạng "tìm từ khác loại": đúng một đáp án đúng, nhiễu cùng loại, có test validation dữ liệu.
- [ ] Đề thi thử có đồng hồ đếm ngược, tự nộp khi hết giờ, lưu điểm tốt nhất vào localStorage (có test).
- [ ] Dữ liệu lưu trữ cũ vẫn đọc được, `schemaVersion` giữ nguyên, chỉ thêm khóa mới.
- [ ] 253 câu cũ không đổi; `typecheck`, `lint`, `test`, `test:e2e` đều xanh; skill content-review chạy và báo từng tiêu chí.

## Có đổi giao diện không
Có: trang chủ, `/lessons`, trang bài, renderer cho dạng câu mới, màn hình đề thi thử, trang tiến bộ.

## Có đổi nội dung học, dữ liệu lưu trữ hoặc dependency không
Có nội dung học: bài Unit 1–4 (nguồn `.kiro/reference/lession english grade 2.md`), câu hỏi `g-`, hình SVG, mp3. Có thêm khóa lưu trữ mới (cộng thêm, không migration). Không thêm dependency. Từ không vẽ được thành hình rõ nghĩa, và mọi mẫu câu cho sentence builder, phải báo người dùng quyết định.

## Ngoài phạm vi
- Unit 5–16 (giai đoạn 2).
- Lộ trình 10 tuần, mẫu câu hay hội thoại chưa được duyệt.
- Thu phí, tài khoản, bảng xếp hạng toàn quốc, sao chép giao diện hay đề IOE.
- Nhận diện giọng nói.

## Ràng buộc
- Theo steering hiện có (trẻ 7–8 tuổi, English-first, chỉ chạy local, không thu thập dữ liệu trẻ).
- Bám spec `.kiro/specs/global-success-lessons` cho phần bài học.
- Không tự thêm từ vựng, đáp án hay chủ đề ngoài nguồn đã chốt.
- Thông số đề thi thử (số câu, thời gian) là quyết định thiết kế riêng, không phải quy chế IOE.
