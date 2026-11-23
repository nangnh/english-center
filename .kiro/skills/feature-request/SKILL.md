---
name: feature-request
description: "Viết file request.md chuẩn cho team agent từ ý tưởng của người dùng: mục tiêu, người dùng, hành vi mong muốn, tiêu chí chấp nhận, ngoài phạm vi. Dùng khi người dùng mô tả tính năng bằng lời và cần chuyển thành request để chạy team."
---
# Viết request cho team agent

Mô tả *cái gì* tính năng phải làm, không liệt kê task kỹ thuật. File đặt ở `.ai/requests/<feature-id>.md` (tạo thư mục nếu chưa có; không commit nếu người dùng chưa yêu cầu).

## Mẫu
```
# <Tên tính năng>
## Mục tiêu
Một hai câu: trẻ hoặc phụ huynh làm được gì mới.
## Hành vi mong muốn
- Khi ... thì ...
## Tiêu chí chấp nhận
- [ ] Có thể kiểm chứng bằng thao tác hoặc test cụ thể
## Có đổi giao diện không
Có / Không (nếu có, nêu màn hình liên quan)
## Có đổi nội dung học, dữ liệu lưu trữ hoặc dependency không
Có / Không (nếu có, nói rõ; sẽ qua cổng duyệt riêng)
## Ngoài phạm vi
- ...
## Ràng buộc
- Theo steering hiện có (trẻ 7–8 tuổi, chỉ chạy local, không thu thập dữ liệu trẻ).
```

## Quy tắc
- Hỏi người dùng khi mục tiêu hoặc tiêu chí chấp nhận mơ hồ; mỗi lần một câu hỏi kèm đề xuất.
- Không tự thêm từ vựng, đáp án hay chủ đề học (xem `content-quality.md`).
- `feature-id`: chữ thường, số, gạch ngang, tối đa 49 ký tự.
- Xong thì chuyển sang skill `team-conductor` để tạo run.
