// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  applyTransition,
  createRun,
  TRANSITIONS,
  type Facts,
  type RunState,
  type State,
} from "../../../tools/orchestrator/machine";

const NOW = "2026-11-15T00:00:00.000Z";
const SHA = "a".repeat(64);

const ALL_STATES: State[] = [
  "CREATED", "ANALYZING", "DESIGNING", "WAITING_DESIGN_SELECTION", "PLANNING", "WAITING_PLAN_APPROVAL", "PREPARING",
  "IMPLEMENTING", "IMPLEMENTATION_CHECK", "WAITING_IMPL_REVIEW", "TESTING",
  "REVIEWING", "TRIAGE", "WAITING_REMEDIATION_APPROVAL", "REMEDIATING",
  "WAITING_FINAL_APPROVAL", "RELEASING", "WAITING_RELEASE_ACCEPT", "READY_TO_MERGE", "COMPLETED", "BLOCKED",
  "FAILED", "CANCELLED",
];

const at = (state: State, extra: Partial<RunState> = {}): RunState => ({
  ...createRun("r1", "t1", NOW),
  state,
  ...extra,
});

const approve = (checkpoint: 1 | 2 | 3 | 4 | 5 | 6, decision: "approve" | "reject" | "request_changes" = "approve", feedback?: string): Facts => ({
  currentArtifactSha256: SHA,
  approval: { checkpoint, decision, artifactSha256: SHA, feedback },
});

const cleanFindings = { openP0: 0, openP1: 0, openP2: 0, allInScope: true };

function step(run: RunState, to: State, facts: Facts): RunState {
  const r = applyTransition(run, to, facts, NOW);
  if (!r.ok) throw new Error(`${run.state} → ${to}: ${r.reason}`);
  return r.run;
}

describe("state machine: đường đi hợp lệ", () => {
  it("đi hết từ CREATED đến COMPLETED, không cần duyệt implementation khi không đổi nội dung/schema/dependency", () => {
    let r = createRun("r1", "t1", NOW);
    r = step(r, "ANALYZING", {});
    r = step(r, "PLANNING", { requirementsValid: true, requirementsHasUi: false });
    r = step(r, "WAITING_PLAN_APPROVAL", { planValid: true, planCoversAllRequirements: true });
    r = step(r, "PREPARING", approve(1));
    r = step(r, "IMPLEMENTING", { worktreeClean: true, baselineGreen: true });
    r = step(r, "IMPLEMENTATION_CHECK", { diffInScope: true, quickGatesGreen: true });
    r = step(r, "TESTING", {});
    r = step(r, "REVIEWING", { requiredGatesGreen: true });
    r = step(r, "WAITING_FINAL_APPROVAL", { reviewBlockers: 0, findings: cleanFindings });
    r = step(r, "RELEASING", { ...approve(4), findings: cleanFindings });
    r = step(r, "WAITING_RELEASE_ACCEPT", { releaseValid: true });
    r = step(r, "READY_TO_MERGE", { ...approve(6), findings: cleanFindings });
    r = step(r, "COMPLETED", { prMerged: true });
    expect(r.state).toBe("COMPLETED");
  });

  it("đổi nội dung học bắt buộc qua checkpoint #2", () => {
    const run = at("IMPLEMENTATION_CHECK");
    const facts: Facts = { touchesLearningContent: true };
    expect(applyTransition(run, "TESTING", facts, NOW).ok).toBe(false);
    expect(applyTransition(run, "WAITING_IMPL_REVIEW", facts, NOW).ok).toBe(true);
  });

  it("vòng remediation: TESTING → TRIAGE → REMEDIATING → TESTING", () => {
    const findings = { openP0: 0, openP1: 1, openP2: 0, allInScope: true };
    let r = at("TESTING");
    r = step(r, "TRIAGE", { findings });
    r = step(r, "REMEDIATING", { findings });
    expect(r.remediationRounds).toBe(1);
    r = step(r, "TESTING", {});
    expect(r.state).toBe("TESTING");
  });

  it("finding ngoài scope phải chờ duyệt remediation", () => {
    const findings = { openP0: 0, openP1: 0, openP2: 1, allInScope: false };
    const run = at("TRIAGE");
    expect(applyTransition(run, "REMEDIATING", { findings }, NOW).ok).toBe(false);
    expect(applyTransition(run, "WAITING_REMEDIATION_APPROVAL", { findings }, NOW).ok).toBe(true);
  });

  it("request_changes ở checkpoint #1 quay lại PLANNING; reject thì CANCELLED", () => {
    const run = at("WAITING_PLAN_APPROVAL");
    expect(step(run, "PLANNING", approve(1, "request_changes", "thiếu edge case")).state).toBe("PLANNING");
    expect(step(run, "CANCELLED", approve(1, "reject", "sai hướng")).state).toBe("CANCELLED");
  });
});

describe("state machine: thiết kế UI", () => {
  it("has_ui=true bắt buộc qua DESIGNING; has_ui=false bỏ qua", () => {
    const run = at("ANALYZING");
    expect(applyTransition(run, "PLANNING", { requirementsValid: true, requirementsHasUi: true }, NOW).ok).toBe(false);
    expect(applyTransition(run, "DESIGNING", { requirementsValid: true, requirementsHasUi: false }, NOW).ok).toBe(false);
    expect(applyTransition(run, "DESIGNING", { requirementsValid: true, requirementsHasUi: true }, NOW).ok).toBe(true);
    expect(applyTransition(run, "PLANNING", { requirementsValid: true, requirementsHasUi: false }, NOW).ok).toBe(true);
    // thiếu thông tin has_ui thì không đi đâu cả
    expect(applyTransition(run, "PLANNING", { requirementsValid: true }, NOW).ok).toBe(false);
    expect(applyTransition(run, "DESIGNING", { requirementsValid: true }, NOW).ok).toBe(false);
  });

  it("không có thiết kế hợp lệ thì không vào checkpoint D", () => {
    expect(applyTransition(at("DESIGNING"), "WAITING_DESIGN_SELECTION", {}, NOW).ok).toBe(false);
    expect(applyTransition(at("DESIGNING"), "WAITING_DESIGN_SELECTION", { designsValid: true }, NOW).ok).toBe(true);
  });

  it("checkpoint D: approve cần lựa chọn hợp lệ; từ chối hoặc yêu cầu lại đúng đích", () => {
    const run = at("WAITING_DESIGN_SELECTION");
    expect(applyTransition(run, "PLANNING", approve(5), NOW).ok).toBe(false);
    expect(applyTransition(run, "PLANNING", { ...approve(5), designSelectionValid: true }, NOW).ok).toBe(true);
    expect(applyTransition(run, "PLANNING", { ...approve(1), designSelectionValid: true }, NOW).ok).toBe(false);
    expect(applyTransition(run, "DESIGNING", approve(5, "request_changes", "đổi bố cục"), NOW).ok).toBe(true);
    expect(applyTransition(run, "CANCELLED", approve(5, "reject", "không hợp"), NOW).ok).toBe(true);
    expect(applyTransition(run, "DESIGNING", approve(5, "request_changes"), NOW).ok).toBe(false);
  });
});

describe("state machine: bảo vệ", () => {
  it("từ chối mọi transition không có trong bảng và giữ nguyên state", () => {
    const allowed = new Set(TRANSITIONS.map((t) => `${t.from}>${t.to}`));
    for (const from of ALL_STATES) {
      for (const to of ALL_STATES) {
        if (allowed.has(`${from}>${to}`)) continue;
        const run = at(from, from === "BLOCKED" ? { blockedFrom: "TESTING" } : {});
        const r = applyTransition(run, to, { reason: "x" }, NOW);
        // Ngoại lệ hợp lệ duy nhất ngoài bảng: sang BLOCKED/FAILED từ state đang hoạt động.
        const toBlockOrFail = (to === "BLOCKED" || to === "FAILED") &&
          !["COMPLETED", "FAILED", "CANCELLED", "BLOCKED"].includes(from);
        if (toBlockOrFail) continue;
        expect(r.ok, `${from} → ${to}`).toBe(false);
        expect(r.run.state).toBe(from);
        expect(r.audit.type).toBe("transition_rejected");
      }
    }
  });

  it("không tới COMPLETED nếu chưa qua READY_TO_MERGE", () => {
    for (const from of ALL_STATES) {
      if (from === "READY_TO_MERGE") continue;
      const r = applyTransition(at(from), "COMPLETED", { prMerged: true, humanAction: "resume" }, NOW);
      expect(r.ok, from).toBe(false);
    }
  });

  it("không bỏ qua phát hành: cp4 không đi thẳng READY_TO_MERGE, RELEASING cần release hợp lệ", () => {
    expect(applyTransition(at("WAITING_FINAL_APPROVAL"), "READY_TO_MERGE", { ...approve(4), findings: cleanFindings }, NOW).ok).toBe(false);
    expect(applyTransition(at("RELEASING"), "WAITING_RELEASE_ACCEPT", {}, NOW).ok).toBe(false);
    expect(applyTransition(at("WAITING_RELEASE_ACCEPT"), "READY_TO_MERGE", { ...approve(4), findings: cleanFindings }, NOW).ok).toBe(false);
  });
  it("READY_TO_MERGE chưa merge thì không COMPLETED", () => {
    expect(applyTransition(at("READY_TO_MERGE"), "COMPLETED", {}, NOW).ok).toBe(false);
  });

  it("approve với hash lệch bị từ chối", () => {
    const facts: Facts = {
      currentArtifactSha256: SHA,
      approval: { checkpoint: 1, decision: "approve", artifactSha256: "b".repeat(64) },
    };
    const r = applyTransition(at("WAITING_PLAN_APPROVAL"), "PREPARING", facts, NOW);
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.reason).toMatch(/hash/);
  });

  it("approve ở sai checkpoint bị từ chối", () => {
    expect(applyTransition(at("WAITING_PLAN_APPROVAL"), "PREPARING", approve(2), NOW).ok).toBe(false);
  });

  it("không có quyết định thì không qua checkpoint", () => {
    expect(applyTransition(at("WAITING_PLAN_APPROVAL"), "PREPARING", {}, NOW).ok).toBe(false);
  });

  it("reject/request_changes thiếu feedback bị từ chối", () => {
    const run = at("WAITING_PLAN_APPROVAL");
    expect(applyTransition(run, "PLANNING", approve(1, "request_changes"), NOW).ok).toBe(false);
    expect(applyTransition(run, "CANCELLED", approve(1, "reject", "   "), NOW).ok).toBe(false);
  });

  it("P0/P1 chưa xử lý chặn WAITING_FINAL_APPROVAL và READY_TO_MERGE", () => {
    const bad = { openP0: 0, openP1: 1, openP2: 0, allInScope: true };
    expect(applyTransition(at("REVIEWING"), "WAITING_FINAL_APPROVAL", { reviewBlockers: 0, findings: bad }, NOW).ok).toBe(false);
    expect(applyTransition(at("WAITING_FINAL_APPROVAL"), "RELEASING", { ...approve(4), findings: bad }, NOW).ok).toBe(false);
    expect(applyTransition(at("WAITING_RELEASE_ACCEPT"), "READY_TO_MERGE", { ...approve(6), findings: bad }, NOW).ok).toBe(false);
  });

  it("gate đỏ chặn TESTING → REVIEWING", () => {
    expect(applyTransition(at("TESTING"), "REVIEWING", { requiredGatesGreen: false }, NOW).ok).toBe(false);
  });

  it("plan chưa phủ hết requirement thì không vào checkpoint #1", () => {
    expect(applyTransition(at("PLANNING"), "WAITING_PLAN_APPROVAL", { planValid: true, planCoversAllRequirements: false }, NOW).ok).toBe(false);
  });

  it("baseline đỏ hoặc working tree bẩn chặn IMPLEMENTING", () => {
    const run = at("PREPARING");
    expect(applyTransition(run, "IMPLEMENTING", { worktreeClean: true, baselineGreen: false }, NOW).ok).toBe(false);
    expect(applyTransition(run, "IMPLEMENTING", { worktreeClean: false, baselineGreen: true }, NOW).ok).toBe(false);
  });

  it("diff ngoài scope chặn IMPLEMENTATION_CHECK", () => {
    expect(applyTransition(at("IMPLEMENTING"), "IMPLEMENTATION_CHECK", { diffInScope: false, quickGatesGreen: true }, NOW).ok).toBe(false);
  });

  it("vượt số vòng remediation thì không vào REMEDIATING", () => {
    const findings = { openP0: 0, openP1: 1, openP2: 0, allInScope: true };
    const run = at("TRIAGE", { remediationRounds: 3 });
    expect(applyTransition(run, "REMEDIATING", { findings, maxRemediationRounds: 3 }, NOW).ok).toBe(false);
  });

  it("reject remediation khi còn P1 không được quay lại REVIEWING", () => {
    const findings = { openP0: 0, openP1: 1, openP2: 0, allInScope: false };
    const r = applyTransition(at("WAITING_REMEDIATION_APPROVAL"), "REVIEWING", { ...approve(3, "reject", "không sửa"), findings }, NOW);
    expect(r.ok).toBe(false);
  });

  it("reject remediation chỉ còn P2 thì ghi nhận known issue và quay lại REVIEWING", () => {
    const findings = { openP0: 0, openP1: 0, openP2: 1, allInScope: false };
    const r = applyTransition(at("WAITING_REMEDIATION_APPROVAL"), "REVIEWING", { ...approve(3, "reject", "chấp nhận known issue"), findings }, NOW);
    expect(r.ok).toBe(true);
  });
});

describe("BLOCKED / FAILED / resume", () => {
  it("chuyển BLOCKED bắt buộc có lý do và nhớ state trước đó", () => {
    const run = at("IMPLEMENTING");
    expect(applyTransition(run, "BLOCKED", {}, NOW).ok).toBe(false);
    const r = applyTransition(run, "BLOCKED", { reason: "file ngoài scope" }, NOW);
    expect(r.ok && r.run.blockedFrom).toBe("IMPLEMENTING");
  });

  it("chỉ người dùng resume được, và chỉ về đúng state cũ", () => {
    const blocked = at("BLOCKED", { blockedFrom: "IMPLEMENTING", blockedReason: "x" });
    expect(applyTransition(blocked, "IMPLEMENTING", {}, NOW).ok).toBe(false);
    expect(applyTransition(blocked, "TESTING", { humanAction: "resume" }, NOW).ok).toBe(false);
    const ok = applyTransition(blocked, "IMPLEMENTING", { humanAction: "resume" }, NOW);
    expect(ok.ok && ok.run.state).toBe("IMPLEMENTING");
  });

  it("chỉ người dùng hủy được run BLOCKED", () => {
    const blocked = at("BLOCKED", { blockedFrom: "TESTING" });
    expect(applyTransition(blocked, "CANCELLED", {}, NOW).ok).toBe(false);
    expect(applyTransition(blocked, "CANCELLED", { humanAction: "cancel" }, NOW).ok).toBe(true);
  });

  it("state kết thúc không chuyển tiếp được", () => {
    for (const s of ["COMPLETED", "FAILED", "CANCELLED"] as State[]) {
      expect(applyTransition(at(s), "ANALYZING", {}, NOW).ok).toBe(false);
      expect(applyTransition(at(s), "BLOCKED", { reason: "x" }, NOW).ok).toBe(false);
    }
  });

  it("applyTransition không đổi run đầu vào", () => {
    const run = at("CREATED");
    const snapshot = JSON.stringify(run);
    applyTransition(run, "ANALYZING", {}, NOW);
    expect(JSON.stringify(run)).toBe(snapshot);
  });
});
