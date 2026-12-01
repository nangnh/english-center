# Tasks — AI Agent Workflow Platform (Phase 1)

Quy ước: đánh dấu `[x]` chỉ khi có bằng chứng test. Mỗi nhóm task kết thúc bằng typecheck, lint và unit test. Không đổi `src/` của ứng dụng.

- [x] 1. Khung dự án
  - [x] 1.1 Tạo `tools/orchestrator/` (TypeScript strict, chạy bằng `tsx` đã có sẵn; không thêm dependency. Validator JSON Schema tối giản tự viết thay cho `ajv`)
  - [x] 1.2 Thêm npm script `ai` (một lệnh, nhiều lệnh con: `npm run ai -- new|status|next|advance|approve|...`) thay cho ba script riêng
  - [x] 1.3 Thêm `.ai/runs/` vào `.gitignore` (giữ schema, agents, policies trong git)
  - _Yêu cầu: R8_

- [x] 2. Schemas và policy
  - [x] 2.1 `.ai/schemas/`: requirements, plan, task, qa-report, approval, audit-event
  - [x] 2.2 `.ai/policies/`: approval-policy, quality-gates, scope-control, budgets (định dạng JSON thay YAML để không cần thư viện; `loadBudgets`/`loadScopeControl` có validate, hai file còn lại chưa có loader)
  - [x] 2.3 Loader + validator (test: file hợp lệ pass, thiếu trường bị từ chối)
  - _Yêu cầu: R3, R5, R6, R7_

- [x] 3. State machine
  - [x] 3.1 Bảng state/transition theo `design.md` mục 4, dạng dữ liệu
  - [x] 3.2 Guard cho từng transition
  - [x] 3.3 Lưu/khôi phục `state.json`
  - [x] 3.4 Unit test: mọi transition hợp lệ; mọi transition ngoài bảng bị từ chối; không tới `COMPLETED` nếu chưa qua `READY_TO_MERGE`; resume sau khi dừng giữa chừng
  - _Yêu cầu: R1_

- [x] 4. Audit log
  - [x] 4.1 Ghi `audit.jsonl` append-only, kiểm schema từng dòng
  - [x] 4.2 Test: lỗi, retry, timeout đều có dòng audit
  - _Yêu cầu: R3_

- [x] 5. Approval
  - [x] 5.1 Sinh approval package từ template, tính sha256 artifact
  - [x] 5.2 CLI `approve | reject | request-changes` với kiểm hash và bắt buộc feedback
  - [x] 5.3 Test: hash lệch bị từ chối; thiếu feedback bị từ chối; không có đường bỏ qua checkpoint
  - _Yêu cầu: R2_

- [x] 6. Worktree manager và scope guard
  - [x] 6.1 Tạo/xóa worktree + branch `ai/<task-id>`, từ chối khi working tree bẩn
  - [x] 6.2 So diff với allowlist, chuyển `BLOCKED` khi vi phạm
  - [x] 6.3 Test trên repo git tạm (không đụng repo thật)
  - _Yêu cầu: R4_

- [x] 7. Gate runner và ngân sách
  - [x] 7.1 Chạy lệnh gate, ghi mã thoát/thời gian/log
  - [x] 7.2 Phân loại finding P0/P1/P2, chặn theo quy tắc
  - [x] 7.3 Bộ đếm retry/vòng remediation/thời gian/lượt agent, `BLOCKED` khi vượt
  - [x] 7.4 Test: gate đỏ chặn stage; vượt ngân sách chặn và không tự tăng
  - _Yêu cầu: R5, R6_

- [x] 8. Agent contracts và workflow
  - [x] 8.1 `.ai/agents/*.md`: product-analyst, architect, frontend-developer, qa-engineer, code-reviewer, design-auditor, content-reviewer
  - [x] 8.2 `.ai/workflows/feature-development.json` (JSON thay YAML)
  - [x] 8.3 `.ai/templates/`: approval-package, remediation-plan, pr-summary (bỏ implementation-plan: không dùng)
  - [x] 8.4 Test: contract sai schema bị từ chối
  - _Yêu cầu: R7_

- [x] 9. Kiểm chứng Phase 1
  - [x] 9.1 Run mô phỏng (cổng giả) đi hết state machine, gồm reject, request-changes, remediation, BLOCKED/resume (`engine.test.ts`); smoke test CLI thật đến PREPARING (dừng đúng vì working tree chính bẩn)
  - [x] 9.2 `npm run typecheck`, `npm run lint`, `npm test -- --run` xanh
  - [x] 9.3 Cập nhật README: cách chạy, giới hạn, nơi lưu audit
  - _Yêu cầu: R1 đến R8_

- [x] 10. Thiết kế UI/UX bằng Stitch (bổ sung theo yêu cầu)
  - [x] 10.1 State `DESIGNING`, `WAITING_DESIGN_SELECTION`, checkpoint D (5), trường `has_ui`, `design.schema.json`
  - [x] 10.2 Agent `ui-designer` (Stitch MCP), kiểm >= 2 phương án khác nhau, ảnh có thật, chọn bằng `--design`
  - [x] 10.3 Plan phải có `design_ref`; chặn sửa UI khi `has_ui=false`; test cho từng quy tắc
  - [x] 10.4 Chạy thật với Stitch trên một feature thật. Bằng chứng: người dùng xác nhận 01/12/2026 đã chạy live, Stitch hoạt động tốt; run `.ai/runs/2026-11-29-lessons-unit-5-16` (COMPLETED) có `artifacts/designs.json` (Stitch project `8225666561380369084`, phương án A/B), `artifacts/designs/A`, `artifacts/designs/B`, `artifacts/stitch-illustrations/`.

## Phase 2 trở đi
Còn lại, chưa làm:
- Chạy một feature thật đầu tiên từ đầu đến `READY_TO_MERGE` với Kiro làm executor (cần working tree sạch).
- Adapter cho Claude Code/Codex (hiện chỉ có "adapter Kiro" dạng `next` in ra hướng dẫn agent; chưa tự gọi agent).
- Requirement coverage auditor tự động ở mức test (hiện chỉ kiểm plan phủ requirement, chưa truy vết requirement → test).
- Content gate tự động: hiện dựa vào `reviews/content-reviewer.json` do agent ghi.
- Kiểm tra `independent_session` của reviewer (hiện chỉ khai báo trong contract, chưa cưỡng chế).
- `approval-policy.json` chưa có loader; các giá trị tương ứng đang nằm trong mã (`approval.ts`, `machine.ts`).
