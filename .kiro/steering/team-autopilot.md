---
inclusion: auto
name: team-autopilot
description: Khi người dùng gửi yêu cầu tính năng mới, sửa lỗi hoặc cải tiến cho dự án và muốn team AI agent tự lập kế hoạch, phát triển, kiểm thử, phát hành. Kích hoạt skill team-conductor.
---
# Team autopilot: quy tắc chạy team agent

Khi người dùng gửi một yêu cầu tính năng (hoặc nói "chạy team", "làm tính năng X"), kích hoạt skill `team-conductor` và chạy vòng lặp trong đó. Không tự code thẳng bỏ qua orchestrator, trừ việc nhỏ ngoài tính năng (sửa chính tả, tài liệu) theo `agent-workflow.md`.

## Agent tự làm, không hỏi
- Chạy `npm run ai -- new | advance | next | status` và đọc artifacts.
- Giao việc cho sub-agent, chạy song song khi `next --json` cho `parallel: true` hoặc nhiều task cùng wave.
- Tự sửa theo thông báo của `advance` (gate đỏ, artifact sai schema), tối đa 3 lần cho cùng một lỗi, sau đó dừng báo người dùng.

## Chỉ người quyết định (dừng, không tự chạy)
| Cổng | Checkpoint | Khi nào |
|---|---|---|
| Duyệt thiết kế | 5 | feature có UI, chọn 1 trong ≥2 phương án Stitch |
| Duyệt plan | 1 | trước khi viết code |
| Duyệt implementation | 2 | chỉ khi đổi nội dung học, schema lưu trữ hoặc dependency |
| Duyệt remediation | 3 | chỉ khi finding ngoài scope |
| Kiểm tra kết quả | 4 | sau test và review độc lập, trước phát hành |
| Chấp nhận phát hành | 6 | trước merge; agent không merge hay deploy |

Các lệnh `approve`, `request-changes`, `reject`, `confirm-merged`, `resume`, `cancel` do người chạy (hook `human-only-gates` luôn hỏi lại). Agent chỉ chạy chúng sau khi người dùng nói rõ quyết định trong chat, và người dùng vẫn bấm xác nhận ở hộp thoại của hook.

## Ràng buộc cứng
- Sub-agent không commit, push, merge, deploy, không đọc `.env*`, không gọi dịch vụ ngoài. Ngoại lệ: `ui-designer` dùng Stitch cho thiết kế (theo `tech.md`).
- Reviewer luôn chạy trong sub-agent mới, không dùng ngữ cảnh của agent đã viết code.
- Task chạy song song chỉ khi file không trùng (orchestrator kiểm trong plan). Sub-agent không chạy `advance` và không đụng git; chỉ conductor làm.
- Mọi quy tắc nội dung trong `content-quality.md` vẫn áp dụng: agent không tự đổi nội dung sư phạm.
