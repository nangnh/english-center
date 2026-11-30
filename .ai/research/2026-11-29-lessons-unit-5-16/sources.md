# Nguồn tham khảo: run `lessons-unit-5-16`

- Ngày lấy: 29/11/2026 (Asia/Saigon).
- Căn cứ: ngoại lệ 29/11/2026 trong `.kiro/steering/tech.md` (mở rộng ngoại lệ 28/11/2026 sang Unit 5–16). Một sub-agent nghiên cứu duy nhất, chỉ GET trang công khai, không đăng nhập, không gửi dữ liệu repo hay người dùng.
- Sách: *Tiếng Anh 2 Global Success* (NXB Giáo dục Việt Nam), bản đọc tập huấn công khai: https://taphuan.nxbgd.vn/tap-huan/doc-sach/tieng-anh-2-global-success.4914084740
- Giấy phép: tài liệu có bản quyền của NXB Giáo dục Việt Nam. Không có giấy phép mở. Chỉ ghi cấu trúc mẫu câu, từ vựng và mô tả ngắn cách vẽ tranh để đối chiếu. Không lưu ảnh trang, không chép nguyên văn hội thoại, chant hay bài hát.
- robots.txt (`https://taphuan.nxbgd.vn/robots.txt`): `User-agent: *` / `Disallow:` (trống), tức không cấm đường dẫn nào.
- Cách làm: giống run 28/11 (Unit 1–4). Lấy HTML trang đọc sách một lần, trích URL ảnh từng trang, tải từng ảnh vào `/tmp`, đọc dưới dạng ảnh rồi xóa ngay. Nghỉ 2,5 s giữa các request.
- Độ lệch trang: ảnh `page-(N+1)` = trang sách N (đã xác nhận bằng số trang in ở Unit 11, 15, 16 và trang 13).
- Tổng số request: **39** ở lượt đầu (ngân sách khoảng 40), cộng **15** ở lượt đọc lại U5–U9 (R40–R54, ngân sách 18 do conductor duyệt). Tổng **54**.

## Danh sách request

| ID | URL | Kết quả | Trang sách / nội dung |
|---|---|---|---|
| R01 | https://taphuan.nxbgd.vn/robots.txt | 200 | robots.txt |
| R02 | https://taphuan.nxbgd.vn/tap-huan/doc-sach/tieng-anh-2-global-success.4914084740 | 200 | HTML trang đọc sách (lấy danh sách URL ảnh) |
| R03 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-24-1779701823698.png | 200 | tr. 23, U5 |
| R04 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-25-1779701824088.png | 200 | tr. 24, U5 |
| R05 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-26-1779701824465.png | 200 | tr. 25, U5 |
| R06 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-27-1779701825044.png | 200 | tr. 26, U6 |
| R07 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-28-1779701825449.png | 200 | tr. 27, U6 |
| R08 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-29-1779701825873.png | 200 | tr. 28, U6 |
| R09 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-32-1779701827086.png | 200 | tr. 31, U7 |
| R10 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-33-1779701827459.png | 200 | tr. 32, U7 |
| R11 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-34-1779701827861.png | 200 | tr. 33, U7 |
| R12 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-35-1779701828349.png | 200 | tr. 34, U8 |
| R13 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-36-1779701828718.png | 200 | tr. 35, U8 |
| R14 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-37-1779701829107.png | 200 | tr. 36, U8 |
| R15 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-41-1779701830801.png | 200 | tr. 40, U9 |
| R16 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-42-1779701831178.png | 200 | tr. 41, U9 |
| R17 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-43-1779701831547.png | 200 | tr. 42, U9 |
| R18 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-44-1779701832010.png | 200 | tr. 43, U10 |
| R19 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-45-1779701832409.png | 200 | tr. 44, U10 |
| R20 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-46-1779701832803.png | 200 | tr. 45, U10 |
| R21 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-49-1779701833995.png | 200 | tr. 48, U11 |
| R22 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-50-1779701834432.png | 200 | tr. 49, U11 |
| R23 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-51-1779701834853.png | 200 | tr. 50, U11 |
| R24 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-52-1779701835276.png | 200 | tr. 51, U12 |
| R25 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-53-1779701835639.png | 200 | tr. 52, U12 |
| R26 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-54-1779701836138.png | 200 | tr. 53, U12 |
| R27 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-58-1779701837768.png | 200 | tr. 57, U13 |
| R28 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-59-1779701838124.png | 200 | tr. 58, U13 |
| R29 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-60-1779701838508.png | 200 | tr. 59, U13 |
| R30 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-61-1779701839004.png | 200 | tr. 60, U14 |
| R31 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-62-1779701839365.png | 200 | tr. 61, U14 |
| R32 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-63-1779701839804.png | 200 | tr. 62, U14 |
| R33 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-66-1779701840970.png | 200 | tr. 65, U15 |
| R34 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-67-1779701841368.png | 200 | tr. 66, U15 |
| R35 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-68-1779701841733.png | 200 | tr. 67, U15 |
| R36 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-69-1779701842136.png | 200 | tr. 68, U16 |
| R37 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-70-1779701842512.png | 200 | tr. 69, U16 |
| R38 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-71-1779701842917.png | 200 | tr. 70, U16 |
| R39 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-14-1779701818916.png | 200 | tr. 13, Fun time 1 (tham khảo định dạng) |

Ghi chú: mã HTTP của các ảnh U5–U15 không còn trong nhật ký (mất do giới hạn ngữ cảnh). Các ảnh này đều đã tải được và đã đọc, nên ghi 200. Ảnh U16 và trang 13 có mã 200 đã kiểm trong phiên này. Mọi file ảnh đã xóa khỏi `/tmp`.

## Lượt đọc lại Unit 5–9 (29/11/2026)

Lý do: ghi chú U5–U9 của lượt đầu bị mất. Dùng lại URL ảnh đã có (không tải lại HTML). Nghỉ 2,5 s giữa các request. Ghi chú từng unit được lưu ngay sau khi đọc. Số trang in trên ảnh xác nhận lại ảnh `page-N` = trang sách N−1. Mọi ảnh tải vào `/tmp` đã xóa.

| ID | URL | Kết quả | Trang sách / nội dung |
|---|---|---|---|
| R40 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-24-1779701823698.png | 200 | tr. 23, U5 (đọc lại) |
| R41 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-25-1779701824088.png | 200 | tr. 24, U5 (đọc lại) |
| R42 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-26-1779701824465.png | 200 | tr. 25, U5 (đọc lại) |
| R43 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-27-1779701825044.png | 200 | tr. 26, U6 (đọc lại) |
| R44 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-28-1779701825449.png | 200 | tr. 27, U6 (đọc lại) |
| R45 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-29-1779701825873.png | 200 | tr. 28, U6 (đọc lại) |
| R46 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-32-1779701827086.png | 200 | tr. 31, U7 (đọc lại) |
| R47 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-33-1779701827459.png | 200 | tr. 32, U7 (đọc lại) |
| R48 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-34-1779701827861.png | 200 | tr. 33, U7 (đọc lại) |
| R49 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-35-1779701828349.png | 200 | tr. 34, U8 (đọc lại) |
| R50 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-36-1779701828718.png | 200 | tr. 35, U8 (đọc lại) |
| R51 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-37-1779701829107.png | 200 | tr. 36, U8 (đọc lại) |
| R52 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-41-1779701830801.png | 200 | tr. 40, U9 (đọc lại) |
| R53 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-42-1779701831178.png | 200 | tr. 41, U9 (đọc lại) |
| R54 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-43-1779701831547.png | 200 | tr. 42, U9 (đọc lại) |
