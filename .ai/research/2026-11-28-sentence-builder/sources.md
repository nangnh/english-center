# Nguồn đã truy cập – nghiên cứu mẫu câu sentence builder (Unit 1–4)

- Ngày truy cập: 28/11/2026 (Asia/Saigon)
- Phạm vi: ngoại lệ `tech.md` ngày 28/11/2026 (chỉ GET trang công khai, không đăng nhập, theo robots.txt, chậm: nghỉ 2–3 giây giữa các request).
- Chỉ truy cập domain `taphuan.nxbgd.vn`. Không gửi dữ liệu nào từ repo hay người dùng.
- Không lưu ảnh trang vào repo. Ảnh trang chỉ tải vào `/tmp` để xem rồi xóa ngay (đã xóa toàn bộ `/tmp/sbimg`).

## Giấy phép / điều khoản
- Sách "Tiếng Anh 2 Global Success" (bộ Kết nối tri thức với cuộc sống, NXB Giáo dục Việt Nam). Ảnh trang có watermark "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG".
- Trang đọc sách không hiển thị điều khoản hay giấy phép mở. Coi là **có bản quyền**: chỉ ghi cấu trúc mẫu câu ngắn và từ vựng để tham khảo. Không chép hội thoại, bài hát hay hình. Câu đề xuất là câu tự viết theo mẫu.

## Danh sách URL

| ID | URL | Kết quả | Ghi chú |
|---|---|---|---|
| S0 | https://taphuan.nxbgd.vn/robots.txt | 200, `User-agent: *` / `Disallow:` (trống) | Không cấm đường dẫn nào, được phép đọc. |
| S1 | https://taphuan.nxbgd.vn/tap-huan/doc-sach/tieng-anh-2-global-success.4914084740 | 200, HTML ~69 KB | Trình đọc flipbook. Không có text layer, JSON hay PDF text. Trang sách là ảnh PNG (danh sách `download_book_pages_urls`, 78 ảnh). Ảnh số N = trang sách N−1 (ví dụ ảnh 8 = trang 7). |
| S2 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-8-1779701816007.png | 200 | Trang sách 7: Unit 1, Lesson 2 (chant). Dùng để xác định độ lệch số trang. |
| S3 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-7-1779701815496.png | 200 | Trang sách 6: Unit 1, Lesson 1 (từ vựng pasta, popcorn, pizza; không có mẫu câu). |
| S4 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-9-1779701816520.png | 200 | Trang sách 8: Unit 1, Lesson 3 (Let's talk, Let's sing). |
| S5 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-11-1779701817611.png | 200 | Trang sách 10: Unit 2, Lesson 2 (chant). |
| S6 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-12-1779701818083.png | 200 | Trang sách 11: Unit 2, Lesson 3 (Let's talk, Let's sing). |
| S7 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-16-1779701819913.png | 200 | Trang sách 15: Unit 3, Lesson 2 (chant). |
| S8 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-17-1779701820354.png | 200 | Trang sách 16: Unit 3, Lesson 3 (Let's talk, Let's sing). |
| S9 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-19-1779701821441.png | 200 | Trang sách 18: Unit 4, Lesson 2 (chant). |
| S10 | https://taphuan.nxbgd.vn/storage/upload/taphuan/2026/0525/4914084740-page-20-1779701821914.png | 200 | Trang sách 19: Unit 4, Lesson 3 (Let's talk, Let's sing). |

Không có request nào thất bại hoặc bị chặn. Tổng: 11 request.

## Chưa đọc
- Lesson 1 của Unit 2–4 (trang sách 9, 14, 17). Theo mẫu Unit 1, các trang này chỉ có tranh và 3 từ vựng.
- Các trang Review / Fun time (khoảng trang sách 12–13 và 20–22), trong đó có trang người dùng gửi (#page=13). Bỏ qua để ít request. Có thể đọc thêm nếu cần.
