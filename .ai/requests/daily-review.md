# Sổ ôn tập và nhiệm vụ mỗi ngày
## Mục tiêu
Trẻ được ôn lại đúng những từ và câu mình hay làm sai, mỗi ngày một lượt ngắn khoảng 5 câu, và thấy chuỗi ngày học để giữ thói quen. Phụ huynh thấy trẻ đang yếu từ nào.

## Bối cảnh
- Người dùng chọn hướng 3 ngày 03/12/2026 sau khi review tổng web.
- Hiện app lưu điểm tốt nhất từng vòng, lịch sử lượt, kỷ lục Góc chơi; chưa lưu câu/từ nào trẻ làm sai để ôn lại.

## Hành vi mong muốn
- **Ghi sổ**: khi trẻ trả lời sai một câu ở bài học, vòng luyện hoặc đề thi thử, câu đó (và từ đích nếu có) vào sổ ôn tập trên thiết bị.
- **Ra khỏi sổ**: câu trong sổ được trả lời đúng ở lượt ôn 2 lần, ở 2 ngày khác nhau (đề xuất, analyst có thể đề xuất quy tắc khác cho người dùng chọn).
- **Nhiệm vụ hôm nay** (trang chủ): một thẻ "Ôn tập hôm nay" với lượt ôn khoảng 5 câu lấy từ sổ (ưu tiên câu sai lâu chưa ôn). Sổ trống thì gợi ý bài học tiếp theo thay vì lượt ôn.
- **Chuỗi ngày**: ngày nào trẻ làm xong lượt ôn hoặc một bài học thì đánh dấu; hiện số ngày liên tiếp và lịch 7 ngày gần nhất. Bỏ một ngày không phạt, chỉ đếm lại.
- Lượt ôn dùng lại câu và renderer sẵn có, không tạo câu mới; không tính giờ.
- Trang Tiến bộ: phụ huynh xem danh sách từ đang trong sổ và số lần sai; nút xóa dữ liệu xóa cả sổ.

## Tiêu chí chấp nhận
- [ ] Trả lời sai → câu vào sổ; ôn đúng đủ điều kiện → câu ra khỏi sổ (unit test với ngày giả).
- [ ] Thẻ "Ôn tập hôm nay" ở trang chủ, mở lượt ôn ≤ 5 câu; sổ trống thì hiện gợi ý khác.
- [ ] Chuỗi ngày tính đúng qua nửa đêm theo giờ thiết bị, bỏ ngày thì về 1, không âm.
- [ ] Kết quả lượt ôn không làm giảm điểm vòng/huy hiệu đã có; tiến bộ cũ vẫn đọc được (migration hoặc khóa mới, có test fixture cũ).
- [ ] Trang Tiến bộ hiện danh sách từ trong sổ; xóa dữ liệu xóa cả sổ và chuỗi ngày.
- [ ] UI đọc được ở 360px và 1440×760, chạm ≥ 44px, bàn phím dùng được; trang chủ giữ bố cục đã duyệt ở v0.6.0 (không phá `home-layout.spec.ts` khi chưa được duyệt).
- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e` xanh.

## Có đổi giao diện không
Có: trang chủ (thẻ Ôn tập hôm nay, chuỗi ngày), màn làm bài (chế độ ôn), trang Tiến bộ. Cần ui-designer ít nhất 2 phương án.

## Có đổi nội dung học, dữ liệu lưu trữ hoặc dependency không
- Nội dung học: Không (chỉ dùng câu đã có). Lời nhắc/nhãn mới qua duyệt chữ.
- Lưu trữ: Có. Dữ liệu sổ ôn tập và chuỗi ngày (khóa mới hoặc trường mới có migration); qua cổng duyệt schema/localStorage.
- Dependency: Không.

## Ngoài phạm vi
- Ghi sổ từ Góc chơi (để sau).
- Thông báo đẩy, nhắc giờ học, tài khoản, đồng bộ giữa thiết bị.
- Phần thưởng/huy hiệu mới ngoài chuỗi ngày.

## Ràng buộc
- Theo steering: trẻ 7–8 tuổi, chỉ lưu trên thiết bị, không thu thập dữ liệu trẻ, không tracker.
- Không tạo áp lực: không đếm ngược, không thông điệp "mất chuỗi" tiêu cực.
