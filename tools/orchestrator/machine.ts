// State machine thuần (không I/O). Bảng transition theo design.md mục 4.

export type State =
  | "CREATED"
  | "ANALYZING"
  | "DESIGNING"
  | "WAITING_DESIGN_SELECTION"
  | "PLANNING"
  | "WAITING_PLAN_APPROVAL"
  | "PREPARING"
  | "IMPLEMENTING"
  | "IMPLEMENTATION_CHECK"
  | "WAITING_IMPL_REVIEW"
  | "TESTING"
  | "REVIEWING"
  | "TRIAGE"
  | "WAITING_REMEDIATION_APPROVAL"
  | "REMEDIATING"
  | "WAITING_FINAL_APPROVAL"
  | "RELEASING"
  | "WAITING_RELEASE_ACCEPT"
  | "READY_TO_MERGE"
  | "COMPLETED"
  | "BLOCKED"
  | "FAILED"
  | "CANCELLED";

export const TERMINAL_STATES: readonly State[] = [
  "COMPLETED",
  "FAILED",
  "CANCELLED",
];

export type Decision = "approve" | "reject" | "request_changes";

export interface ApprovalFact {
  checkpoint: 1 | 2 | 3 | 4 | 5 | 6;
  decision: Decision;
  artifactSha256: string;
  feedback?: string;
}

export interface Findings {
  /** Số finding P0/P1/P2 chưa xử lý. */
  openP0: number;
  openP1: number;
  openP2: number;
  /** Tất cả finding chưa xử lý nằm trong scope đã duyệt. */
  allInScope: boolean;
}

/** Dữ kiện do orchestrator đo được; guard chỉ đọc, không do agent tự báo. */
export interface Facts {
  requirementsValid?: boolean;
  /** requirements.json khai báo feature có thay đổi giao diện. */
  requirementsHasUi?: boolean;
  /** designs.json hợp lệ: ít nhất 2 phương án khác nhau, có ảnh xem trước. */
  designsValid?: boolean;
  /** Phương án thiết kế người dùng chọn có nằm trong designs.json. */
  designSelectionValid?: boolean;
  /** release.json hợp lệ, khớp commit, có release-notes.md. */
  releaseValid?: boolean;
  planValid?: boolean;
  planCoversAllRequirements?: boolean;
  /** sha256 hiện tại của artifact đang chờ duyệt. */
  currentArtifactSha256?: string;
  approval?: ApprovalFact;
  baselineGreen?: boolean;
  worktreeClean?: boolean;
  diffInScope?: boolean;
  quickGatesGreen?: boolean;
  touchesLearningContent?: boolean;
  changesStorageSchema?: boolean;
  changesDependencies?: boolean;
  requiredGatesGreen?: boolean;
  reviewBlockers?: number;
  findings?: Findings;
  prMerged?: boolean;
  /** Người dùng chủ động yêu cầu (resume/cancel). */
  humanAction?: "resume" | "cancel";
  /** Lý do cho BLOCKED/FAILED. */
  reason?: string;
  maxRemediationRounds?: number;
}

export interface RunState {
  version: 1;
  runId: string;
  taskId: string;
  state: State;
  /** State trước khi bị BLOCKED, để resume. */
  blockedFrom?: State;
  blockedReason?: string;
  remediationRounds: number;
  /** Bộ đếm ngân sách (budget.ts). */
  counters?: { agentCalls: number; retries: Record<string, number> };
  /** Thời điểm vào state hiện tại (dùng cho giới hạn thời gian mỗi stage). */
  updatedAt: string;
}

export type Guard = (run: RunState, facts: Facts) => string | null;

interface Transition {
  from: State;
  to: State;
  guard: Guard;
  /** Mô tả ngắn cho audit. */
  label: string;
}

// ---- Guard builders ----

const need =
  (cond: (r: RunState, f: Facts) => boolean, msg: string): Guard =>
  (r, f) =>
    cond(r, f) ? null : msg;

const all =
  (...guards: Guard[]): Guard =>
  (r, f) => {
    for (const g of guards) {
      const err = g(r, f);
      if (err) return err;
    }
    return null;
  };

export function needsImplementationReview(f: Facts): boolean {
  return Boolean(
    f.touchesLearningContent || f.changesStorageSchema || f.changesDependencies
  );
}

/** Approval hợp lệ: đúng checkpoint, đúng quyết định, đúng hash artifact hiện tại. */
const approval = (
  checkpoint: 1 | 2 | 3 | 4 | 5 | 6,
  decision: Decision
): Guard =>
  all(
    need((_, f) => f.approval !== undefined, "chưa có quyết định duyệt"),
    need(
      (_, f) => f.approval?.checkpoint === checkpoint,
      `quyết định không thuộc checkpoint ${checkpoint}`
    ),
    need(
      (_, f) => f.approval?.decision === decision,
      `quyết định phải là ${decision}`
    ),
    need(
      (_, f) =>
        !!f.currentArtifactSha256 &&
        f.approval?.artifactSha256 === f.currentArtifactSha256,
      "hash artifact lệch so với bản đã duyệt"
    ),
    decision === "approve"
      ? () => null
      : need(
          (_, f) => !!f.approval?.feedback && f.approval.feedback.trim() !== "",
          "reject/request_changes bắt buộc có feedback"
        )
  );

const noOpenBlockers = need(
  (_, f) => (f.findings?.openP0 ?? 0) === 0 && (f.findings?.openP1 ?? 0) === 0,
  "còn finding P0/P1 chưa xử lý"
);

const hasOpenFindings = need(
  (_, f) =>
    (f.findings?.openP0 ?? 0) +
      (f.findings?.openP1 ?? 0) +
      (f.findings?.openP2 ?? 0) >
    0,
  "không có finding nào cần triage"
);

const remediationBudget = need(
  (r, f) => r.remediationRounds < (f.maxRemediationRounds ?? 3),
  "vượt số vòng remediation tối đa"
);

// ---- Bảng transition ----

const T = (from: State, to: State, label: string, guard: Guard): Transition => ({
  from,
  to,
  label,
  guard,
});

export const TRANSITIONS: readonly Transition[] = [
  T("CREATED", "ANALYZING", "bắt đầu phân tích", () => null),
  T(
    "ANALYZING",
    "PLANNING",
    "requirements hợp lệ, không đổi giao diện",
    all(
      need((_, f) => f.requirementsValid === true, "requirements.json không hợp lệ"),
      need((_, f) => f.requirementsHasUi === false, "feature có đổi giao diện, phải qua thiết kế")
    )
  ),
  T(
    "ANALYZING",
    "DESIGNING",
    "requirements hợp lệ, có đổi giao diện",
    all(
      need((_, f) => f.requirementsValid === true, "requirements.json không hợp lệ"),
      need((_, f) => f.requirementsHasUi === true, "feature không đổi giao diện")
    )
  ),
  T(
    "DESIGNING",
    "WAITING_DESIGN_SELECTION",
    "có ít nhất 2 phương án thiết kế khác nhau",
    need((_, f) => f.designsValid === true, "designs.json chưa hợp lệ (cần >= 2 phương án khác nhau)")
  ),
  T(
    "WAITING_DESIGN_SELECTION",
    "PLANNING",
    "người dùng chọn một phương án thiết kế",
    all(
      approval(5, "approve"),
      need((_, f) => f.designSelectionValid === true, "phương án được chọn không có trong designs.json")
    )
  ),
  T(
    "WAITING_DESIGN_SELECTION",
    "DESIGNING",
    "yêu cầu thiết kế lại",
    approval(5, "request_changes")
  ),
  T(
    "WAITING_DESIGN_SELECTION",
    "CANCELLED",
    "từ chối thiết kế",
    approval(5, "reject")
  ),
  T(
    "PLANNING",
    "WAITING_PLAN_APPROVAL",
    "plan hợp lệ và phủ 100% requirement",
    all(
      need((_, f) => f.planValid === true, "plan.json không hợp lệ"),
      need(
        (_, f) => f.planCoversAllRequirements === true,
        "plan chưa phủ hết requirement"
      )
    )
  ),
  T("WAITING_PLAN_APPROVAL", "PREPARING", "duyệt plan", approval(1, "approve")),
  T(
    "WAITING_PLAN_APPROVAL",
    "PLANNING",
    "yêu cầu sửa plan",
    approval(1, "request_changes")
  ),
  T("WAITING_PLAN_APPROVAL", "CANCELLED", "từ chối plan", approval(1, "reject")),
  T(
    "PREPARING",
    "IMPLEMENTING",
    "worktree sạch, baseline xanh",
    all(
      need((_, f) => f.worktreeClean === true, "working tree không sạch"),
      need((_, f) => f.baselineGreen === true, "baseline build/test đỏ")
    )
  ),
  T(
    "IMPLEMENTING",
    "IMPLEMENTATION_CHECK",
    "diff trong scope, lint/typecheck/unit xanh",
    all(
      need((_, f) => f.diffInScope === true, "diff có file ngoài scope"),
      need((_, f) => f.quickGatesGreen === true, "lint/typecheck/unit chưa xanh")
    )
  ),
  T(
    "IMPLEMENTATION_CHECK",
    "TESTING",
    "không cần duyệt implementation",
    need((_, f) => !needsImplementationReview(f), "cần duyệt implementation")
  ),
  T(
    "IMPLEMENTATION_CHECK",
    "WAITING_IMPL_REVIEW",
    "cần duyệt implementation",
    need((_, f) => needsImplementationReview(f), "không cần duyệt implementation")
  ),
  T(
    "WAITING_IMPL_REVIEW",
    "TESTING",
    "duyệt implementation",
    approval(2, "approve")
  ),
  T(
    "WAITING_IMPL_REVIEW",
    "IMPLEMENTING",
    "yêu cầu sửa implementation",
    approval(2, "request_changes")
  ),
  T(
    "WAITING_IMPL_REVIEW",
    "CANCELLED",
    "từ chối implementation",
    approval(2, "reject")
  ),
  T(
    "TESTING",
    "REVIEWING",
    "mọi gate bắt buộc xanh",
    need((_, f) => f.requiredGatesGreen === true, "gate bắt buộc chưa xanh")
  ),
  T("TESTING", "TRIAGE", "gate đỏ, cần phân loại", hasOpenFindings),
  T(
    "REVIEWING",
    "WAITING_FINAL_APPROVAL",
    "review không blocker",
    all(
      need((_, f) => (f.reviewBlockers ?? 0) === 0, "reviewer còn blocker"),
      noOpenBlockers
    )
  ),
  T("REVIEWING", "TRIAGE", "review có finding", hasOpenFindings),
  T(
    "TRIAGE",
    "REMEDIATING",
    "finding trong scope",
    all(
      need((_, f) => f.findings?.allInScope === true, "có finding ngoài scope"),
      remediationBudget
    )
  ),
  T(
    "TRIAGE",
    "WAITING_REMEDIATION_APPROVAL",
    "finding ngoài scope, cần duyệt",
    need((_, f) => f.findings?.allInScope === false, "finding đều trong scope")
  ),
  T(
    "WAITING_REMEDIATION_APPROVAL",
    "REMEDIATING",
    "duyệt remediation",
    all(approval(3, "approve"), remediationBudget)
  ),
  T(
    "WAITING_REMEDIATION_APPROVAL",
    "TRIAGE",
    "yêu cầu sửa kế hoạch remediation",
    approval(3, "request_changes")
  ),
  T(
    "WAITING_REMEDIATION_APPROVAL",
    "REVIEWING",
    "từ chối remediation, ghi nhận known issue (chỉ khi không còn P0/P1)",
    all(approval(3, "reject"), noOpenBlockers)
  ),
  T("REMEDIATING", "TESTING", "chạy lại gate sau khi sửa", () => null),
  T(
    "WAITING_FINAL_APPROVAL",
    "RELEASING",
    "duyệt cuối, sang chuẩn bị phát hành",
    all(approval(4, "approve"), noOpenBlockers)
  ),
  T(
    "RELEASING",
    "WAITING_RELEASE_ACCEPT",
    "release notes hợp lệ, trình duyệt phát hành",
    need((_, f) => f.releaseValid === true, "release.json hoặc release-notes.md chưa hợp lệ")
  ),
  T(
    "WAITING_RELEASE_ACCEPT",
    "READY_TO_MERGE",
    "chấp nhận phát hành",
    all(approval(6, "approve"), noOpenBlockers)
  ),
  T(
    "WAITING_RELEASE_ACCEPT",
    "RELEASING",
    "yêu cầu sửa release notes",
    approval(6, "request_changes")
  ),
  T(
    "WAITING_RELEASE_ACCEPT",
    "CANCELLED",
    "từ chối phát hành",
    approval(6, "reject")
  ),
  T(
    "WAITING_FINAL_APPROVAL",
    "REMEDIATING",
    "yêu cầu sửa sau review cuối",
    all(approval(4, "request_changes"), remediationBudget)
  ),
  T(
    "WAITING_FINAL_APPROVAL",
    "CANCELLED",
    "từ chối bản giao",
    approval(4, "reject")
  ),
  T(
    "READY_TO_MERGE",
    "COMPLETED",
    "PR đã được người merge",
    need((_, f) => f.prMerged === true, "PR chưa được merge")
  ),
  T(
    "BLOCKED",
    "CANCELLED",
    "người dùng hủy run bị chặn",
    need((_, f) => f.humanAction === "cancel", "chỉ người dùng mới hủy")
  ),
];

const ACTIVE_STATES: readonly State[] = [
  "CREATED",
  "ANALYZING",
  "DESIGNING",
  "WAITING_DESIGN_SELECTION",
  "PLANNING",
  "WAITING_PLAN_APPROVAL",
  "PREPARING",
  "IMPLEMENTING",
  "IMPLEMENTATION_CHECK",
  "WAITING_IMPL_REVIEW",
  "TESTING",
  "REVIEWING",
  "TRIAGE",
  "WAITING_REMEDIATION_APPROVAL",
  "REMEDIATING",
  "WAITING_FINAL_APPROVAL",
  "RELEASING",
  "WAITING_RELEASE_ACCEPT",
  "READY_TO_MERGE",
];

export interface AuditDraft {
  type: "transition" | "transition_rejected";
  from: State;
  to: State;
  reason?: string;
}

export type TransitionResult =
  | { ok: true; run: RunState; audit: AuditDraft }
  | { ok: false; run: RunState; audit: AuditDraft; reason: string };

export function createRun(runId: string, taskId: string, now: string): RunState {
  return {
    version: 1,
    runId,
    taskId,
    state: "CREATED",
    remediationRounds: 0,
    counters: { agentCalls: 0, retries: {} },
    updatedAt: now,
  };
}

function reject(run: RunState, to: State, reason: string): TransitionResult {
  return {
    ok: false,
    run,
    reason,
    audit: { type: "transition_rejected", from: run.state, to, reason },
  };
}

/**
 * Thử chuyển run sang `to`. Hàm thuần: không đổi `run` đầu vào.
 * Từ chối thì giữ nguyên state và trả audit nêu lý do (R1.2).
 */
export function applyTransition(
  run: RunState,
  to: State,
  facts: Facts,
  now: string
): TransitionResult {
  if (TERMINAL_STATES.includes(run.state)) {
    return reject(run, to, `run đã kết thúc (${run.state})`);
  }

  // Chuyển sang BLOCKED/FAILED: bất kỳ state đang hoạt động, bắt buộc có lý do.
  if (to === "BLOCKED" || to === "FAILED") {
    if (run.state === "BLOCKED" && to === "BLOCKED") {
      return reject(run, to, "run đã BLOCKED");
    }
    if (run.state === "BLOCKED") {
      return reject(run, to, "run đang BLOCKED, chỉ resume hoặc hủy");
    }
    const reason = facts.reason?.trim();
    if (!reason) return reject(run, to, `${to} bắt buộc có lý do`);
    return {
      ok: true,
      run: {
        ...run,
        state: to,
        blockedFrom: to === "BLOCKED" ? run.state : undefined,
        blockedReason: reason,
        updatedAt: now,
      },
      audit: { type: "transition", from: run.state, to, reason },
    };
  }

  // Hủy chủ động: chỉ người dùng, từ bất kỳ state đang hoạt động.
  if (to === "CANCELLED" && facts.humanAction === "cancel" && isActive(run.state)) {
    return {
      ok: true,
      run: { ...run, state: to, blockedFrom: undefined, updatedAt: now },
      audit: { type: "transition", from: run.state, to, reason: "người dùng hủy run" },
    };
  }

  // Resume: chỉ người dùng, quay về đúng state trước khi bị chặn.
  if (run.state === "BLOCKED" && to !== "CANCELLED") {
    if (facts.humanAction !== "resume") {
      return reject(run, to, "chỉ người dùng mới resume run BLOCKED");
    }
    if (!run.blockedFrom || to !== run.blockedFrom) {
      return reject(
        run,
        to,
        `chỉ được resume về ${run.blockedFrom ?? "(không rõ)"}`
      );
    }
    return {
      ok: true,
      run: {
        ...run,
        state: to,
        blockedFrom: undefined,
        blockedReason: undefined,
        updatedAt: now,
      },
      audit: { type: "transition", from: "BLOCKED", to, reason: "resume" },
    };
  }

  const candidates = TRANSITIONS.filter(
    (t) => t.from === run.state && t.to === to
  );
  if (candidates.length === 0) {
    return reject(run, to, `không có transition ${run.state} → ${to}`);
  }

  const failures: string[] = [];
  for (const t of candidates) {
    const err = t.guard(run, facts);
    if (err === null) {
      return {
        ok: true,
        run: {
          ...run,
          state: to,
          remediationRounds:
            to === "REMEDIATING"
              ? run.remediationRounds + 1
              : run.remediationRounds,
          blockedFrom: undefined,
          blockedReason: undefined,
          updatedAt: now,
        },
        audit: { type: "transition", from: run.state, to, reason: t.label },
      };
    }
    failures.push(err);
  }
  return reject(run, to, failures.join("; "));
}

export function isActive(state: State): boolean {
  return ACTIVE_STATES.includes(state);
}
