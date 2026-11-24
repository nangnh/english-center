# AI Agent Workflow Platform: Blueprint (bản nháp chờ duyệt)

Trạng thái: **v0.2, đã duyệt D1 đến D5 (Independent Orchestrator mỏng, chỉ FE, Feature Development, Checkpoint #2 có điều kiện, thêm `.ai/` và `tools/orchestrator/`, Kiro là executor Phase 1, đổi tên tài liệu sang English for Tom).** Bước tiếp theo: requirements.md và tasks.md.
Dự án: **English for Tom** (repo `ioe-grade2`). Nguồn: đề xuất của người dùng, điều chỉnh theo repo thực tế. Các ví dụ trong đề xuất gốc nhắc tới một dự án khác (tên cũ, `*-frontend`/`*-be`) không áp dụng ở đây.

## 0. Điểm lệch giữa đề xuất và repo thực tế

| Đề xuất nói | Repo thực tế | Cách xử lý |
|---|---|---|
| Hai repo frontend + backend riêng | Một repo Next.js, không backend, dữ liệu JSON + localStorage | MVP chỉ có FE. Không có BE/DB agent trong Phase 1 |
| Gradle, PostgreSQL | Không có. Test là Vitest, Playwright | State store dùng file JSON/SQLite local. Bỏ Gradle |
| Orca | Chưa thấy cài trong repo | Coi là executor tùy chọn, không phụ thuộc |
| Checkpoint #4: merge, deploy | `tech.md`/`product.md` cấm triển khai, chỉ chạy localhost | Checkpoint #4 dừng ở `READY_TO_MERGE`. Deploy ngoài phạm vi |
| Quality gate chỉ nói code | Dự án dạy trẻ 7-8 tuổi, sai nội dung là lỗi nghiêm trọng | Thêm **Content Gate** (skill `content-review`, `content-quality.md`) |
| Tên dự án | Steering `product.md` còn ghi tên làm việc "English Garden" | Tài liệu này dùng "English for Tom". `product.md` chưa sửa, chờ bạn quyết định |

## 1. Bốn quyết định cần chốt

| # | Quyết định | Khuyến nghị | Lý do |
|---|---|---|---|
| D1 | Trung tâm điều phối | **Independent Orchestrator mỏng** (CLI TypeScript, state machine + policy trong repo). Executor là adapter: Kiro trước, Claude Code/Codex sau | Workflow, policy, audit nằm trong repo, không bị khóa vào một công cụ. Agent không tự điều phối chính nó |
| D2 | Phạm vi MVP | **Chỉ Frontend** (repo này). BE là Phase sau, khi có repo | Không có BE để làm |
| D3 | Workflow đầu tiên | **Feature Development**. Thứ hai là Bug Fix | Như đề xuất |
| D4 | Checkpoint #2 | **Có điều kiện**: tự qua nếu diff nằm trong file đã duyệt ở plan, không đổi schema/localStorage/dependency/nội dung học. Ngược lại bắt buộc duyệt | Giảm nhiễu cho người duyệt mà không mất kiểm soát |

Nếu bạn chọn Claude Code-centric hay Codex-centric thì phần 3 (adapter) đổi, phần còn lại giữ nguyên.

## 2. Kiến trúc

```
Human (PO/Tech Lead)  ── approve / reject / request-changes ──┐
                                                              ▼
Orchestrator (1 tiến trình, 1 nơi giữ state)
  ├─ State machine + transition guards   (src: tools/orchestrator/)
  ├─ Policy engine (approval, scope, quality gates)   (.ai/policies/)
  ├─ Worktree manager (1 task = 1 worktree + 1 branch)
  ├─ Agent runner  ──► Executor adapter (Kiro | Claude Code | Codex)
  ├─ Gate runner   ──► lệnh deterministic (build, lint, typecheck, test, e2e, content)
  └─ Audit log (append-only JSONL) + artifact store (.ai/runs/<run-id>/)
```

Nguyên tắc:
- Agent chỉ trả artifact có schema. Orchestrator mới quyết định chuyển stage.
- Gate deterministic chạy bằng lệnh, không do AI tự báo "pass". AI review chỉ thêm tín hiệu và finding.
- Reviewer là phiên chạy riêng, context riêng, không dùng lại phiên của agent đã implement.

## 3. Thực thi quyền (không dựa vào prompt)

Prompt chỉ là lớp mô tả. Lớp thực thi:

1. **Worktree riêng** tại `../ioe-grade2-wt/<task-id>`, branch `ai/<task-id>`. Agent chỉ có cwd này.
2. **Allowlist đường dẫn ghi** lấy từ plan đã duyệt (`scope.files`). Orchestrator so `git diff --name-only` với allowlist sau mỗi lượt. File ngoài allowlist là vi phạm scope, dừng.
3. **Lệnh bị chặn** qua hook `PreToolUse` (đã có `gate-risky-commands`) và, chắc hơn, bằng môi trường: worktree không có remote push, không có `.env`, không có token. Hook regex chỉ là lớp phụ, dễ bị lách.
4. **Commit do orchestrator tạo** sau khi gate qua. Agent không commit, push, merge, deploy.
5. **Ngân sách**: tối đa lượt retry, thời gian, số lượt gọi agent mỗi stage (mục 7).

## 4. State machine (bản đã bổ sung)

Bản gốc thiếu trạng thái từ chối, chặn và lỗi. Bản này thêm chúng và cổng duyệt remediation.

| State | Vào khi | Ra khi (guard) |
|---|---|---|
| CREATED | có yêu cầu | → ANALYZING |
| ANALYZING | Product Agent chạy | requirements.json hợp lệ schema: `has_ui=false` → PLANNING; `has_ui=true` → DESIGNING |
| DESIGNING | UI Designer dùng Google Stitch (chỉ khi `has_ui`) | `designs.json` hợp lệ, >= 2 phương án khác nhau, file ảnh có thật → WAITING_DESIGN_SELECTION |
| WAITING_DESIGN_SELECTION | Checkpoint D | approve kèm `--design <id>` hợp lệ → PLANNING; request_changes → DESIGNING (bộ cũ cất vào `designs-history`); reject → CANCELLED |
| PLANNING | Architect chạy | plan.json hợp lệ + coverage 100% (+ `design_ref` đúng phương án đã chọn nếu có UI) → WAITING_PLAN_APPROVAL |
| WAITING_PLAN_APPROVAL | | approve gắn `plan.hash` → PREPARING; request-changes → PLANNING (kèm feedback); reject → CANCELLED |
| PREPARING | | worktree sạch + baseline build/test xanh → IMPLEMENTING; baseline đỏ → BLOCKED |
| IMPLEMENTING | Dev agent chạy | diff trong allowlist + lint/typecheck/unit xanh → IMPLEMENTATION_CHECK |
| IMPLEMENTATION_CHECK | | điều kiện D4 thỏa → TESTING; không thì WAITING_IMPL_REVIEW |
| WAITING_IMPL_REVIEW | | approve → TESTING; request-changes → IMPLEMENTING |
| TESTING | QA chạy | mọi gate bắt buộc xanh → REVIEWING; có lỗi → TRIAGE |
| REVIEWING | Reviewer độc lập | không blocker → WAITING_FINAL_APPROVAL; có finding → TRIAGE |
| TRIAGE | phân loại P0/P1/P2 | trong scope → REMEDIATING; ngoài scope → WAITING_REMEDIATION_APPROVAL |
| WAITING_REMEDIATION_APPROVAL | | approve → REMEDIATING; reject → ghi nhận "known issue" rồi quay lại REVIEWING hoặc BLOCKED nếu P0/P1 |
| REMEDIATING | sửa | → TESTING (bắt buộc chạy lại toàn bộ gate bị ảnh hưởng) |
| WAITING_FINAL_APPROVAL | PR draft + evidence sẵn | approve → READY_TO_MERGE |
| READY_TO_MERGE | người merge thủ công | → COMPLETED khi orchestrator thấy PR merged |
| BLOCKED / FAILED / CANCELLED | hết ngân sách, baseline đỏ, vi phạm scope | chỉ người dùng đưa ra (resume hoặc hủy) |

Quy tắc: mọi transition ghi 1 dòng audit. Không state nào có thể nhảy tới COMPLETED trừ qua READY_TO_MERGE. P0/P1 chưa xử lý thì không vào WAITING_FINAL_APPROVAL.

## 5. Approval package

Mỗi checkpoint là một file `.ai/runs/<run-id>/approvals/<n>-<stage>.md` sinh từ template, kèm bản ghi `approval.json`:

```json
{ "run_id": "...", "checkpoint": 1, "artifact": "plan.json",
  "artifact_sha256": "...", "decision": "approve|reject|request_changes",
  "approver": "...", "at": "ISO-8601", "feedback": "..." }
```

- Approve chỉ hợp lệ khi `artifact_sha256` trùng artifact hiện tại. Plan đổi thì hash đổi và duyệt lại.
- Reject và request-changes bắt buộc có `feedback`; orchestrator đưa feedback này cho agent.
- Nội dung package theo checkpoint:
  - **#1 Plan**: requirement → acceptance criteria (coverage x/y), file/module bị chạm, rủi ro (localStorage schema, nội dung học, dependency), danh sách task, ngoài phạm vi.
  - **#2 Implementation**: danh sách file đổi so với allowlist, diff stat, kết quả lint/typecheck/unit, thay đổi schema/dependency (nếu có).
  - **#3 Remediation**: finding theo P0/P1/P2, nguyên nhân, đề xuất sửa, ảnh hưởng scope.
  - **#4 Final**: PR draft, bảng gate với bằng chứng (log, báo cáo), requirement coverage, known issues, release notes.

## 6. Quality gates cho repo này

| Gate | Lệnh / nguồn | Điều kiện |
|---|---|---|
| Requirements | `requirements.json` ↔ test/task trace | 100% requirement có ít nhất 1 test hoặc bằng chứng |
| Build | `npm run build` | thành công |
| Lint | `npm run lint` | không lỗi mới |
| Typecheck | `npm run typecheck` | pass |
| Unit | `npm test -- --run` | pass |
| E2E | `npm run test:e2e` (test liên quan, hoặc toàn bộ khi đổi hành trình chính) | pass |
| Content | skill `content-review` + `content-quality.md` | không finding P0/P1; mọi chỗ sửa nội dung có người duyệt |
| Security | `npm audit --omit=dev`, quét secret, kiểm không có tracker/mạng ngoài | không Critical/High chưa xử lý |
| Code review | Reviewer độc lập | không blocker |
| Design audit | Design Auditor so với design system và ảnh `.stitch/exports` | không vi phạm UI nghiêm trọng |
| Scope | diff so với allowlist | không file ngoài allowlist |

Phân loại: P0 (bảo mật, mất dữ liệu tiến bộ của trẻ, nội dung dạy sai) chặn ngay. P1 (sai chức năng, thiếu requirement) chặn delivery. P2 sửa theo scope, ngoài scope thì cần duyệt.
Điểm AI chỉ là tín hiệu phụ, không phải điều kiện merge. `npm audit` cần mạng nên gate Security chạy ở chế độ cho phép người dùng cho phép từng lần (tuân thủ rule "không kết nối dịch vụ ngoài").

## 7. Bounded autonomy (mặc định, chỉnh trong `policies/budgets.yaml`)

| Giới hạn | Mặc định |
|---|---|
| Retry cùng một lỗi | 3 |
| Vòng remediation tổng | 3 |
| Thời gian mỗi stage tự động | 30 phút |
| Lượt gọi agent mỗi run | 40 |
| Lỗi hạ tầng (timeout/crash) | ghi log, retry 1 lần, sau đó BLOCKED |

Vượt ngưỡng thì BLOCKED kèm báo cáo, không tự tăng hạn mức.

## 8. Cấu trúc thư mục

```
.ai/
├── agents/        product-analyst, architect, frontend-developer, qa-engineer,
│                  code-reviewer, design-auditor, content-reviewer (.md, mỗi file có contract)
├── workflows/     feature-development.yaml  (Phase 1); bug-fix.yaml (sau)
├── policies/      approval-policy.yaml, quality-gates.yaml, scope-control.yaml, budgets.yaml
├── schemas/       requirements, plan, task, qa-report, approval, audit-event (.schema.json)
├── templates/     implementation-plan.md, approval-package.md, remediation-plan.md, pr-summary.md
└── runs/          <run-id>/ (state.json, audit.jsonl, artifacts/, approvals/)   ← gitignore phần log lớn
tools/orchestrator/   CLI TypeScript: state machine, guards, worktree, gate runner, adapter
tests/unit/orchestrator/   test state machine, guard, hash approval
```

Tuân thủ `structure.md`: `src/` và `tests/` hiện có không đổi. `tools/` là thư mục mới, cần bạn đồng ý (D5).
Thêm `.ai/` mà không xóa `.kiro/`. Steering `agent-workflow.md` hiện có vẫn là lớp chỉ dẫn cho phiên Kiro thường. Khi orchestrator đi vào hoạt động thì steering trỏ sang `.ai/` là nguồn chính.

Contract agent mẫu (frontend-developer):

```yaml
agent: frontend-developer
inputs: [approved_plan(hash), acceptance_criteria, repo_context]
permissions: { read: true, write: allowlist_from_plan, run: [lint, typecheck, test],
               commit: false, push: false, merge: false, deploy: false, network: false }
outputs: [changed_files, implementation_report, test_results]
constraints: [follow_structure_md, no_scope_expansion, no_content_change_without_approval]
```

## 9. Lộ trình

| Phase | Nội dung | Tiêu chí xong |
|---|---|---|
| 1 Foundation | schemas, state machine + guards, audit log, worktree manager, approval CLI (`approve/reject/request-changes`), gate runner | test unit chứng minh: không nhảy state trái phép, approve sai hash bị từ chối, resume sau khi dừng giữa chừng |
| 2 Dev automation | adapter Kiro, Product/Architect/Dev/QA/Reviewer agents, chạy 1 feature nhỏ từ đầu đến `READY_TO_MERGE` | 1 run end-to-end có audit đầy đủ |
| 3 QA intelligence | requirement coverage auditor, sinh Playwright test, design audit, remediation loop | coverage tự tính, loop dừng đúng ngân sách |
| 4 Delivery | PR draft, release notes, thống kê workflow. Deploy chỉ khi bạn mở rộng phạm vi | |

Rủi ro chính: agent sinh requirements và plan sai ngay từ đầu, người duyệt chỉ lướt. Giảm bằng approval package có coverage và danh sách "ngoài phạm vi", không bằng thêm agent.

## 10. Việc cần bạn xác nhận

1. D1 đến D4 ở mục 1.
2. D5: cho phép thêm `tools/orchestrator/` và `.ai/`.
3. Có đổi tên "English Garden" trong `product.md` và README thành "English for Tom" không.
4. Có coi Kiro là executor Phase 1 không (khuyến nghị có, vì bạn đang chạy trong Kiro).


## 11. Bổ sung: thiết kế UI/UX bằng Stitch (v0.3, theo yêu cầu người dùng 15/11/2026)

- Agent `ui-designer` dùng Google Stitch (MCP) để tạo UI/UX cho feature có giao diện. Luôn tạo **ít nhất 2 phương án khác nhau**; người dùng chọn ở **Checkpoint D** (checkpoint số 5 trong mã, diễn ra trước plan).
- `requirements.json` có trường bắt buộc `has_ui`. Nếu `false` mà sau đó code sửa `src/app/` hoặc `src/components/`, run bị BLOCKED ("chưa qua bước thiết kế"). Cờ này hiện trong package checkpoint #1 để người dùng kiểm.
- Orchestrator kiểm bằng file thật, không tin lời agent: tối thiểu 2 phương án, id không trùng, mọi ảnh xem trước tồn tại trong `artifacts/designs/`, hai phương án không có ảnh trùng nhau. Không kiểm được ảnh có thật sự do Stitch sinh hay có đẹp không.
- Lựa chọn ghi vào `selected-design.json` và approval record (`selected_design`). Plan phải có `design_ref` khớp; frontend-developer và design-auditor so với phương án đã chọn.
- Ngoại lệ phạm vi: dự án vốn cấm dịch vụ ngoài; việc dùng Stitch cho thiết kế được người dùng cho phép và ghi ở `tech.md`. Contract chỉ cấp `mcp_tools: ["stitch"]`, không cấp mạng nói chung. Quyền này do executor (Kiro) áp dụng, orchestrator không cưỡng chế được.

## 12. Bổ sung: gán model cho agent (v0.4)

- `.ai/policies/models.json`: mỗi agent có một tier (`deep`/`standard`/`fast`), mỗi tier trỏ tới tên model. Mặc định mọi tier là `auto` vì chưa biết người dùng có những model nào.
- Đây là khuyến nghị: orchestrator không gọi model nên không ép được. `next` in model khuyến nghị; `next --model <tên>` ghi model thực dùng vào audit (`agent_call`).
- Cảnh báo (không chặn) khi reviewer dùng cùng model với bước implement. Chỉ biết model do người dùng khai.
- Ép model thật cần adapter tự gọi agent (Phase 2, chưa làm).
## 13. Bổ sung: team autopilot, song song, phát hành (v0.5, theo yêu cầu người dùng 23/11/2026)
- **Conductor**: skill `team-conductor` + steering `team-autopilot` cho Kiro tự chạy vòng `advance` → `next --json` → giao sub-agent, chỉ dừng ở cổng của người. Orchestrator vẫn không gọi agent; "tự động" nằm ở executor (Kiro).
- **Cổng người**: 5 thiết kế, 1 plan, 4 kiểm tra kết quả, 6 chấp nhận phát hành. Cổng 2 (nội dung học/schema/dependency) và 3 (finding ngoài scope) giữ lại vì `agent-workflow.md` bắt buộc dừng hỏi ở các trường hợp đó; chúng chỉ xuất hiện có điều kiện.
- **Giai đoạn phát hành**: sau cổng 4 vào `RELEASING` (agent `release-manager`, chỉ ghi `release.json` + `release-notes.md`), rồi `WAITING_RELEASE_ACCEPT` (cổng 6) → `READY_TO_MERGE`. Phát hành chỉ là chuẩn bị local; merge và deploy vẫn do người. Loại bỏ: để release-manager sửa CHANGELOG/package.json trong repo (cần mở rộng scope, đụng dependency flag).
- **Song song**: task trong plan có `wave` và `files`. Cùng wave chạy đồng thời bằng sub-agent; orchestrator từ chối plan có task cùng wave trùng file hoặc thiếu `files`. Reviewer luôn song song, mỗi người một sub-agent mới (giải quyết "phiên riêng"). Giới hạn: đây chỉ ngăn xung đột file khai báo; không phát hiện phụ thuộc ngầm giữa các task.
- **Chặn agent tự duyệt**: hook `.kiro/hooks/human-only-gates.json` hỏi người dùng trước các lệnh `approve|request-changes|reject|confirm-merged|resume|cancel`. Chỉ là rào chắn ở Kiro, không phải cưỡng chế của orchestrator.
- **Không đổi**: schema localStorage, dependency, `next.config.mjs`, workflow CI.
- **Đồng hồ stage (v0.5.1, 24/11/2026)**: giới hạn `max_stage_minutes` chỉ áp cho stage orchestrator tự chạy (CREATED, PREPARING, IMPLEMENTATION_CHECK, TESTING, TRIAGE). Stage chờ agent không tính giờ, vì đồng hồ cũ đếm cả lúc sub-agent làm và lúc chờ người trả lời, làm run G1 bị BLOCKED 3 lần không có lỗi thật. Các stage đó vẫn bị giới hạn bởi `max_agent_calls_per_run` và `max_retries_same_error`; mỗi gate vẫn có timeout riêng. Loại bỏ: tạm dừng đồng hồ khi chờ người (cần trạng thái "đang chờ" riêng, phức tạp hơn mà không thêm an toàn).
