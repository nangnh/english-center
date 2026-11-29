# Bài học Global Success giai đoạn 2 (Unit 5–16)
## Mục tiêu
Trẻ học và luyện từ vựng của 12 bài còn lại (Unit 5–16) giống hệt cách đang học Unit 1–4: thẻ từ có tranh và âm thanh, vòng luyện theo bài, luyện nhanh 5 câu. Phụ huynh thấy điểm tốt nhất và huy hiệu của từng bài.

## Hành vi mong muốn
- `/lessons` liệt kê đủ 16 bài, bài luôn mở sẵn; thẻ bài và trang bài dùng giao diện hiện có (thẻ pastel, nút loa, CTA "Học bài tiếp theo").
- Trang bài Unit 5–16: thẻ từ gồm tranh lớn, từ tiếng Anh, nút Nghe; không có nghĩa tiếng Việt (English-first).
- Mỗi bài có vòng `lesson-05`…`lesson-16` (20 câu, 4 chặng, các dạng câu bài học hiện có) và luyện nhanh `quick-lesson-05`…`quick-lesson-16`.
- Vòng bài chấm và lưu như Unit 1–4 (10 điểm/câu, đạt 150/200, điểm tốt nhất, huy hiệu `lesson-N-done`), không ảnh hưởng chuỗi mở khóa 8 vòng thi.
- Từ vựng, âm phonics và tên bài lấy đúng theo `.kiro/reference/lession english grade 2.md` (Unit 5–16), trừ các điểm người dùng quyết khác ở cổng nội dung (mục bên dưới).

## Tiêu chí chấp nhận
- [ ] 16 bài hiện trên `/lessons`; mỗi bài 5–16 mở được, có thẻ từ đủ số từ của bài, mỗi từ có SVG tự vẽ kèm `alt` tiếng Anh.
- [ ] Mỗi bài có vòng 20 câu, 4 chặng, ≥70% câu thuộc bài đó, đúng một đáp án đúng, nhiễu cùng nhóm (có test validation dữ liệu).
- [ ] Không có chữ tiếng Việt trong thẻ từ, đề bài, giải thích của bài mới (có test).
- [ ] Mỗi từ, đề bài và giải thích mới có mp3 tạo sẵn; thiếu thì suy biến sang Web Speech như hiện tại.
- [ ] 253 câu cũ, câu `g-` Unit 1–4, sentence builder và dữ liệu lưu trữ cũ không đổi; `schemaVersion` giữ nguyên.
- [ ] Giao diện dùng được ở 360px và 1440×760, vùng chạm ≥44px, không cuộn ngang.
- [ ] `typecheck`, `lint`, `test`, `test:e2e` xanh; nội dung qua bộ lọc tự động, skill `content-review`, reviewer độc lập `content-reviewer`, rồi người dùng duyệt.

## Có đổi giao diện không
Có, nhẹ: `/lessons` từ 4 lên 16 thẻ, trang bài dùng lại giao diện hiện có. Không thêm màn hình mới.

## Có đổi nội dung học, dữ liệu lưu trữ hoặc dependency không
- Nội dung học: có. 12 bài, khoảng 37 từ, câu `g-` mới, khoảng 34 SVG mới (tái dùng `family-brother`, `family-sister`, `family-grandmother` nếu người dùng đồng ý), mp3 mới. Qua cổng nội dung.
- Lưu trữ: không đổi khóa hay schema (chỉ thêm id vòng mới vào `bestByRound` như Unit 1–4).
- Dependency: không thêm.
- Âm thanh: `npm run audio:gen` (Edge TTS, chỉ gửi văn bản tiếng Anh) ra mạng, nên hỏi người dùng xác nhận trước khi chạy.

## Quyết định nội dung chờ người dùng (cổng nội dung)
Theo `content-quality.md`, agent không tự quyết các điểm sau; hỏi lần lượt, mỗi lần một câu:
1. Unit 5 (`question`, `square`, `quiz`): "question" và "quiz" khó vẽ thành hình rõ nghĩa.
2. Unit 13 tên bài "In the maths class": sách dùng "maths" (Anh-Anh), steering ưu tiên Anh-Mỹ ("math").
3. Unit 11 (`sliding`, `riding`, `driving`): động từ -ing, cần tranh hành động; "riding" dễ trùng tranh "bike" của Unit 2.
4. Unit 9 (`yogurt`, `yams`, `yo-yos`) và Unit 15 (`shirts`, `shoes`, `shorts`): dạng số nhiều; "yams" ít quen với trẻ.
5. Unit 10 (`zoo`, `zebu`, `zebra`): "zebu" hiếm gặp, tranh dễ nhầm với "ox" (Unit 6).
6. Unit 8 `village`: cảnh nhiều vật, khó "một đối tượng chính".
7. Unit 12 tên bài "At the café" (dấu é) và Unit 13 số `eleven`…`fifteen` (minh họa bằng chữ số to như chủ đề numbers).
8. Unit 14 `brother`, `sister`, `grandmother`: tái dùng tranh gia đình có sẵn.
9. Đề thi thử: có lấy thêm câu Unit 5–16 vào ngân hàng đề không (hiện lấy Unit 1–4 + odd-one-out).

## Ngoài phạm vi
- Sentence builder và odd-one-out cho Unit 5–16 (cần danh sách mẫu câu được duyệt riêng).
- Vòng ôn theo nhóm bài, lộ trình học.
- Nhận diện giọng nói, tài khoản, bảng xếp hạng toàn quốc, sao chép nội dung/hình sách hay IOE.

## Ràng buộc
- Theo steering hiện có (trẻ 7–8 tuổi, English-first, tiếng Anh-Mỹ, chỉ chạy local, không thu thập dữ liệu trẻ).
- Bám spec `.kiro/specs/global-success-lessons` (L1–L7). Tranh tự vẽ, không lấy hình sách.
