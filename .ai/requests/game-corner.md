# Góc chơi: trò chơi luyện từ và luyện câu
## Mục tiêu
Trẻ có một khu "Góc chơi" với các trò chơi ngắn (1–3 phút) để luyện lại từ vựng và mẫu câu của các bài đã học, theo cách chơi thay vì làm bài. Trò chơi chỉ dùng từ, câu, tranh và mp3 đã có.

## Bối cảnh
- Người dùng chọn ngày 02/12/2026: hướng 3 (góc chơi), thêm yêu cầu có cả trò luyện từ và trò luyện câu.
- Dữ liệu sẵn có: 16 bài (Unit 1–16), 49 từ, mỗi từ có tranh và mp3. 17 câu `sentence-builder` (chỉ Unit 1–4). Unit 5–16 có câu tiếng Anh trong `promptEn`/`explanationEn` của câu bài học; analyst cần đếm số câu dùng được và đã có mp3 cho mỗi bài.
- Đã có trong bài học: chọn tranh, nối cặp, sắp xếp câu, nghe rồi ghép chữ. Góc chơi khác ở cách chơi (lượt nhanh, tính giờ hoặc tính lượt, hiệu ứng vui), không thay các bài đó.

## Hành vi mong muốn
- Có lối vào "Góc chơi" từ trang chủ (điện thoại và desktop) và trang riêng liệt kê các trò.
- Trẻ chọn trò, rồi chọn bài hoặc "Trộn các bài đã học". Chỉ dùng từ/câu của bài đã mở hoặc đã học; trẻ chưa học bài nào thì vẫn có bài đầu để chơi.
- **Yêu cầu chung của người dùng (02/12/2026): tương tác cao, thu hút, có tính giờ để kích thích.** Áp dụng cho mọi trò:
  - *Tính giờ*: mỗi trò có đồng hồ đếm ngược nhìn thấy rõ (thanh hoặc vòng thời gian), đổi màu và rung nhẹ khi còn ít giờ. Mỗi lượt 60 giây (người dùng duyệt 02/12/2026).
  - *Thưởng tốc độ*: trả lời đúng liên tiếp tạo combo (x2, x3) và cộng thêm giây hoặc điểm; trả lời nhanh được thêm sao.
  - *Phản hồi tức thì*: mỗi thao tác có hiệu ứng (nảy, lật, nổ sao, rung khi sai) và âm thanh phản hồi tổng hợp (`src/lib/sound.ts`, không tải file ngoài), tôn trọng nút tắt âm và `prefers-reduced-motion`.
  - *Muốn chơi lại*: màn kết thúc hiện điểm, số sao (1–3), kỷ lục mới và nút "Chơi lại" nổi bật; đếm ngược 3-2-1 trước khi bắt đầu.
  - *Không làm trẻ nản*: hết giờ là hết lượt, không bị "thua" hay mất tiến bộ học; sai thì mất combo hoặc vài giây, không trừ điểm dưới 0. Có thể tạm dừng (Pause) giữa lượt.
- **Trò luyện từ (người dùng duyệt 02/12/2026):**
  1. *Lật thẻ tìm cặp*: lật hai thẻ, ghép từ với tranh của nó, đua với đồng hồ. Lật đúng thì thẻ ở lại và đọc từ.
  2. *Nghe và bắt hình*: nghe một từ, chạm đúng tranh trong 3–4 tranh; càng nhanh càng nhiều điểm, đúng liên tiếp lên combo.
- **Trò luyện câu (người dùng duyệt 02/12/2026):**
  3. *Xếp câu nhanh*: xếp các thẻ từ thành câu đúng, nhiều câu liên tiếp trong thời gian giới hạn, đếm số câu đúng.
  4. *Câu thiếu từ*: một câu đã có bị che một từ, kèm tranh; trẻ chọn từ đúng điền vào chỗ trống trước khi hết giờ câu, rồi nghe cả câu.
- Âm thanh giọng đọc chỉ phát khi trẻ bấm hoặc theo quy tắc tự phát hiện có; thời gian chờ âm thanh tải/phát không bị tính vào đồng hồ.
- Đề bài, nút trong trò và lời trong trò bằng tiếng Anh ngắn (English-first), vd "Find the pairs." Điều hướng chung và thông báo cho phụ huynh vẫn bằng tiếng Việt.
- Lưu kỷ lục tốt nhất của từng trò trên thiết bị (vd ít lượt lật nhất, nhiều câu đúng nhất). Không có bảng xếp hạng chung.

## Tiêu chí chấp nhận
- [ ] Có trang Góc chơi và lối vào từ trang chủ; mỗi trò đã duyệt chơi được từ đầu đến hết lượt.
- [ ] Trò chỉ dùng từ, tranh, câu và mp3 đã có; mỗi câu dùng trong trò câu ghi rõ id câu nguồn. Bài thiếu câu thì báo, không tự viết câu mới.
- [ ] Test logic: mỗi lượt có đúng một đáp án đúng; câu xếp chỉ có một thứ tự đúng; từ nhiễu cùng nhóm và không vô tình đúng.
- [ ] Test âm thanh: phát mp3 qua `playText` (MG-01); e2e chạy được khi gỡ speechSynthesis; thiếu âm thanh thì trò nghe có chế độ thay thế (vd hiện chữ), không phạt trẻ.
- [ ] Mỗi trò có đồng hồ đếm ngược, combo, thưởng tốc độ, đếm ngược 3-2-1, tạm dừng và màn kết thúc có sao + kỷ lục; test đơn vị cho logic giờ/combo/điểm (dùng fake timer), e2e chơi hết một lượt và hết giờ.
- [ ] Đồng hồ dừng khi tạm dừng, khi tab bị ẩn và khi đang chờ âm thanh; hiệu ứng tắt hoặc giảm khi `prefers-reduced-motion`; âm phản hồi tắt theo nút tắt âm.
- [ ] Kết quả trò chơi không làm đổi điểm vòng luyện, huy hiệu cũ hay mở khóa; key localStorage cũ không đổi; tiến bộ cũ vẫn đọc được.
- [ ] UI đọc được ở 360px và 1440×760, chạm ≥ 44px, dùng được bằng chuột, chạm và bàn phím; hiệu ứng tôn trọng `prefers-reduced-motion`.
- [ ] Văn bản tiếng Anh mới (đề bài trò) qua bộ lọc tự động, skill `content-review` và reviewer độc lập `content-reviewer`.
- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e` xanh.

## Có đổi giao diện không
Có: thêm lối vào ở trang chủ (`src/app/page.tsx`, bố cục điện thoại B và desktop A), trang mới `/games` và màn chơi cho từng trò. Cần ui-designer đưa ít nhất 2 phương án (Stitch) để người dùng chọn.

## Có đổi nội dung học, dữ liệu lưu trữ hoặc dependency không
- Nội dung học: Có, ở mức nhỏ. Không thêm từ hay câu mới; chỉ thêm đề bài tiếng Anh cho từng trò và chọn câu nguồn cho trò câu. Danh sách trò, đề bài và câu nguồn qua cổng duyệt nội dung.
- Lưu trữ: Có. Thêm dữ liệu kỷ lục trò chơi trên thiết bị (key mới hoặc trường mới có migration), qua cổng duyệt schema/localStorage.
- mp3: đề bài trò mới có thể chưa có mp3; báo rồi chạy `npm run audio:gen`.
- Dependency: Không dự kiến.

## Ngoài phạm vi
- Thêm từ vựng, câu tiếng Anh hoặc chủ đề mới.
- Đổi bài học, vòng luyện, đề thi thử và các dạng câu hiện có.
- Cấp độ khó tăng dần nhiều màn, tùy chọn phụ huynh tắt đồng hồ (có thể làm run sau nếu người dùng muốn).
- Huy hiệu mới cho trò chơi, chuỗi ngày học, sổ ôn tập (để run sau).
- Nhận diện giọng nói, chơi nhiều người, bảng xếp hạng.

## Ràng buộc
- Theo steering hiện có: trẻ 7–8 tuổi, English-first, tiếng Anh-Mỹ, không thu thập dữ liệu trẻ, không tracker/quảng cáo.
- Nội dung theo `content-quality.md`: không tự chế từ/câu, một đáp án đúng, AI không tự quyết nội dung sư phạm.
- Âm thanh theo `memory-grid.md` MG-01.
