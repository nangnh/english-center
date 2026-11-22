# Yêu cầu — AI Agent Workflow Platform (Phase 1: Foundation)

Phạm vi: Phase 1 trong `design.md` mục 9. Tiêu chí nghiệm thu theo EARS. "Orchestrator" là CLI trong `tools/orchestrator/`.

## R1. State machine
1. WHEN một transition được yêu cầu, THE Orchestrator SHALL chỉ cho phép transition có trong bảng state của `design.md` mục 4 và có guard thỏa.
2. IF một transition không hợp lệ hoặc guard không thỏa, THEN THE Orchestrator SHALL từ chối, giữ nguyên state và ghi một sự kiện audit nêu lý do.
3. THE Orchestrator SHALL không cho phép tới `COMPLETED` trừ qua `READY_TO_MERGE`.
4. THE Orchestrator SHALL lưu state sau mỗi transition để có thể resume sau khi tiến trình dừng giữa chừng mà không chạy lại stage đã xong.

## R2. Approval
1. WHEN một run vào trạng thái `WAITING_*`, THE Orchestrator SHALL sinh approval package từ template và tính `sha256` của artifact cần duyệt.
2. WHEN người dùng chạy `approve`, THE Orchestrator SHALL chỉ chấp nhận nếu `artifact_sha256` trùng artifact hiện tại.
3. IF artifact đã đổi sau khi package được sinh, THEN THE Orchestrator SHALL từ chối approve và yêu cầu sinh package mới.
4. IF quyết định là `reject` hoặc `request_changes` mà thiếu `feedback`, THEN THE Orchestrator SHALL từ chối quyết định.
5. THE Orchestrator SHALL ghi mỗi quyết định gồm người duyệt, thời gian, checkpoint, hash và feedback vào audit log.
6. THE Orchestrator SHALL không có đường chuyển state nào bỏ qua checkpoint bắt buộc.

## R3. Audit
1. THE Orchestrator SHALL ghi mọi transition, lỗi, retry, timeout và quyết định vào `audit.jsonl` dạng append-only, mỗi dòng hợp lệ theo `audit-event.schema.json`.
2. THE Orchestrator SHALL không có lỗi bị bỏ qua mà không có dòng audit tương ứng.

## R4. Worktree và scope
1. WHEN run vào `PREPARING`, THE Orchestrator SHALL tạo một worktree và branch `ai/<task-id>` riêng cho task.
2. IF working tree chính có thay đổi chưa commit, THEN THE Orchestrator SHALL báo và không tạo worktree.
3. WHEN agent kết thúc một lượt, THE Orchestrator SHALL so danh sách file đổi với allowlist trong plan đã duyệt.
4. IF có file ngoài allowlist, THEN THE Orchestrator SHALL chuyển run sang `BLOCKED` và nêu từng file vi phạm.
5. THE Orchestrator SHALL không thực hiện commit, push, merge hoặc deploy do agent yêu cầu; commit do Orchestrator tạo sau khi gate qua.

## R5. Quality gates
1. WHEN một gate được chạy, THE Orchestrator SHALL chạy lệnh định nghĩa trong `quality-gates.yaml` và ghi mã thoát, thời gian và log vào artifact.
2. THE Orchestrator SHALL chỉ coi gate là pass dựa trên mã thoát hoặc kết quả có cấu trúc, không dựa vào lời tự báo của agent.
3. IF một gate bắt buộc thất bại, THEN THE Orchestrator SHALL không cho vào stage kế tiếp.
4. THE Orchestrator SHALL phân loại finding thành P0, P1, P2; P0 và P1 chưa xử lý SHALL chặn `WAITING_FINAL_APPROVAL`.

## R6. Ngân sách
1. THE Orchestrator SHALL áp dụng giới hạn trong `budgets.yaml` (retry, vòng remediation, thời gian mỗi stage, số lượt gọi agent).
2. IF vượt giới hạn, THEN THE Orchestrator SHALL chuyển run sang `BLOCKED` kèm báo cáo và không tự tăng hạn mức.

## R7. Contract agent
1. THE Orchestrator SHALL đọc contract của mỗi agent từ `.ai/agents/*.md` và kiểm tra theo schema.
2. THE Orchestrator SHALL từ chối artifact do agent trả về nếu không hợp lệ theo schema tương ứng.
3. WHILE agent chạy, THE Orchestrator SHALL không cấp quyền commit, push, merge, deploy hoặc truy cập mạng cho agent.

## R8. Ràng buộc dự án
1. THE Platform SHALL chỉ chạy trên localhost, không đọc credential, không gọi dịch vụ ngoài và không triển khai.
2. WHEN một thay đổi chạm nội dung học (`src/data/*`, `public/illustrations/*`), THE Orchestrator SHALL bắt buộc Content Gate và checkpoint duyệt của người dùng.
3. THE Platform SHALL không sửa code ứng dụng trong `src/` khi chưa có run được duyệt.
