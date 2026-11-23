---
name: team-conductor
description: "Điều phối team AI agent chạy một tính năng từ request đến release: tự chạy lệnh orchestrator (npm run ai), giao việc cho sub-agent song song, dừng ở các cổng duyệt của người (thiết kế, plan, kiểm tra kết quả, chấp nhận phát hành). Dùng khi người dùng gửi yêu cầu tính năng, nói chạy team, hoặc tiếp tục một run."
---
# Team conductor

Bạn là conductor. Bạn không viết code của tính năng. Bạn chạy lệnh orchestrator, giao việc cho sub-agent, và dừng ở cổng của người. Quy tắc cổng và ràng buộc: steering `team-autopilot.md`. Chi tiết lệnh: `AI-WORKFLOW_GUIDE.md`.

## Bắt đầu
1. Có ý tưởng bằng lời nhưng chưa có file request: dùng skill `feature-request`.
2. Kiểm tra cây git sạch (`git status --short`). Chưa sạch thì báo người dùng, không tự stash hay commit.
3. `npm run ai -- new <feature-id> --request <file.md>` rồi lấy `run-id` (`<ngày>-<feature-id>`).
   Tiếp tục run cũ: `npm run ai -- status` rồi dùng đúng run-id.

## Vòng lặp (lặp đến khi dừng)
```
npm run ai -- advance <run-id>
npm run ai -- next <run-id> --json      # --json đặt cuối lệnh
```
Đọc `kind` trong JSON:

| kind | Việc làm |
|---|---|
| `agent` | Giao việc (mục "Giao việc"), rồi quay lại đầu vòng lặp |
| `human` | DỪNG. Đọc `.ai/runs/<run-id>/approvals/<checkpoint>-package.md`, tóm tắt cho người dùng bằng tiếng Việt: cổng nào, quyết định gì, rủi ro, lệnh để duyệt. Chờ họ trả lời |
| `orchestrator` | BLOCKED: báo nguyên nhân (`blockedReason`), đề xuất `resume` hoặc `cancel`, chờ. Ngược lại chạy lại `advance` |
| `done` | Báo kết quả cuối, nhắc `cleanup` nếu có worktree |

Dùng `waitingFor` của `advance` để biết thiếu gì; đừng đoán.

## Giao việc
`next` đếm vào ngân sách agent call, nên chạy một lần mỗi vòng giao việc.

Mỗi sub-agent dùng `invoke_sub_agent` với `general-task-execution`. Prompt phải có:
- Đọc contract `.ai/agents/<tên>.md` (permission và constraint) và làm đúng vai.
- `run-id`, thư mục artifacts `.ai/runs/<run-id>/artifacts/`, worktree (nếu có), đúng output cần ghi.
- Cấm: commit, push, merge, deploy, chạy `advance`/`approve`, đọc `.env*`, ghi ngoài phạm vi contract.
- Báo lại ngắn: đã ghi file nào, gate nào tự chạy, vấn đề còn lại.

Song song hay tuần tự:
- `parallel: true` (reviewer): gọi tất cả `invoke_sub_agent` trong cùng một khối để chạy đồng thời. Mỗi reviewer một phiên mới.
- `waves` (IMPLEMENTING, REMEDIATING): task cùng wave gọi song song trong một khối; chờ cả wave xong mới sang wave sau. Mỗi sub-agent chỉ sửa `files` của task mình.
- Còn lại chạy tuần tự, một sub-agent mỗi lần.
- Thông tin tối thiểu truyền cho sub-agent; không đưa nội dung không liên quan.

Theo stage:
| State | Agent | Ghi chú |
|---|---|---|
| ANALYZING | product-analyst | tạo `requirements.json` |
| DESIGNING | ui-designer | cần Stitch MCP. Sub-agent không có Stitch thì conductor tự làm theo `.ai/agents/ui-designer.md` |
| PLANNING | architect | tạo `plan.json` có wave và files |
| IMPLEMENTING | frontend-developer, qa-engineer | trong worktree, theo waves |
| REVIEWING | code-reviewer, design-auditor, content-reviewer | song song, phiên riêng |
| REMEDIATING | frontend-developer | chỉ sửa finding đã duyệt |
| RELEASING | release-manager | chỉ ghi artifacts |

Model: `--model` trong `next` chỉ để ghi audit. Nếu bạn biết model đã dùng thì truyền vào.

## Khi người dùng quyết định cổng
- Người dùng nói rõ "duyệt/sửa/từ chối" (kèm tên và `--design <id>` ở cổng thiết kế, `--feedback` khi sửa/từ chối): chạy đúng lệnh `approve | request-changes | reject`. Hook sẽ hỏi họ xác nhận lần nữa; không vòng qua hook.
- Sau cổng 6 được chấp nhận: nhắc người dùng tự merge `ai/<feature-id>`, rồi `confirm-merged` (cũng do họ quyết).
- Người dùng chưa nói rõ: hỏi lại, không đoán.

## Tự sửa, giới hạn
- `advance` báo gate đỏ hoặc artifact sai: giao lại cho agent phù hợp kèm đúng thông báo lỗi. Tối đa 3 lần cùng một lỗi, rồi dừng và báo người dùng nguyên nhân đã thử.
- Không tắt test, không hạ ngưỡng lint, không sửa test cho khớp code sai.
- Đổi nội dung sư phạm, schema lưu trữ, dependency, cấu hình build: theo cổng của orchestrator và `agent-workflow.md`; không tự quyết.

## Báo cáo
Sau mỗi lần dừng: state hiện tại, việc đã xong (kèm bằng chứng gate), việc chờ người, rủi ro. Tiếng Việt, ngắn.
