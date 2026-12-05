# Thiết kế
## Kiến trúc
Next.js phục vụ shell và nội dung tĩnh; vùng chơi là client component. Engine thuần nhận Question + Answer và trả Evaluation. Storage adapter độc lập với React, bắt lỗi JSON/quota/security và có memory fallback. Không server actions, database hay endpoint ghi dữ liệu.

## Mô hình
Question là discriminated union: choice, picture-choice, matching, fill, listening-choice, spell-fill, unscramble. Common: id, topic, difficulty 1–3, promptVi, explanationVi. Choice có option IDs ổn định và correctOptionId; picture có asset SVG và alt; matching có pair IDs; fill có acceptedAnswers; listening có speechTextEn, option IDs và readingFallback (một đề đọc tương đương, không đơn thuần hiện lời đọc và đáp án). spell-fill có answerEn và mảng blankIndexes (vị trí chữ bị khuyết) cùng gợi ý promptVi/nghĩa; unscramble có answerEn mà engine suy ra các chữ cái xáo trộn ổn định. Hai dạng chữ cái là trò chơi chữ phổ thông tự sáng tác, không sao chép nhận diện IOE. Nội dung học tiếng Anh và hướng dẫn Việt tách riêng.
Round {id, titleVi, questionIds[20], stageSize:5, durationSeconds:1800, passScore:150}.
Attempt {id, mode, roundId?, questionIds, answersById, evaluationsById, currentIndex, startedAtMs, deadlineMs?, endedAtMs?, status, audioFallbackIds}. Progress {schemaVersion:1, unlockedRoundIds, bestByRound, attempts, activeAttemptId}. Chỉ giữ 50 lượt gần nhất; bestByRound không bị mất vì dọn lịch sử.

## Luồng và bất biến
Một reducer quản lý idle → playing → submitted-question → playing → finished; nộp lặp không cộng điểm. Đánh giá ngay sau submit rồi nút Tiếp theo. Matching chỉ đúng khi đủ cả 3 cặp. Fill normalize trim/toLowerCase, không strip ký tự tùy tiện. spell-fill chấm đúng khi các chữ điền vào đúng vị trí khuyết (không phân biệt hoa thường), ghép lại thành answerEn. unscramble chấm đúng khi chuỗi chữ cái trẻ ghép (theo thứ tự chọn) trùng answerEn; cho chọn/bỏ chọn bằng click hoặc bàn phím, chữ cái xáo trộn ổn định trong lượt (seed theo id). Shuffle option IDs giữ nguyên đáp án và giữ ổn định trong lượt, không shuffle lại mỗi render.
Timer hiển thị ceil(max(0, deadline-Date.now())/1000), tick mỗi giây và kiểm tra lại khi tab visible. Không tạm dừng thử thách; cảnh báo trước khi thoát. Reload lượt hết hạn → kết thúc một lần. Kết quả và best update atomically qua reducer rồi persist; reset active attempt sau khi lưu kết quả. Nếu nhiều tab, cảnh báo và không cho hai tab cùng chấm lượt đang hoạt động (storage event + khóa/owner token thích hợp); MVP không chống gian lận hoặc chỉnh đồng hồ.
Mở vòng N+1 khi điểm N ≥150; best ưu tiên điểm cao rồi thời gian ngắn. Không khóa lại vòng khi làm lại điểm thấp.

## UI
Phong cách khu vườn riêng, màu sáng có tương phản, thẻ lớn, thanh tiến độ, điểm và đồng hồ rõ. Không sao chép layout hay asset IOE. focus visible; feedback aria-live không ồn; reduced-motion; nối cặp bằng click hoặc keyboard. Thông báo storage/audio lỗi không chặn bài. TTS en-US/en-GB nếu có, rate khoảng 0.8; quản lý voiceschanged và hủy khi unmount.

Tương tác âm thanh/hiệu ứng: một hook settings (bật/tắt âm thanh, lưu localStorage) dùng chung. Khi câu không phải listening hiển thị và âm bật, tự phát từ khóa tiếng Anh một lần qua TTS; nếu trình duyệt chặn (chưa có user gesture) thì im lặng, không lỗi, vẫn còn nút Nghe. Listening không bao giờ tự phát. Âm chúc mừng/báo sai tổng hợp bằng Web Audio API (oscillator, không file ngoài): đúng = chuỗi nốt vui đi lên; sai = một nốt trầm ngắn, nhẹ. Hiệu ứng tung hoa là lớp overlay SVG/CSS tự vẽ, aria-hidden, tự ẩn sau ~1.5s và tắt khi prefers-reduced-motion. Lời động viên tiếng Việt khi sai (vd “Cố lên nhé!”), không trách mắng. Ô nhập của fill/spell-fill auto-focus khi câu hiển thị (preventScroll để không giật). Tất cả phần âm thanh/hiệu ứng suy biến an toàn khi AudioContext/TTS không khả dụng.

## Kiểm thử
Unit: dữ liệu ≥160 câu/đủ 7 chủ đề/7 dạng, chấm 7 loại (gồm spell-fill và unscramble), normalize fill, matching sai một cặp, spell-fill điền sai/đủ, unscramble sai thứ tự, nộp trùng, ngưỡng 140/150/200, deadline reload/background, unlock, best retention, schema hỏng, storage chặn, giới hạn lịch sử, fallback audio.
E2E: mobile 360px + desktop; luyện nhanh; vòng hoàn chỉnh; fail/pass/retry; reload giữa vòng; hết giờ bằng clock giả; xem tiến bộ; xác nhận reset; keyboard matching; audio unavailable fallback. Không dựa vào TTS thực trong CI: mock speech synthesis. Manual check Safari/Chrome thật cho voice và touch, ghi rõ nếu chưa kiểm tra.

## Nhật ký quyết định — UI v2 (Stitch) và luyện tập (11/2026)
- Giao diện theo design system "English Garden" trên Stitch (project 8225666561380369084). Token trong `tailwind.config.ts`; trạng thái sai dùng vàng kem + 🌼/🌱, không dùng đỏ/dấu X.
- Khung phản hồi sau khi nộp nằm ngay dưới đáp án (không dính đáy) để không che ô đúng trên điện thoại. Thanh trên màn làm bài chỉ dính từ cỡ sm trở lên.
- Làm lại (người dùng duyệt): mỗi câu tối đa 2 lần. Sai lần 1 chưa chấm, không lộ đáp án, mời "Thử lại"; lần 2 mới chấm. Đúng ở lần 2 vẫn được đủ 10 điểm. Lưu bằng trường tùy chọn `Attempt.retryIds` (cộng thêm, giữ `schemaVersion` 1). Phương án bị loại: 0 điểm hoặc 5 điểm ở lần 2.
- Luyện nhanh trộn dạng câu (`src/lib/quickPick.ts`): xoay vòng theo dạng, ổn định theo seed, mỗi chủ đề ≥3 dạng trong 5 câu.
- Đề tranh (người dùng duyệt): choice/fill có tranh dùng `promptImage` + "What is this?"/"What color is this?". 46 câu đổi (animals, food, school-things, colors); family/alphabet/numbers chưa có tranh nên giữ nguyên. Câu điền có tranh nhận cả "a/an + từ" (trừ danh từ không đếm được rice/bread/milk và màu sắc).
- `normalizeFill` gộp khoảng trắng liên tiếp cho khớp hướng dẫn "Khoảng trắng thừa sẽ được bỏ qua".

## Góc chơi (02/12/2026)
Run `2026-12-02-game-corner`, thiết kế B (Stitch). Khu cộng thêm: logic thuần ở `src/lib/games/`, UI ở `src/components/games/`, route `/games/` và `/games/play/`. Không đổi engine, storage, vòng, bài học, đề thi thử.
- S-1: kỷ lục lưu ở khóa riêng `english-garden:games:v1` (schemaVersion 1), hỏng/sai phiên bản thì về mặc định. Không đổi `english-garden:progress:v1`, không migration.
- S-2: kỷ lục theo trò × lựa chọn bài (`lesson-NN` hoặc `mix`), so bằng điểm lượt 60 giây, hòa thì so số đúng; lưu kèm số đúng, sao, thời điểm.
- S-3: nút xóa ở trang Tiến bộ xóa luôn kỷ lục trò chơi; Tiến bộ không có khối kỷ lục.
- S-4: rời trang/tải lại giữa lượt thì hủy lượt, không lưu; không dùng `active-lock:v1`.
- P-1: `/games/` và `/games/play/?game=…&lesson=…` (query, hợp với `output: 'export'`).
- P-2: lối vào là khối riêng "Góc chơi" sau nav "Lối vào khác"; nav giữ 4 link nên `home-layout.spec.ts` không đổi.
- P-3: đúng = 10 điểm × hệ số combo (3 đúng liên tiếp x2, 5 đúng x3, tối đa x3); đúng trong 3 giây +5; sai về x1, không trừ điểm/giây. Ít giờ = còn ≤ 10 giây. Đếm ngược 3-2-1 rồi "Go!". Ngưỡng sao theo trò ở `src/lib/games/rules.ts`.
- P-4: "bài đã học" = có lượt hoàn thành trong `progress.bestByRound`; chưa có thì `lesson-01`. Chỉ đọc progress.
- P-5 (chọn b): `playText(env, text, { onEnded, maxWaitMs })` báo lúc phát xong (`ended`/`error`/`timeout`/`stopped`/`unavailable`, đúng một lần, `ENDED_TIMEOUT_MS` = 8000). Không truyền `onEnded` thì hành vi cũ giữ nguyên. Đồng hồ trò dừng (pause `audio`) từ lúc gọi tới khi `onEnded`. Sửa thêm: lượt mp3 cũ còn chờ trong cửa sổ fallback 3 giây bị hủy khi có `playText` mới hoặc `stopCurrent`, nên không còn fallback Web Speech muộn làm tắt tiếng lượt mới.
- P-6: nút điều khiển/điều hướng tiếng Việt ("Tạm dừng", "Chơi lại", "Về Góc chơi"…); tên trò, đề, thẻ, đáp án, lời trong trò tiếng Anh.
- C-1: 66 câu nguồn từ bài học, gồm câu "This is …" Unit 1–4. `src/data/game-sentences.json` chỉ chứa tham chiếu (id + trường nguồn), văn bản đọc từ `lesson-questions.json`.
- C-2: Xếp câu nhanh bỏ lesson-13 và g-211 (2 thẻ).
- C-3: hết câu thì trộn lại, không lặp hai lần liền. Xếp câu nhanh gộp "She's riding a bike." (giữ sb-u2-02); Câu thiếu từ giữ cả sb-u2-02 (che "bike") và g-212 (che "riding").
- C-4: Xếp câu chấm theo đúng thứ tự nguồn, mỗi câu một thứ tự đúng.
- C-5: Câu thiếu từ 3 phương án, nhiễu cùng bài, loại nhiễu dễ nhầm; giữ 6 câu lộ đáp án nhờ ngữ pháp, luôn hiện tranh của từ bị che. C-5b: bỏ sb-u3-03 khỏi Câu thiếu từ (vẫn dùng ở Xếp câu nhanh).
- C-6: chỉ đồng hồ 60 giây mỗi lượt, không giờ riêng từng câu.
- C-7: Nghe và tìm 3 tranh cùng bài.
- C-8: Lật thẻ một bài = mọi từ của bài (lesson-13 4 cặp), Trộn = 4 cặp, hết cặp chia bàn mới; không để bike/riding, ox/zebu cùng bàn.
- C-9: tên trò "Find the Pairs", "Listen and Find", "Quick Sentences", "Missing Word"; đề và lời ("Ready?", "Go!", "Time's up!", "New record!") ở `src/lib/games/strings.ts`; combo chỉ hiện "x2"/"x3" kèm lửa.
- C-10: không đọc to chuỗi mới, không chạy `audio:gen`.
- Phương án bị loại: thiết kế A; thêm trường vào progress (phải tăng schemaVersion + migration); thẻ thứ 5 trong nav "Lối vào khác" (phải đổi lưới 2×2 và test); cộng giây thưởng (giữ đúng 60 giây).

## Luyện âm (04/12/2026)
Run `2026-12-04-phonics-practice`, thiết kế B (Stitch, "sound journey"). Khu cộng thêm: kiểu ở `src/types/phonics.ts`, logic thuần ở `src/lib/phonics/`, UI ở `src/components/phonics/`, route `/sounds/`, dữ liệu `src/data/phonics.json` sinh bởi `scripts/content/generate-phonics.ts` từ `scripts/content/phonics-source.ts`. Không đổi engine, ngân hàng câu, vòng, đề thi thử, Góc chơi, `src/lib/audio.ts`, `src/lib/speech.ts`. Người dùng duyệt S/P như đề xuất của plan, C-1…C-14 trong `phonics-content-decisions.md` của run.
- S-1: kết quả tốt nhất mỗi bài {sao, số đúng, tổng, thời điểm} lưu ở khóa riêng `english-garden:phonics:v1` (schemaVersion 1); hỏng/sai phiên bản thì về mặc định, không có localStorage thì dùng bộ nhớ tạm. Không đổi `english-garden:progress:v1`, không migration.
- S-2: kiểu riêng `PhonicsSet`/`PhonicsItem`, file riêng `phonics.json`, không thuộc union `Question`, không vào `ALL_QUESTIONS`. Nhờ vậy `validateBank`, luyện nhanh theo bài, `examPool()`, Góc chơi, `ResultsClient` không thấy câu `ph-`.
- S-3: sao tốt nhất (1–3) hiện cạnh nút "Luyện âm" trên trang bài, đọc sau mount; không thêm khối ở `/progress`. Nút xóa ở Tiến bộ xóa luôn khóa phonics. Không ảnh hưởng huy hiệu, mở khóa, điểm vòng bài, dấu hoàn thành bài.
- S-4: rời trang/tải lại giữa lượt thì hủy lượt, không lưu; không dùng `active-lock:v1`. Lượt mới luôn bắt đầu từ Meet.
- P-1: route `/sounds/?unit=N` (query, hợp `output: 'export'`); unit sai hoặc chưa có bộ âm thì báo tiếng Việt + link về `/lessons/`; nút ← về `/lessons/?unit=N`.
- P-2: nút thứ ba dưới "Luyện nhanh 5 câu", nhãn "Luyện âm {x}" (x là chữ đích, vd "qu"), 🔤 `aria-hidden`.
- P-3: Meet không chấm, "Tiếp" bật ngay. Find/Odd: sai lần 1 → thử lại, không lộ đáp án; lần 2 hoặc đúng mới chấm; đúng ở lần 2 vẫn đủ 10 điểm. Không đồng hồ. Sao: 3 khi đúng hết, 2 khi ≥ 60%, 1 còn lại (`src/lib/phonics/session.ts`).
- P-4: lần đầu `playText` trả `unavailable` (hoặc không dựng được AudioEnv) thì bật chế độ thay thế cho cả lượt: thông báo "Không phát được âm thanh. Bé đọc chữ dưới tranh nhé.", hiện chữ dưới tranh, không trừ điểm.
- P-5: dùng `playText(env, text)` qua `usePhonicsAudio`, không tự phát khi đổi bước; trẻ bấm loa để nghe.
- P-6: nút/điều hướng tiếng Việt ("Tiếp", "Kiểm tra", "Thử lại", "Làm lại", "Về bài học"); tiêu đề, tên bước, đề, từ, giải thích tiếng Anh.
- P-7: không cuộn ở 360×740 và 1440×760: bỏ mascot và chân trang, phản hồi ở thanh đáy, lưới tranh co theo `dvh`, 3 tranh 3 cột.
- P-8: chọn tranh rồi bấm "Kiểm tra" (đổi ý được, chạm nhầm không bị tính sai).
- C-1: chỉ phát mp3 của từ đã có; chữ/âm đích tô trên màn. Không mp3 âm đứng riêng, không phát chữ cái (`isBareSound` trong `src/lib/phonics/spoken.ts`).
- C-2: âm đích theo phát âm Mỹ: p, k, s, r, qu /kw/, x /ks/, j /dʒ/, v, y /j/, z, i /aɪ/, a /eɪ/, n /n/ (không tính /ŋ/ của ng, nk), er /ər/, sh /ʃ/, t /t/ (không tính th). Tiêu đề "Sound {x}", không gạch chéo.
- C-3: tô mọi chữ mang âm đích (popcorn hai p, yo-yos hai y, tent hai t); sliding/riding/driving chỉ tô i đầu.
- C-4: Meet → Find "có âm" → Odd one out. Chống đoán (Q-1): 11 bài có từ khác bài vừa có chữ vừa có âm đích (trừ U5, U6, U7, U9, U15) thêm 1 câu Find có đáp án là từ khác bài, và câu Odd dùng 1 tranh của bài + 1 tranh khác bài có âm + 1 tranh không có âm. 35 câu phonics cũ trong `lesson-questions.json` giữ nguyên, không vào màn này.
- C-5: Find = số từ của bài (+1 ở bài áp dụng C-4); Odd = 2 câu. Tổng 92 câu cho 16 bài.
- C-6: 3 tranh mỗi câu.
- C-7: nhiễu chỉ trong 49 từ bài học, qua bảng loại trừ 4 cột (chữ đích, âm đích viết khác chữ, âm gần, gọi tên tranh khác). Sửa riêng: U6 đổi nhiễu 3 câu Find (giữ kitten, kite ở 2 câu Odd); `ph-u14-f1` pasta → box; `ph-u13-o1` box → bike; U15, U16 không dùng jam, jelly, juice làm nhiễu.
- C-8: chỉ hiển thị, không đọc to: "Sound {x}", "Meet" / "Find" / "Odd one out", đề Meet "Listen and look.", đề Find "Which picture has this sound?". Đề Odd "Find the odd one out." (đã có mp3).
- C-9: giải thích sau khi chấm, chỉ hiển thị: `"{word}" has the "{x}" sound.` / `"{word}" does not have the "{x}" sound.`
- C-10: không đọc to đề mới, không chạy `audio:gen` (0 mp3 mới).
- C-11: độ khó Find âm đầu = 1, Find âm giữa/cuối = 2, Odd = 2.
- C-12: chế độ thay thế hiện chữ dưới tranh cho cả lượt, không tô chữ đích trước khi chấm.
- C-13: phản hồi tiếng Việt: thử lại "Chưa đúng. Thử lại nhé!"; sai lần 2 "Chưa đúng. Xem tranh có dấu ✓ nhé.".
- C-14: chip âm cũ trên thẻ bài (`phonicsChip` trong `LessonsClient.tsx`) đổi sang chữ thường không gạch chéo, cùng nhãn với nút mới.
- Validator: `validatePhonicsSets` nhận tùy chọn `crossLessonWords` (từ `PHONICS_SOURCES[].crossLessonWords`, truyền bởi generator). Tranh `hasSound` không thuộc bài chỉ hợp lệ khi từ nằm trong danh sách Q-1 của bài đó và chứa một chữ trong `rule.graphemes`; không truyền tùy chọn thì tranh có âm phải là từ của bài.
- Ghi chú bảng loại trừ: `rule.excludedWords` trong `phonics-source.ts` gộp cả cột 1 (từ chứa chữ đích). Mọi từ khác bài C-4 đều thuộc cột 1, nên validator không so từ khác bài với bảng này; đã kiểm tay không từ khác bài nào nằm ở cột 2–4 hay mục C-7. Muốn validator tự kiểm thì tách cột 1 khỏi `excludedWords` (không đổi JSON); chưa làm.
- Phương án bị loại: thiết kế A; mp3 âm đứng riêng (SSML phoneme hoặc "k, k, kite", cần mẫu nghe thử, ra mạng, TTS dễ đọc tên chữ); thêm `kind` mới vào union `Question` hoặc dùng lại picture-choice/odd-one-out trong `lesson-questions.json` (lọt vào luyện nhanh, đề thi thử Unit 1–4, phải sửa mọi switch theo kind); ghi lượt vào `progress.attempts` (id `ph-` không có trong `getQuestion`, làm hỏng `ResultsClient`, Tiến bộ, `boundHistory`).

## Ôn tập hằng ngày (05/12/2026)
Run `2026-12-05-daily-review`, thiết kế A (Stitch, thẻ "Ôn tập hôm nay" dưới thẻ chào). Khu cộng thêm: kiểu ở `src/types/review.ts`, logic thuần ở `src/lib/review/`, UI ở `src/components/review/`, lượt ôn ở `/play/?round=review` (nhánh của `PlayClient`). Không đổi ngân hàng câu, `engine.ts`, `scoring.ts`, `session.ts`, `storage.ts` (progress). Người dùng duyệt S-*/P-* như đề xuất của plan (P-19 chọn A), C-1…C-13 trong `review-content-decisions.md` của run.
- S-1: sổ và chuỗi ngày chung một khóa `english-garden:review:v1` (schemaVersion 1); hỏng/sai phiên bản thì sổ rỗng, không có localStorage thì bộ nhớ tạm. Không đổi `english-garden:progress:v1`.
- S-2: lượt ôn là Attempt chỉ trong bộ nhớ (mode `quick` nội bộ, không thêm PlayMode), không vào attempts, bestByRound, mở khóa, huy hiệu, không đè `activeAttemptId`.
- S-3: tối đa 100 mục (đầy thì bỏ mục có lần sai gần nhất cũ nhất), `wrongCount` dừng ở 99, `studyDays` giữ 60 ngày, chuỗi lưu riêng `{lastDay, length}`.
- S-4: mỗi lần ghi đọc lại khóa mới nhất rồi chỉ áp thay đổi của câu vừa chấm; hai tab ghi cùng mili-giây có thể mất một lần đếm.
- S-5: không bao giờ ném lỗi; mục sai kiểu bị lọc; id không còn trong ngân hàng bị bỏ qua, không tự xóa.
- S-6: nút xóa dữ liệu ở Tiến bộ xóa cả khóa review, cùng hai bước xác nhận sẵn có; không xóa từng mục.
- P-1: ghi sổ khi sai lần 1 (kể cả lần 2 đúng), mỗi câu +1 mỗi lượt. P-2: đề thi thử ghi lúc nộp, chỉ câu đã trả lời mà sai, không đánh dấu chuỗi. P-3: luyện nhanh ghi như P-1. P-4: ghi ngay khi chấm sai, nên thoát giữa chừng vẫn giữ.
- P-5: sổ theo id câu; Tiến bộ gộp theo từ đích. P-6: ra sổ khi đúng ngay lần 1 ở 2 ngày lịch khác nhau, không tính ngày trùng lần sai gần nhất. P-7: đúng ở bài/vòng/đề không tính tiến độ; sai ở bất kỳ nguồn nào tăng số lần sai. P-8: lượt ôn giữ làm lại 2 lần, chỉ đúng ngay lần 1 tính tiến độ. P-9: sai lại đặt lại tiến độ về 0.
- P-10: chọn ≤ 5 câu, bỏ câu đã ôn đúng hôm nay và câu không còn trong ngân hàng, ưu tiên câu lâu chưa ôn, hòa thì sai nhiều hơn, rồi id; không trộn dạng; danh sách cố định khi mở lượt. P-11: thẻ hiện số câu ≤ 5, xong thì "đã ôn xong", còn câu thì có "Ôn thêm", không giới hạn số lượt. P-12: không lưu lượt dở, thoát không hỏi, lượt bỏ dở không đánh dấu chuỗi. P-13: màn kết thúc ngay trong khung làm bài, không vào `/results/`.
- P-14: chuỗi ngày tính khi xong lượt ôn, vòng `lesson-NN`, luyện nhanh `quick-lesson-NN`, Luyện âm; không tính Góc chơi, vòng thi, luyện nhanh theo chủ đề, đề thi thử. P-15: học hôm qua thì chuỗi vẫn hiện, quá một ngày thì 0 và ẩn chip, không lời "mất chuỗi". P-16: ngày lịch địa phương, đồng hồ lùi hoặc đổi múi giờ chấp nhận lệch, chuỗi không âm.
- P-17: thẻ ngay dưới thẻ chào ở cả hai bố cục, nút "Ôn ngay" nhỏ hơn nút chính; `home-layout.spec.ts` giữ nguyên. P-18: `/play/?round=review` dùng `PlayClient`, nhận param `review` trước `resolvePlayParam`. P-19 (A): sổ trống link `/play/?round=lesson-NN`. P-20: trẻ mới cùng trạng thái sổ trống. P-21: trang chủ chỉ chip số ngày, lịch 7 ngày ở Tiến bộ. P-22: Tiến bộ gộp theo từ đích, sai nhiều trước, câu xếp từ ở nhóm "Câu".
- P-23: âm thanh lượt ôn qua `playText` sẵn có của `PlayClient` (MG-01); không câu tiếng Anh mới, không `audio:gen`, không ra mạng. P-24: như `designs/A/review-session.png`: tiêu đề "Ôn tập", pill "Câu x/N", không Timer, không chặng.
- C-1…C-13: chữ hiển thị nguyên văn trong `review-content-decisions.md` (thẻ, trạng thái đã ôn xong/sổ trống, chip chuỗi, màn kết thúc, mục Tiến bộ, câu mô tả nút xóa, cụm cấm C-12, thông báo bộ nhớ tạm C-13). Không có pill phụ ở lượt ôn; bỏ dòng "An toàn cho bé", "bé hay sai", "Từ bé từng sai" của ảnh Stitch.
- Phương án bị loại: thiết kế B "Nhiệm vụ hôm nay"; nâng `schemaVersion` của progress lên 2 kèm migration (quay về bản cũ có thể xóa tiến bộ); ghi lượt ôn vào attempts (ảnh hưởng huy hiệu, điểm, lịch sử); link `/lessons/?unit=N` cho sổ trống (thành 2 link `/lessons/`, làm hỏng kiểm tra (d)/(f) của `home-layout.spec.ts`); route riêng `/review/` (trùng mã `PlayClient`); sổ theo từ thay vì theo id câu.
