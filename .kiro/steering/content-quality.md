---
inclusion: always
---
# Chuẩn chất lượng nội dung dạy học (lớp 2)

Đây là website dạy tiếng Anh cho trẻ 7–8 tuổi (lớp 2). Nội dung sai sẽ dạy sai cho trẻ, nên mọi câu hỏi, đáp án, giải thích và văn bản hiển thị phải đúng, chuẩn và phù hợp lứa tuổi. Các quy tắc dưới đây áp dụng cho mọi thay đổi chạm tới nội dung học.

## Nguyên tắc tối thượng: KHÔNG tự ý thay đổi nội dung
- KHÔNG tự chế ra từ vựng, câu, đáp án, hay chủ đề mới "cho phong phú". AI không được tự quyết định nội dung dạy học.
- Chỉ thêm/sửa nội dung khi: (a) người dùng yêu cầu rõ ràng, hoặc (b) phát hiện lỗi sai thực sự (chính tả, ngữ pháp, đáp án sai, lệch lứa tuổi).
- Khi phát hiện nội dung đáng ngờ, KHÔNG tự sửa im lặng. Báo cáo cho người dùng: nêu rõ `id` câu hỏi, chỗ sai, lý do, và đề xuất sửa. Chờ xác nhận trước khi đổi nội dung mang tính sư phạm (từ vựng đích, đáp án đúng, hình minh họa, và nghĩa tiếng Việt của nội dung cũ).
- Lỗi rõ ràng và an toàn (sai chính tả hiển nhiên, thiếu dấu câu, ký tự lỗi) có thể sửa trực tiếp, nhưng phải liệt kê lại tất cả chỗ đã sửa trong phần tóm tắt.
- Bám sát nguồn tham khảo trong `.kiro/reference/` (danh sách bài, phonics, từ vựng theo SGK Global Success) và phạm vi chủ đề đã chốt trong `.kiro/steering/product.md`. Không mở rộng ra ngoài phạm vi này nếu không được yêu cầu.

## Chuẩn tiếng Anh
- Ưu tiên tiếng Anh-Mỹ (American English) vì trẻ đang theo chương trình Anh-Mỹ. Giữ nhất quán một biến thể trong toàn bộ nội dung dạy học.
  - Chính tả Mỹ: color (không colour), gray (không grey), center (không centre), -ize (organize, không -ise).
  - Từ vựng Mỹ khi có khác biệt: eraser (không rubber), pants (không trousers), soccer (không football cho môn bóng đá), cookie, candy, elevator, apartment, fall (mùa thu), mom.
  - Phát âm/giọng đọc cũng theo giọng Mỹ (xem spec native-pronunciation nếu liên quan).
  - Lưu ý: định danh trong code (topic key, round id...) nên dùng chính tả Mỹ cho nhất quán (vd topic "colors"). Tên file asset hiện có như colour-*.svg giữ nguyên để tránh phá liên kết, trừ khi người dùng yêu cầu đổi.
- Ngữ pháp, mạo từ (a/an), số ít/số nhiều, viết hoa đầu câu và tên riêng phải đúng.
- Từ vựng phải nằm trong tầm lớp 2: cụ thể, quen thuộc, đơn âm hoặc hai âm tiết đơn giản. Tránh từ trừu tượng, học thuật, hoặc hiếm gặp.
- Câu hỏi và các phương án nhiễu (distractor) phải cùng loại từ / cùng nhóm nghĩa để bài hợp lý (vd đáp án con vật thì nhiễu cũng là con vật).
- Chỉ đúng một đáp án đúng cho mỗi câu chọn; các phương án nhiễu không được vô tình cũng đúng.

## Ngôn ngữ giảng dạy: English-first, hình ảnh trước
Mục tiêu là trẻ tiếp cận tiếng Anh trực tiếp, không dịch qua tiếng Việt. Thứ tự ưu tiên để truyền đạt nghĩa: (1) hình ảnh trực quan, (2) âm thanh/phát âm, (3) giải thích bằng tiếng Anh đơn giản, (4) tiếng Việt chỉ khi thật cần.
- Nội dung bài học mới (bài theo Unit Global Success, id `g-`, `lesson-*`) dùng tiếng Anh cho tên bài, từ vựng, đề bài (`promptEn`) và giải thích (`explanationEn`). Không dịch nghĩa từ sang tiếng Việt; dùng hình SVG (kèm `alt` tiếng Anh) để minh họa nghĩa. Nối cặp ưu tiên nối từ với hình.
- Tiếng Anh dùng trong đề bài và giải thích phải ngắn, câu đơn giản, từ vựng lớp 2 (vd “Look and choose.”, “Listen and choose.”, “Match the word to the picture.”).
- Từ không minh họa được bằng hình: không tự thay bằng bản dịch, báo người dùng quyết định.
- Tiếng Việt vẫn dùng cho giao diện điều hướng chung và thông báo cho phụ huynh (nút, menu, cài đặt, lỗi), không nằm trong thẻ từ, đề bài hay giải thích của bài học mới.
- Nội dung cũ (253 câu `c-`, `f-`, `l-`, `p-`, `m-`, `s-`, `u-`) giữ `promptVi`/`explanationVi`/`rightVi` hiện có; không tự chuyển sang tiếng Anh nếu chưa được yêu cầu. Khi sửa nội dung cũ, tiếng Việt phải đúng chính tả, đủ dấu, dùng dấu ngoặc kép tiếng Việt (“ ”) nhất quán, câu ngắn thân thiện, không dùng từ Hán-Việt khó, và nghĩa phải khớp từ đích (vd "duck" = "con vịt").
- Hình minh họa phải khớp chính xác từ đích, rõ ràng, một đối tượng chính, không gây hiểu nhầm với từ nhiễu.

## Phù hợp lứa tuổi và an toàn
- Nội dung trong sáng, tích cực, không bạo lực, không gây sợ hãi, không định kiến.
- Độ khó `difficulty` 1–3 phải tương xứng với độ quen thuộc của từ.
- Tuân thủ nguyên tắc sản phẩm trong `product.md`: tự sáng tác, không sao chép đề/logo/thương hiệu IOE, không thu thập dữ liệu trẻ em.

## Khi nào phải chạy review
Trước khi coi là hoàn tất bất kỳ thay đổi nào tới `src/data/questions.json`, `src/data/rounds.json`, `src/data/lessons.json`, `src/data/lesson-questions.json`, `src/data/lesson-rounds.json`, hình minh họa trong `public/illustrations/`, hoặc văn bản học hiển thị, hãy chạy quy trình review nội dung (skill `content-review`) và báo cáo kết quả. Không khẳng định "nội dung đã đúng" nếu chưa kiểm được từng tiêu chí.

## Kiểm duyệt nội dung thu thập (27/11/2026)
Nội dung có nguồn từ web chỉ thành "đề xuất" và phải qua đủ các lớp theo thứ tự, trước khi vào `src/data`:
1. Bộ lọc tự động: từ nằm trong tầm lớp 2; chặn từ nhạy cảm (bạo lực, tình dục, rượu bia, thuốc, chính trị, tôn giáo, thương hiệu), áp dụng cả cho từ nhiễu.
2. Skill `content-review`: chuẩn Mỹ, một đáp án đúng, nhiễu cùng nhóm, English-first.
3. Reviewer độc lập (`content-reviewer`, phiên mới).
4. Người dùng duyệt từng đợt ở cổng nội dung. Không mở rộng chủ đề ngoài phạm vi đã chốt; nguồn web chỉ bổ sung hoặc đối chiếu.
Mỗi mục nội dung phải truy ngược được tới nguồn trong `sources.md`.
