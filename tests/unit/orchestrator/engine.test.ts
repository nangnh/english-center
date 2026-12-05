// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { recordDecision } from "../../../tools/orchestrator/approval";
import { advance, nextAction, type Ctx, type Ports } from "../../../tools/orchestrator/engine";
import { loadGates } from "../../../tools/orchestrator/gates";
import { createRun } from "../../../tools/orchestrator/machine";
import { AI_DIR, loadBudgets, loadScopeControl } from "../../../tools/orchestrator/policy";
import { transitionRun } from "../../../tools/orchestrator/run";
import { loadRun, readAudit, saveRun } from "../../../tools/orchestrator/store";
import { artifactPath, writeJson } from "../../../tools/orchestrator/util";

const RUN = "r1";
const T0 = Date.parse("2026-11-15T00:00:00.000Z");

interface Sim {
  clean: boolean;
  changed: string[];
  fp: string;
  gate: Record<string, "pass" | "fail">;
  merged: boolean;
  now: number;
  commits: number;
  worktrees: number;
}

let tmp: string;
let sim: Sim;
let ctx: Ctx;

function makePorts(): Ports {
  return {
    now: () => new Date(sim.now).toISOString(),
    isRepoClean: () => sim.clean,
    createWorktree: (id) => {
      sim.worktrees++;
      return { path: path.join(tmp, "wt", id), branch: `ai/${id}`, baseSha: "base" };
    },
    changedFiles: () => [...sim.changed],
    commit: () => {
      sim.commits++;
      sim.changed = [];
      return "c0ffee1";
    },
    headSha: () => "c0ffee1",
    fingerprint: () => sim.fp,
    runGate: (spec) => ({
      name: spec.name,
      required: spec.required,
      status: spec.command === null ? "skipped" : sim.gate[spec.name] ?? "pass",
      exit_code: sim.gate[spec.name] === "fail" ? 1 : 0,
      duration_ms: 1,
      log: "log",
    }),
    isMerged: () => sim.merged,
  };
}

beforeEach(() => {
  tmp = mkdtempSync(path.join(tmpdir(), "engine-"));
  sim = { clean: true, changed: [], fp: "fp0", gate: {}, merged: false, now: T0, commits: 0, worktrees: 0 };
  ctx = {
    root: path.join(tmp, "runs"),
    aiDir: AI_DIR,
    ports: makePorts(),
    budgets: loadBudgets(),
    scope: loadScopeControl(),
    gates: loadGates(),
  };
  saveRun(ctx.root, createRun(RUN, "feat", new Date(T0).toISOString()));
});
afterEach(() => rmSync(tmp, { recursive: true, force: true }));

const write = (name: string, data: unknown) => writeJson(artifactPath(ctx.root, RUN, name), data);
const state = () => loadRun(ctx.root, RUN).state;
const adv = () => advance(ctx, RUN);
const decide = (
  checkpoint: 1 | 2 | 3 | 4 | 5 | 6,
  decision: "approve" | "reject" | "request_changes",
  feedback?: string,
  design?: string
) =>
  recordDecision(ctx.root, RUN, { checkpoint, decision, approver: "tester", feedback, design }, new Date(sim.now).toISOString());

const RELEASE = {
  version: "1.2.0",
  commit: "c0ffee1",
  summary: "Thêm X",
  changelog: ["Thêm X"],
  verification: ["lint, typecheck, unit xanh"],
  known_issues: [],
  rollback: "không merge nhánh",
};
/** Từ RELEASING: agent release-manager ghi release, run sang chờ chấp nhận phát hành. */
function toReleaseAccept(notes = "# Release notes\nThêm X") {
  write("release.json", RELEASE);
  writeFileSync(artifactPath(ctx.root, RUN, "release-notes.md"), notes);
  adv();
  expect(state()).toBe("WAITING_RELEASE_ACCEPT");
}
const REQS = {
  has_ui: false,
  requirements: [{ id: "REQ-1", text: "Làm X", acceptance_criteria: ["thấy X"] }],
};
const plan = (files: string[], extra: Record<string, unknown> = {}) => ({
  version: 1,
  requirements_covered: ["REQ-1"],
  scope: { files, ...extra },
  tasks: [{ id: "T-1", title: "Làm X", agent: "frontend-developer" }],
  risks: [{ description: "nhỏ", level: "low" }],
  out_of_scope: ["mọi thứ khác"],
});
const review = (agent: string, findings: unknown[] = []) =>
  write(`reviews/${agent}.json`, { gates: [], findings });
const finding = (id: string, severity: "P0" | "P1" | "P2", in_scope = true) => ({
  id, severity, title: `vấn đề ${id}`, in_scope,
});

const PNG_A = Buffer.from("png-A-ảnh-phương-án-A");
const PNG_B = Buffer.from("png-B-ảnh-phương-án-B");
const designOption = (id: string, preview: string) => ({
  id,
  title: `Phương án ${id}`,
  summary: "tóm tắt",
  approach: "hướng tiếp cận",
  tradeoffs: "đánh đổi",
  screens: [{ name: "Màn chính", stitch_screen_id: `scr-${id}`, preview }],
});
function putFile(rel: string, data: Buffer) {
  const f = artifactPath(ctx.root, RUN, rel);
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, data);
}
/** Ghi bộ thiết kế hợp lệ gồm hai phương án A và B. */
function writeDesigns() {
  putFile("designs/A/home.png", PNG_A);
  putFile("designs/B/home.png", PNG_B);
  write("designs.json", {
    project_id: "p1",
    recommended: "A",
    options: [designOption("A", "designs/A/home.png"), designOption("B", "designs/B/home.png")],
  });
}
const UI_REQS = { ...REQS, has_ui: true };

/** Đưa run đến IMPLEMENTING với plan cho trước. Có ui=true thì đi qua bước thiết kế Stitch và chọn phương án A. */
function toImplementing(files: string[], extra: Record<string, unknown> = {}, ui = false) {
  adv();
  write("requirements.json", ui ? UI_REQS : REQS);
  adv();
  if (ui) {
    expect(state()).toBe("DESIGNING");
    writeDesigns();
    adv();
    expect(state()).toBe("WAITING_DESIGN_SELECTION");
    expect(decide(5, "approve", undefined, "A").ok).toBe(true);
    expect(state()).toBe("PLANNING");
  }
  write("plan.json", { ...plan(files, extra), ...(ui ? { design_ref: "A" } : {}) });
  adv();
  expect(state()).toBe("WAITING_PLAN_APPROVAL");
  expect(decide(1, "approve").ok).toBe(true);
  adv();
  expect(state()).toBe("IMPLEMENTING");
}

describe("engine: đường chính", () => {
  it("đi từ CREATED đến COMPLETED, chỉ dừng ở agent hoặc người duyệt", () => {
    let r = adv();
    expect(r.state).toBe("ANALYZING");
    expect(r.waitingFor).toMatch(/requirements\.json/);

    write("requirements.json", REQS);
    r = adv();
    expect(r.state).toBe("PLANNING");
    expect(r.waitingFor).toMatch(/plan/);

    write("plan.json", plan(["src/feature.ts"]));
    r = adv();
    expect(r.state).toBe("WAITING_PLAN_APPROVAL");
    expect(existsSync(path.join(ctx.root, RUN, "approvals", "1-package.md"))).toBe(true);

    // Không duyệt thì không đi tiếp, dù advance nhiều lần.
    adv();
    adv();
    expect(state()).toBe("WAITING_PLAN_APPROVAL");

    expect(decide(1, "approve").ok).toBe(true);
    r = adv();
    expect(r.state).toBe("IMPLEMENTING");
    expect(sim.worktrees).toBe(1);
    expect(r.waitingFor).toMatch(/chưa có thay đổi/);

    sim.changed = ["src/feature.ts"];
    r = adv();
    expect(r.state).toBe("REVIEWING");
    expect(r.waitingFor).toMatch(/code-reviewer/);

    review("code-reviewer");
    r = adv();
    expect(r.state).toBe("WAITING_FINAL_APPROVAL");
    expect(sim.commits).toBe(1);

    expect(decide(4, "approve").ok).toBe(true);
    expect(state()).toBe("RELEASING");
    r = adv();
    expect(r.waitingFor).toMatch(/release-manager/);
    toReleaseAccept();
    expect(decide(6, "approve").ok).toBe(true);
    expect(state()).toBe("READY_TO_MERGE");
    r = adv();
    expect(r.state).toBe("READY_TO_MERGE");
    sim.merged = true;
    expect(adv().state).toBe("COMPLETED");

    const types = readAudit(ctx.root, RUN).map((e) => e.type);
    expect(types).toContain("transition");
    expect(types).toContain("approval");
    expect(types).toContain("gate");
    expect(types).toContain("worktree");
  });

  it("working tree chính bẩn thì không tạo worktree", () => {
    adv();
    write("requirements.json", REQS);
    adv();
    write("plan.json", plan(["src/a.ts"]));
    adv();
    decide(1, "approve");
    sim.clean = false;
    const r = adv();
    expect(r.state).toBe("PREPARING");
    expect(sim.worktrees).toBe(0);
    expect(r.waitingFor).toMatch(/chưa sạch/);
  });

  it("baseline đỏ thì BLOCKED trước khi sửa", () => {
    adv();
    write("requirements.json", REQS);
    adv();
    write("plan.json", plan(["src/a.ts"]));
    adv();
    decide(1, "approve");
    sim.gate = { unit: "fail" };
    const r = adv();
    expect(r.state).toBe("BLOCKED");
    expect(loadRun(ctx.root, RUN).blockedReason).toMatch(/baseline/);
  });

  it("plan không phủ hết requirement thì không vào checkpoint #1", () => {
    adv();
    write("requirements.json", {
      has_ui: false,
      requirements: [
        { id: "REQ-1", text: "a", acceptance_criteria: ["a"] },
        { id: "REQ-2", text: "b", acceptance_criteria: ["b"] },
      ],
    });
    adv();
    write("plan.json", plan(["src/a.ts"]));
    const r = adv();
    expect(r.state).toBe("PLANNING");
    expect(r.waitingFor).toMatch(/REQ-2/);
  });
});

describe("engine: approval", () => {
  it("từ chối quyết định sai state, thiếu feedback, và ghi audit", () => {
    adv();
    expect(decide(1, "approve").ok).toBe(false);
    write("requirements.json", REQS);
    adv();
    write("plan.json", plan(["src/a.ts"]));
    adv();
    expect(decide(1, "reject").ok).toBe(false);
    expect(decide(1, "request_changes", "  ").ok).toBe(false);
    expect(decide(2, "approve").ok).toBe(false);
    expect(state()).toBe("WAITING_PLAN_APPROVAL");
    const rejected = readAudit(ctx.root, RUN).filter((e) => e.type === "approval");
    expect(rejected.length).toBeGreaterThanOrEqual(4);
  });

  it("artifact đổi sau khi sinh package: không duyệt được cho đến khi advance sinh lại", () => {
    adv();
    write("requirements.json", REQS);
    adv();
    write("plan.json", plan(["src/a.ts"]));
    adv();
    write("plan.json", plan(["src/a.ts", "src/b.ts"]));
    const bad = decide(1, "approve");
    expect(bad.ok).toBe(false);
    expect(!bad.ok && bad.error).toMatch(/artifact đã đổi/);
    adv();
    expect(decide(1, "approve").ok).toBe(true);
  });

  it("request_changes ở #1 quay lại PLANNING; reject thì CANCELLED", () => {
    adv();
    write("requirements.json", REQS);
    adv();
    write("plan.json", plan(["src/a.ts"]));
    adv();
    const r = decide(1, "request_changes", "thiếu edge case");
    expect(r.ok && r.state).toBe("PLANNING");
    write("plan.json", plan(["src/a.ts"], { changes_dependencies: false }));
    adv();
    expect(state()).toBe("WAITING_PLAN_APPROVAL");
    const c = decide(1, "reject", "sai hướng");
    expect(c.ok && c.state).toBe("CANCELLED");
  });
});

describe("engine: scope, nội dung, ngân sách", () => {
  it("file ngoài allowlist làm run BLOCKED, resume quay về đúng state", () => {
    toImplementing(["src/feature.ts"]);
    sim.changed = ["src/feature.ts", "src/other.ts"];
    expect(adv().state).toBe("BLOCKED");
    expect(loadRun(ctx.root, RUN).blockedReason).toMatch(/src\/other\.ts/);
    sim.changed = ["src/feature.ts"];
    const bad = transitionRun(ctx.root, RUN, "IMPLEMENTING", {}, "human", new Date(sim.now).toISOString());
    expect(bad.ok).toBe(false);
    const ok = transitionRun(ctx.root, RUN, "IMPLEMENTING", { humanAction: "resume" }, "human", new Date(sim.now).toISOString());
    expect(ok.ok).toBe(true);
    expect(adv().state).toBe("REVIEWING");
  });

  it("file luôn bị cấm (.env) bị chặn dù nằm trong allowlist", () => {
    toImplementing([".env.local"]);
    sim.changed = [".env.local"];
    expect(adv().state).toBe("BLOCKED");
  });

  it("đổi nội dung học bắt buộc checkpoint #2 và reviewer nội dung", () => {
    toImplementing(["src/data/questions.json"]);
    sim.changed = ["src/data/questions.json"];
    let r = adv();
    expect(r.state).toBe("WAITING_IMPL_REVIEW");
    // Không duyệt thì không test tiếp.
    expect(adv().state).toBe("WAITING_IMPL_REVIEW");
    expect(decide(2, "approve").ok).toBe(true);
    r = adv();
    expect(r.state).toBe("REVIEWING");
    expect(r.waitingFor).toMatch(/code-reviewer/);
    expect(r.waitingFor).toMatch(/content-reviewer/);
    review("code-reviewer");
    expect(adv().state).toBe("REVIEWING");
    review("content-reviewer");
    expect(adv().state).toBe("WAITING_FINAL_APPROVAL");
  });

  it("đổi UI yêu cầu e2e và design-auditor", () => {
    toImplementing(["src/components/Foo.tsx"], {}, true);
    sim.changed = ["src/components/Foo.tsx"];
    const r = adv();
    expect(r.state).toBe("REVIEWING");
    expect(r.waitingFor).toMatch(/design-auditor/);
  });

  it("gate nhanh đỏ lặp lại thì hết ngân sách retry và BLOCKED", () => {
    toImplementing(["src/feature.ts"]);
    sim.changed = ["src/feature.ts"];
    sim.gate = { lint: "fail" };
    expect(adv().state).toBe("IMPLEMENTING");
    expect(adv().state).toBe("IMPLEMENTING");
    expect(adv().state).toBe("BLOCKED");
    const types = readAudit(ctx.root, RUN).map((e) => e.type);
    expect(types).toContain("retry");
    expect(types).toContain("budget");
  });

  it("stage orchestrator tự chạy quá thời gian thì BLOCKED và ghi timeout", () => {
    adv();
    write("requirements.json", REQS);
    adv();
    write("plan.json", plan(["src/feature.ts"]));
    adv();
    expect(decide(1, "approve").ok).toBe(true);
    sim.clean = false; // PREPARING đứng chờ cây git sạch
    expect(adv().state).toBe("PREPARING");
    // Vượt đúng ngân sách hiện hành (.ai/policies/budgets.json), không viết cứng số phút.
    sim.now = T0 + (ctx.budgets.max_stage_minutes + 1) * 60_000;
    expect(adv().state).toBe("BLOCKED");
    expect(readAudit(ctx.root, RUN).some((e) => e.type === "timeout")).toBe(true);
  });
  it("stage chờ agent hoặc người không bị tính giờ", () => {
    adv();
    expect(state()).toBe("ANALYZING");
    sim.now = T0 + 5 * 60 * 60_000;
    expect(adv().state).toBe("ANALYZING");
    toImplementing(["src/feature.ts"]);
    sim.now += 5 * 60 * 60_000;
    expect(adv().state).toBe("IMPLEMENTING");
    sim.changed = ["src/feature.ts"];
    adv();
    review("code-reviewer", [finding("CR-1", "P1")]);
    expect(adv().state).toBe("REMEDIATING");
    sim.now += 5 * 60 * 60_000;
    expect(adv().state).toBe("REMEDIATING");
    expect(readAudit(ctx.root, RUN).some((e) => e.type === "timeout")).toBe(false);
  });

  it("vượt số lượt gọi agent thì BLOCKED; status không tính lượt", () => {
    adv();
    for (let i = 0; i < 5; i++) nextAction(ctx, RUN, { record: false });
    expect(loadRun(ctx.root, RUN).counters?.agentCalls).toBe(0);
    ctx.budgets = { ...ctx.budgets, max_agent_calls_per_run: 2 };
    expect(nextAction(ctx, RUN).kind).toBe("agent");
    expect(nextAction(ctx, RUN).kind).toBe("agent");
    const third = nextAction(ctx, RUN);
    expect(third.state).toBe("BLOCKED");
    expect(state()).toBe("BLOCKED");
  });

  it("nextAction kèm model khuyến nghị và ghi audit agent_call (kể cả model đã dùng)", () => {
    toImplementing(["src/feature.ts"]);
    const na = nextAction(ctx, RUN, { model: "model-x" });
    expect(na.agents.every((a) => a.tier && a.model)).toBe(true);
    const ev = readAudit(ctx.root, RUN).filter((e) => e.type === "agent_call");
    expect(ev.at(-1)?.detail?.model_used).toBe("model-x");
    expect(ev.at(-1)?.detail?.state).toBe("IMPLEMENTING");
  });

  it("cảnh báo khi reviewer dùng cùng model với bước implement; model khác thì không", () => {
    toImplementing(["src/feature.ts"]);
    nextAction(ctx, RUN, { model: "model-x" });
    sim.changed = ["src/feature.ts"];
    adv();
    expect(state()).toBe("REVIEWING");
    expect(nextAction(ctx, RUN, { model: "model-x" }).warnings.join()).toMatch(/cùng model/);
    expect(nextAction(ctx, RUN, { model: "model-y" }).warnings).toEqual([]);
    expect(nextAction(ctx, RUN).warnings).toEqual([]);
  });

  it("nextAction trả contract agent đúng stage và nhắc worktree khi implement", () => {
    toImplementing(["src/feature.ts"]);
    const na = nextAction(ctx, RUN);
    expect(na.agents.map((a) => a.name)).toEqual(["frontend-developer", "qa-engineer"]);
    expect(na.message).toMatch(/Worktree/);
  });
});

describe("engine: remediation", () => {
  it("gate e2e đỏ → TRIAGE → REMEDIATING; không tiến khi agent chưa sửa; review cũ bị lưu lịch sử", () => {
    toImplementing(["src/components/Foo.tsx"], {}, true);
    sim.changed = ["src/components/Foo.tsx"];
    sim.gate = { e2e: "fail" };
    let r = adv();
    expect(r.state).toBe("REMEDIATING");
    expect(loadRun(ctx.root, RUN).remediationRounds).toBe(1);
    expect(r.waitingFor).toMatch(/chưa có thay đổi mới/);

    // Agent sửa: dấu vân tay đổi, e2e xanh.
    sim.fp = "fp1";
    sim.gate = {};
    review("code-reviewer", [finding("CR-1", "P2")]);
    r = adv();
    expect(r.state).toBe("REVIEWING");
    expect(r.waitingFor).toMatch(/code-reviewer/);
    expect(existsSync(artifactPath(ctx.root, RUN, "reviews-history/1/code-reviewer.json"))).toBe(true);
  });

  it("reviewer báo P1 trong scope → REMEDIATING; P2 thì vẫn vào duyệt cuối kèm known issue", () => {
    toImplementing(["src/feature.ts"]);
    sim.changed = ["src/feature.ts"];
    adv();
    review("code-reviewer", [finding("CR-1", "P1")]);
    const r = adv();
    expect(r.state).toBe("REMEDIATING");
    sim.fp = "fp2";
    adv();
    review("code-reviewer", [finding("CR-2", "P2")]);
    expect(adv().state).toBe("WAITING_FINAL_APPROVAL");
    const pr = readFileSync(artifactPath(ctx.root, RUN, "pr-summary.md"), "utf8");
    expect(pr).toMatch(/CR-2/);
  });

  it("P1 chưa xử lý không bao giờ tới duyệt cuối; hết vòng remediation thì BLOCKED", () => {
    toImplementing(["src/feature.ts"]);
    sim.changed = ["src/feature.ts"];
    adv();
    for (let i = 1; i <= 3; i++) {
      review("code-reviewer", [finding("CR-1", "P1")]);
      adv();
      expect(["REMEDIATING", "BLOCKED"]).toContain(state());
      if (state() === "BLOCKED") break;
      sim.fp = `fp-${i}`;
      adv();
      expect(["REVIEWING", "BLOCKED"]).toContain(state());
    }
    review("code-reviewer", [finding("CR-1", "P1")]);
    adv();
    expect(state()).toBe("BLOCKED");
    expect(loadRun(ctx.root, RUN).blockedReason).toMatch(/remediation/);
    expect(state()).not.toBe("WAITING_FINAL_APPROVAL");
  });

  it("finding ngoài scope cần checkpoint #3; reject khi chỉ còn P2 quay lại REVIEWING", () => {
    toImplementing(["src/feature.ts"]);
    sim.changed = ["src/feature.ts"];
    adv();
    review("code-reviewer", [finding("CR-9", "P2", false)]);
    // P2 ngoài scope không chặn giao; ép vào triage để thử nhánh này.
    transitionRun(ctx.root, RUN, "TRIAGE", { findings: { openP0: 0, openP1: 0, openP2: 1, allInScope: false } }, "orchestrator", new Date(sim.now).toISOString());
    expect(adv().state).toBe("WAITING_REMEDIATION_APPROVAL");
    const r = decide(3, "reject", "chấp nhận known issue");
    expect(r.ok && r.state).toBe("REVIEWING");
  });

  it("reject remediation khi còn P1 ngoài scope thì BLOCKED", () => {
    toImplementing(["src/feature.ts"]);
    sim.changed = ["src/feature.ts"];
    adv();
    review("code-reviewer", [finding("CR-9", "P1", false)]);
    expect(adv().state).toBe("WAITING_REMEDIATION_APPROVAL");
    const r = decide(3, "reject", "không sửa");
    expect(r.ok && r.state).toBe("BLOCKED");
  });
});

describe("engine: phát hành", () => {
  function toReleasing() {
    toImplementing(["src/feature.ts"]);
    sim.changed = ["src/feature.ts"];
    adv();
    review("code-reviewer");
    adv();
    expect(decide(4, "approve").ok).toBe(true);
    expect(state()).toBe("RELEASING");
  }
  it("release.json sai commit thì chờ, không trình duyệt", () => {
    toReleasing();
    write("release.json", { ...RELEASE, commit: "deadbee" });
    writeFileSync(artifactPath(ctx.root, RUN, "release-notes.md"), "x");
    const r = adv();
    expect(r.state).toBe("RELEASING");
    expect(r.waitingFor).toMatch(/commit/);
  });
  it("release.json sai schema thì chờ", () => {
    toReleasing();
    write("release.json", { ...RELEASE, version: "v1" });
    writeFileSync(artifactPath(ctx.root, RUN, "release-notes.md"), "x");
    expect(adv().waitingFor).toMatch(/không hợp lệ/);
  });
  it("request_changes ở #6 quay lại RELEASING và đòi release-notes mới", () => {
    toReleasing();
    toReleaseAccept();
    const r = decide(6, "request_changes", "thiếu cách thử");
    expect(r.ok && r.state).toBe("RELEASING");
    expect(adv().waitingFor).toMatch(/chưa đổi/);
    writeFileSync(artifactPath(ctx.root, RUN, "release-notes.md"), "# bản mới");
    expect(adv().state).toBe("WAITING_RELEASE_ACCEPT");
  });
  it("reject ở #6 hủy run; không có approve thì không READY_TO_MERGE", () => {
    toReleasing();
    toReleaseAccept();
    adv();
    expect(state()).toBe("WAITING_RELEASE_ACCEPT");
    expect(decide(6, "reject", "chưa muốn phát hành").ok).toBe(true);
    expect(state()).toBe("CANCELLED");
  });
});
describe("engine: task song song (wave)", () => {
  it("plan có hai task cùng wave trùng file bị từ chối; khác file thì được nhận", () => {
    adv();
    write("requirements.json", REQS);
    adv();
    const task = (id: string, files: string[], wave = 1) => ({ id, title: id, agent: "frontend-developer", wave, files });
    write("plan.json", { ...plan(["src/a.ts", "src/b.ts"]), tasks: [task("T-1", ["src/a.ts"]), task("T-2", ["src/a.ts"])] });
    expect(adv().waitingFor).toMatch(/trùng file/);
    write("plan.json", { ...plan(["src/a.ts", "src/b.ts"]), tasks: [task("T-1", ["src/a.ts"]), task("T-2", [])] });
    expect(adv().waitingFor).toMatch(/phải khai báo files/);
    write("plan.json", { ...plan(["src/a.ts", "src/b.ts"]), tasks: [task("T-1", ["src/a.ts"]), task("T-2", ["src/b.ts"])] });
    expect(adv().state).toBe("WAITING_PLAN_APPROVAL");
  });
  it("next trả waves và đánh dấu reviewer chạy song song", () => {
    const task = (id: string, files: string[], wave: number) => ({ id, title: id, agent: "frontend-developer", wave, files });
    toImplementing(["src/a.ts", "src/b.ts", "src/c.ts"]);
    write("plan.json", { ...plan(["src/a.ts", "src/b.ts", "src/c.ts"]), tasks: [task("T-1", ["src/a.ts"], 1), task("T-2", ["src/b.ts"], 1), task("T-3", ["src/c.ts"], 2)] });
    const impl = nextAction(ctx, RUN, { record: false });
    expect(impl.waves?.map((w) => w.tasks.length)).toEqual([2, 1]);
    expect(impl.parallel).toBe(false);
  });
});
describe("engine: bản giao", () => {
  it("request_changes ở #4 vào REMEDIATING và chờ thay đổi mới sau commit", () => {
    toImplementing(["src/feature.ts"]);
    sim.changed = ["src/feature.ts"];
    adv();
    review("code-reviewer");
    adv();
    expect(state()).toBe("WAITING_FINAL_APPROVAL");
    const r = decide(4, "request_changes", "đổi nhãn nút");
    expect(r.ok && r.state).toBe("REMEDIATING");
    expect(adv().waitingFor).toMatch(/chưa có thay đổi/);
  });

  it("READY_TO_MERGE chưa merge thì không COMPLETED; confirm-merged.json xác nhận được", () => {
    toImplementing(["src/feature.ts"]);
    sim.changed = ["src/feature.ts"];
    adv();
    review("code-reviewer");
    adv();
    decide(4, "approve");
    toReleaseAccept();
    decide(6, "approve");
    expect(adv().state).toBe("READY_TO_MERGE");
    write("merged.json", { by: "tester" });
    expect(adv().state).toBe("COMPLETED");
  });

  it("hủy chủ động: chỉ khi người dùng yêu cầu", () => {
    adv();
    expect(transitionRun(ctx.root, RUN, "CANCELLED", {}, "human").ok).toBe(false);
    expect(transitionRun(ctx.root, RUN, "CANCELLED", { humanAction: "cancel" }, "human").ok).toBe(true);
    expect(adv().state).toBe("CANCELLED");
  });

  it("review hỏng schema thì chờ, không coi là pass", () => {
    toImplementing(["src/feature.ts"]);
    sim.changed = ["src/feature.ts"];
    adv();
    write("reviews/code-reviewer.json", { findings: [] });
    const r = adv();
    expect(r.state).toBe("REVIEWING");
    expect(r.waitingFor).toMatch(/không hợp lệ/);
  });
});

describe("engine: thiết kế UI/UX bằng Stitch", () => {
  const toDesigning = () => {
    adv();
    write("requirements.json", UI_REQS);
    adv();
    expect(state()).toBe("DESIGNING");
  };

  it("feature có UI phải qua DESIGNING, không nhảy thẳng sang PLANNING", () => {
    toDesigning();
    write("plan.json", plan(["src/components/Foo.tsx"]));
    const r = adv();
    expect(r.state).toBe("DESIGNING");
    expect(r.waitingFor).toMatch(/designs\.json/);
  });

  it("feature không có UI bỏ qua bước thiết kế", () => {
    adv();
    write("requirements.json", REQS);
    expect(adv().state).toBe("PLANNING");
  });

  it("từ chối khi chỉ có 1 phương án", () => {
    toDesigning();
    putFile("designs/A/home.png", PNG_A);
    write("designs.json", { project_id: "p1", options: [designOption("A", "designs/A/home.png")] });
    const r = adv();
    expect(r.state).toBe("DESIGNING");
    expect(r.waitingFor).toMatch(/chưa đạt/);
  });

  it("từ chối khi hai phương án có ảnh y hệt nhau", () => {
    toDesigning();
    putFile("designs/A/home.png", PNG_A);
    putFile("designs/B/home.png", PNG_A);
    write("designs.json", {
      project_id: "p1",
      options: [designOption("A", "designs/A/home.png"), designOption("B", "designs/B/home.png")],
    });
    const r = adv();
    expect(r.state).toBe("DESIGNING");
    expect(r.waitingFor).toMatch(/y hệt/);
  });

  it("từ chối khi thiếu file ảnh, id trùng hoặc đường dẫn thoát khỏi designs/", () => {
    toDesigning();
    putFile("designs/A/home.png", PNG_A);
    write("designs.json", {
      project_id: "p1",
      options: [designOption("A", "designs/A/home.png"), designOption("B", "designs/B/missing.png")],
    });
    expect(adv().waitingFor).toMatch(/thiếu file/);
    write("designs.json", {
      project_id: "p1",
      options: [designOption("A", "designs/A/home.png"), designOption("A", "designs/A/home.png")],
    });
    expect(adv().waitingFor).toMatch(/trùng/);
    write("designs.json", {
      project_id: "p1",
      options: [designOption("A", "designs/A/home.png"), designOption("B", "designs/../plan.json.png")],
    });
    expect(adv().waitingFor).toMatch(/phải nằm trong artifacts\/designs/);
    expect(state()).toBe("DESIGNING");
  });

  it("bộ 2 phương án hợp lệ vào checkpoint D với package liệt kê cả hai", () => {
    toDesigning();
    writeDesigns();
    const r = adv();
    expect(r.state).toBe("WAITING_DESIGN_SELECTION");
    const md = readFileSync(path.join(ctx.root, RUN, "approvals", "5-package.md"), "utf8");
    expect(md).toMatch(/Phương án A/);
    expect(md).toMatch(/Phương án B/);
    expect(md).toMatch(/designs\/A\/home\.png/);
    expect(md).toMatch(/--design/);
  });

  it("chọn thiết kế: bắt buộc --design, id phải có thật; không chọn thì không sang PLANNING", () => {
    toDesigning();
    writeDesigns();
    adv();
    expect(decide(5, "approve").ok).toBe(false);
    expect(decide(5, "approve", undefined, "Z").ok).toBe(false);
    adv();
    adv();
    expect(state()).toBe("WAITING_DESIGN_SELECTION");
    const ok = decide(5, "approve", undefined, "B");
    expect(ok.ok && ok.state).toBe("PLANNING");
    const sel = JSON.parse(readFileSync(artifactPath(ctx.root, RUN, "selected-design.json"), "utf8"));
    expect(sel.id).toBe("B");
  });

  it("plan của feature UI phải trỏ đúng phương án đã chọn", () => {
    toDesigning();
    writeDesigns();
    adv();
    decide(5, "approve", undefined, "B");
    write("plan.json", { ...plan(["src/components/Foo.tsx"]), design_ref: "A" });
    let r = adv();
    expect(r.state).toBe("PLANNING");
    expect(r.waitingFor).toMatch(/design_ref phải là "B"/);
    write("plan.json", plan(["src/components/Foo.tsx"]));
    expect(adv().state).toBe("PLANNING");
    write("plan.json", { ...plan(["src/components/Foo.tsx"]), design_ref: "B" });
    r = adv();
    expect(r.state).toBe("WAITING_PLAN_APPROVAL");
  });

  it("yêu cầu thiết kế lại: cất bộ cũ vào lịch sử, agent phải tạo bộ mới", () => {
    toDesigning();
    writeDesigns();
    adv();
    expect(decide(5, "request_changes").ok).toBe(false);
    const r = decide(5, "request_changes", "muốn bố cục khác");
    expect(r.ok && r.state).toBe("DESIGNING");
    expect(existsSync(artifactPath(ctx.root, RUN, "designs.json"))).toBe(false);
    expect(existsSync(artifactPath(ctx.root, RUN, "designs-history/1/designs.json"))).toBe(true);
    expect(adv().waitingFor).toMatch(/designs\.json/);
  });

  it("từ chối thiết kế thì hủy run", () => {
    toDesigning();
    writeDesigns();
    adv();
    const r = decide(5, "reject", "không phù hợp");
    expect(r.ok && r.state).toBe("CANCELLED");
  });

  it("requirements khai has_ui=false nhưng code sửa giao diện thì BLOCKED", () => {
    toImplementing(["src/components/Foo.tsx"]);
    sim.changed = ["src/components/Foo.tsx"];
    expect(adv().state).toBe("BLOCKED");
    expect(loadRun(ctx.root, RUN).blockedReason).toMatch(/chưa qua bước thiết kế/);
  });

  it("nextAction ở DESIGNING giao cho ui-designer; sau khi chọn nhắc phương án đã chọn", () => {
    toDesigning();
    const na = nextAction(ctx, RUN);
    expect(na.agents.map((a) => a.name)).toEqual(["ui-designer"]);
    expect(na.agents[0].briefing).toMatch(/generate_screen_from_text/);
    writeDesigns();
    adv();
    decide(5, "approve", undefined, "A");
    expect(nextAction(ctx, RUN).message).toMatch(/Thiết kế đã chọn: A/);
  });
});
