---
inclusion: always
---
# Memory grid: lỗi đã gặp, đọc trước khi bắt đầu việc

Bảng ghi lỗi thật đã xảy ra trong dự án, để agent biết tránh ngay từ đầu. Trước khi sửa code chạm tới vùng trong cột "Vùng", đọc dòng tương ứng và làm đúng cột "Phải làm". Thêm dòng mới khi một lỗi tốn công debug hoặc người dùng phát hiện; giữ mỗi dòng ngắn, có bằng chứng (commit, test).

| Mã | Ngày | Vùng | Triệu chứng | Nguyên nhân gốc | Phải làm / không được làm | Test canh giữ |
|---|---|---|---|---|---|---|
| MG-01 | 29/11/2026 | Âm thanh: `src/lib/speech.ts`, `src/lib/audio.ts`, mọi chỗ phát tiếng (`PlayClient`, `MockExamClient`, renderer, `AudioButton`, `ListenSpellRenderer`, `ListenSpellResult`) | Trên Chrome (macOS) nghe giọng nam rất lạ, méo, không phải giọng mp3 (Aria, nữ) | (1) Phần tự đọc khi đổi câu ở `PlayClient` gọi thẳng `speak()` của Web Speech, bỏ qua mp3. (2) `pickEnglishVoice()` lấy giọng en-US đầu tiên; Chrome macOS xếp giọng theo bảng chữ cái nên chọn "Albert" (giọng vui của macOS) | Mọi văn bản phát cho trẻ PHẢI đi qua `playText(env, text)` (mp3 trong `public/audio/manifest.json` trước, Web Speech chỉ khi thiếu/lỗi). KHÔNG gọi thẳng `speak()`/`speechSynthesis.speak()` từ UI. Văn bản mới phải có mp3 (`npm run audio:gen`, cần người dùng cho phép vì ra mạng). Khi chọn giọng Web Speech: giữ bộ lọc giọng vui/giọng máy (`NOVELTY_VOICE`: Albert, Zarvox, Fred, Bahh, Eddy, Flo…) và danh sách ưu tiên giọng tự nhiên; không đơn giản hóa thành "giọng en-US đầu tiên" | `tests/e2e/voice.spec.ts`, `tests/unit/speech.test.ts` (giọng vui), `tests/e2e/lesson-audio.spec.ts` (tự đọc phát mp3), `tests/unit/audio-coverage.test.ts`, `tests/e2e/listen-spell.spec.ts`. Commit `7d34fd4`, `4d35d25` |
