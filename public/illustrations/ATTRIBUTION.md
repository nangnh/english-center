# Nguồn hình minh họa

## Noto Emoji (Google), Apache License 2.0
Nguồn: https://github.com/googlefonts/noto-emoji (thư mục `2D/svg`), tải ngày 27/11/2026.
Giấy phép: xem `LICENSE-noto-emoji.txt` cùng thư mục.

Các file dưới đây lấy từ Noto Emoji và đã được chỉnh sửa: bỏ khai báo XML, DOCTYPE,
comment và metadata Adobe Illustrator; thay thẻ `<svg>` gốc bằng thẻ có `role="img"`,
`<title>` và `<desc>` tiếng Anh. Phần hình vẽ giữ nguyên.

| File | Mã emoji gốc |
|---|---|
| apple.svg | emoji_u1f34e |
| bag.svg | emoji_u1f392 |
| banana.svg | emoji_u1f34c |
| bird.svg | emoji_u1f426 |
| book.svg | emoji_u1f4d6 |
| bread.svg | emoji_u1f35e |
| cat.svg | emoji_u1f408 |
| colour-blue.svg | emoji_u1f535 |
| colour-green.svg | emoji_u1f7e2 |
| colour-orange.svg | emoji_u1f7e0 |
| colour-red.svg | emoji_u1f534 |
| colour-yellow.svg | emoji_u1f7e1 |
| dog.svg | emoji_u1f415 |
| duck.svg | emoji_u1f986 |
| egg.svg | emoji_u1f95a |
| fish.svg | emoji_u1f41f |
| frog.svg | emoji_u1f438 |
| milk.svg | emoji_u1f95b |
| pen.svg | emoji_u1f58a |
| pencil.svg | emoji_u270f |
| rice.svg | emoji_u1f35a |
| ruler.svg | emoji_u1f4cf |

Bổ sung cho Unit 5–16 (run `lessons-unit-5-16`, quyết định C-0 phương án A), tải ngày 30/11/2026 từ cùng thư mục
`2D/svg`, chỉnh sửa như trên; thêm tiền tố tên file cho mọi `id` và `url(#…)`. Riêng `yo-yos.svg`, `shirts.svg` và `shoes.svg` (ngày 30/11/2026)
ghép hai bản sao của cùng emoji trong một SVG (mỗi bản bọc trong `<g transform>` thu nhỏ/dịch chỗ, `id` có tiền tố
theo từng bản), hình vẽ của từng bản giữ nguyên.

| File | Mã emoji gốc | Ghi chú |
|---|---|---|
| box.svg | emoji_u1f4e6 | |
| cake.svg | emoji_u1f382 | |
| fox.svg | emoji_u1f98a | |
| grapes.svg | emoji_u1f347 | |
| juice.svg | emoji_u1f9c3 | |
| ox.svg | emoji_u1f402 | |
| riding.svg | emoji_u1f6b4_200d_2640 | woman biking, thay emoji_u1f6b4 ngày 30/11/2026 (Cổng 3, CT-02) |
| shirts.svg | emoji_u1f455 | ghép 2 bản sao |
| shoes.svg | emoji_u1f45f | ghép 2 bản sao |
| shorts.svg | emoji_u1fa73 | |
| teapot.svg | emoji_u1fad6 | |
| tent.svg | emoji_u26fa | |
| van.svg | emoji_u1f690 | |
| village.svg | emoji_u1f3d8 | |
| volleyball.svg | emoji_u1f3d0 | |
| yo-yos.svg | emoji_u1fa80 | ghép 2 bản sao |
| zebra.svg | emoji_u1f993 | |
| zoo.svg | emoji_u1f992 | giraffe dùng bên trong hình ghép zoo.svg (xem mục Google Stitch) |

## Tự vẽ
Các file còn lại (`colour-pink.svg`, `family-*.svg`, `number-*.svg`) do dự án tự vẽ.

Riêng 12 file `pasta.svg`, `popcorn.svg`, `pizza.svg`, `kite.svg`, `bike.svg`, `kitten.svg`, `sail.svg`, `sand.svg`, `sea.svg`, `rainbow.svg`, `river.svg`, `road.svg` (Unit 1–4, run lessons-and-mock-exam) cũng do dự án tự vẽ, không dùng nguồn ngoài.

## Tạo bằng Google Stitch (Unit 5–16)
17 file dưới đây được tạo bằng Google Stitch cho dự án này ngày 29/11/2026 (run `lessons-unit-5-16`, quyết định D-13).
17 file Stitch khác của Unit 5–16 đã được thay bằng Noto Emoji ngày 30/11/2026 (xem mục Noto Emoji ở trên); bản Stitch cũ
lưu trong `stitch-illustrations/replaced/` của cùng thư mục artifacts.
SVG lấy nguyên từ HTML Stitch, phần hình vẽ giữ nguyên. Chỉ chuẩn hóa: bỏ comment, thuộc tính `class` và `aria-label`;
sửa `viewbox` thành `viewBox` (table); thêm tiền tố tên file cho các `id` (yogurt, blanket, yams, square); thêm `role="img"`, `<title>` và `<desc>` tiếng Anh. HTML và ảnh chụp gốc lưu trong
`.ai/runs/2026-11-29-lessons-unit-5-16/artifacts/stitch-illustrations/` của repo chính.
`yams.svg` và `square.svg` được tạo lại bằng Stitch cùng ngày vì bản đầu chưa rõ nghĩa (sheet `u09-u05-redo`;
bản đầu lưu là `yams.v1.svg`, `square.v1.svg` trong cùng thư mục artifacts). Bản hiện tại là bản thứ ba (sheet
`u09-u05-redo2`: yams để nguyên củ, không cắt; square to hơn); bản thứ hai lưu là `yams.v2.svg`, `square.v2.svg`
trong cùng thư mục artifacts.
Ngày 30/11/2026 (quyết định C-0 phương án A, C-2 b), 12 file question, quiz, square, table, zoo, zebu, jam, jelly, yams,
yogurt, sliding, driving được thay bằng bản vẽ lại theo phong cách emoji (khối to, viền đậm, viewBox 0 0 128 128) từ
sheet Stitch `c1` (question, quiz, square, table, zoo, zebu) và `c2` (jam, jelly, yams, yogurt, sliding, driving),
chuẩn hóa như trên (giữ `fill="none"` của thẻ gốc ở sheet c2; tiền tố `id`: question). Các bản trước lưu là
`replaced/<tên>.v-old.svg` trong cùng thư mục artifacts.
Ngày 30/11/2026 (quyết định C-0b), 5 file yogurt, yams, jelly, zebu, zoo được vẽ lại lần nữa từ sheet Stitch `c3`,
chuẩn hóa như trên (sửa `viewbox`/`lineargradient`/`clippath` về đúng chữ hoa-thường; tiền tố `id` cho cả 5 file;
bỏ thuộc tính `style="z-index:-1;"` không có tác dụng ở zoo). Bản c1/c2 lưu là `replaced/<tên>.c2.svg`.
Ngày 30/11/2026 (quyết định C-0c): `yams.svg` lấy từ sheet Stitch `c4` (ba củ nguyên trong rổ), chuẩn hóa như trên;
thẻ `<use>` duy nhất (bóng dưới rổ) được thay bằng chính `<ellipse>` nó tham chiếu; tiền tố `id`: yams.
`zoo.svg` là hình ghép: cổng, cột, biển dấu chân, cây, hàng rào lấy từ bản Stitch `c3`; bỏ phần con hươu cao cổ
vẽ sẵn trong bản c3 và gradient của nó; thêm emoji Noto `emoji_u1f992` (giraffe, Apache 2.0, tải 30/11/2026) bọc trong
`<g id="zoo-giraffe" transform="translate(-6 -2) scale(0.85)">`, đặt sau lớp cây và trước lớp hàng rào/cột/cổng
(`style="fill:…"` đổi thành thuộc tính `fill`). Không vẽ thêm hình nào. Bản c3 lưu là `replaced/yams.c3.svg`,
`replaced/zoo.c3.svg`.
Ngày 30/11/2026 (Cổng 3 remediation, CT-01/CT-03): `question.svg` (bé gái, bong bóng suy nghĩ có dấu "?"), `quiz.svg` (bé trai cầm tờ quiz có ô đánh dấu, không có chữ) và `sliding.svg` (hai bạn nhỏ trượt cầu trượt) được vẽ lại từ sheet Stitch `r1`, chuẩn hóa như trên (bỏ thuộc tính `style="z-index:-1"` không có tác dụng ở question; giữ `fill="none"` của thẻ gốc; tiền tố `id`: question, quiz, sliding). Bản trước lưu là `replaced/<tên>.c-final.svg`. Bản Noto `emoji_u1f6b4` của `riding.svg` lưu là `replaced/riding.noto-person.svg`.
Ngày 30/11/2026 (Cổng 3 remediation CT-03, lần 2): `question.svg` được vẽ lại từ sheet Stitch `r2` (bé gái tóc bob, không búi tóc, giơ tay, bong bóng suy nghĩ có một dấu "?"), chuẩn hóa như trên (giữ `fill="none"` của thẻ gốc; tiền tố `id`: question). Bản r1 lưu là `replaced/question.r1.svg`. Bản `quiz` của sheet `r2` không được dùng (tóc tối màu ôm mặt trông như mũ trùm); `quiz.svg` giữ bản `r1`, bản r2 lưu ở `candidates/quiz.r2.svg` trong thư mục artifacts.

| Unit | File |
|---|---|
| 5 | question.svg, square.svg, quiz.svg |
| 7 | jelly.svg, jam.svg |
| 9 | yogurt.svg, yams.svg |
| 10 | zoo.svg, zebu.svg |
| 11 | sliding.svg, driving.svg |
| 12 | table.svg |
| 13 | number-11.svg, number-13.svg, number-14.svg, number-15.svg |
| 16 | blanket.svg |

Unit 14 dùng lại nguyên vẹn `family-brother.svg`, `family-sister.svg`, `family-grandmother.svg` (tự vẽ, không thay đổi).
