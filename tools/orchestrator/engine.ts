import { existsSync, mkdirSync, readdirSync, renameSync } from "node:fs";
import path from "node:path";
import { agentBriefing } from "./agents";
import {
  checkpointForState,
  createApprovalPackage,
  CHECKPOINTS,
  type Checkpoint,
} from "./approval";
import {
  recordAgentCall,
  recordRetry,
  remediationExhausted,
  stageTimedOut,
} from "./budget";
import { collectFindings, readReport, summarize, type SourcedFinding } from "./findings";
import {
  gateFindings,
  requiredGatesGreen,
  selectGates,
  type GateFlags,
  type GateResult,
  type GateSpec,
} from "./gates";
import {
  needsImplementationReview,
  TERMINAL_STATES,
  type Facts,
  type State,
} from "./machine";
import type { Budgets, ScopeControl } from "./policy";
import { loadModels, modelFor, validateWithSchema } from "./policy";
import { transitionRun } from "./run";
import { checkScope, touchesLearningContent } from "./scope";
import { appendAudit, loadRun, readAudit, saveRun, type AuditEvent } from "./store";
import { renderTemplate } from "./templates";
import {
  artifactPath,
  artifactsDir,
  readJson,
  runPath,
  sha256File,
  writeJson,
  writeText,
} from "./util";
import type { Workspace } from "./worktree";
import { loadWorkflow, stageFor } from "./workflow";

export interface Ports {
  now(): string;
  isRepoClean(): boolean;
  createWorktree(taskId: string): Workspace;
  changedFiles(wt: string): string[];
  commit(wt: string, files: string[], message: string): string;
  headSha(wt: string): string;
  fingerprint(wt: string): string;
  runGate(spec: GateSpec, cwd: string, timeoutMs: number, logDir: string): GateResult;
  isMerged(branch: string, baseSha: string): boolean;
}

export interface Ctx {
  root: string;
  aiDir: string;
  ports: Ports;
  budgets: Budgets;
  scope: ScopeControl;
  gates: GateSpec[];
}

export interface AdvanceResult {
  state: State;
  log: string[];
  waitingFor?: string;
}

interface Plan {
  version: number;
  requirements_covered: string[];
  design_ref?: string;
  scope: {
    files: string[];
    touches_learning_content?: boolean;
    changes_storage_schema?: boolean;
    changes_dependencies?: boolean;
  };
  tasks: { id: string; title: string; agent: string; wave?: number; files?: string[] }[];
  risks: { description: string; level: string }[];
  out_of_scope: string[];
}

interface Requirements {
  has_ui: boolean;
  requirements: { id: string; text: string; acceptance_criteria: string[] }[];
  open_questions?: string[];
}

interface Flags extends GateFlags {
  changes_storage_schema: boolean;
  changes_dependencies: boolean;
}

interface WorkspaceFile extends Workspace {
  commit?: string;
}

type Outcome = { moved: boolean; waitingFor?: string };

const wait = (waitingFor: string): Outcome => ({ moved: false, waitingFor });
const moved: Outcome = { moved: true };

/**
 * Stage có giới hạn thời gian: chỉ các bước orchestrator tự chạy (gate, worktree, triage).
 * Stage chờ agent (ANALYZING, DESIGNING, PLANNING, IMPLEMENTING, REVIEWING, REMEDIATING,
 * RELEASING) không tính giờ, vì thời gian đó gồm cả lúc agent làm việc và lúc chờ người trả lời;
 * chúng đã bị giới hạn bởi số lượt gọi agent và số lần lặp lỗi.
 */
const TIMED_STAGES: State[] = ["CREATED", "PREPARING", "IMPLEMENTATION_CHECK", "TESTING", "TRIAGE"];

// ---------- tiện ích ----------

function audit(
  ctx: Ctx,
  runId: string,
  type: AuditEvent["type"],
  reason: string,
  detail?: Record<string, unknown>,
  actor: AuditEvent["actor"] = "orchestrator"
): void {
  appendAudit(
    ctx.root,
    { ts: ctx.ports.now(), runId, type, actor, reason, ...(detail ? { detail } : {}) },
    ctx.aiDir
  );
}

function mv(ctx: Ctx, runId: string, to: State, facts: Facts): Outcome {
  const r = transitionRun(ctx.root, runId, to, facts, "orchestrator", ctx.ports.now());
  return r.ok ? moved : wait(`không chuyển được sang ${to}: ${r.reason}`);
}

function block(ctx: Ctx, runId: string, reason: string): Outcome {
  transitionRun(ctx.root, runId, "BLOCKED", { reason }, "orchestrator", ctx.ports.now());
  return moved;
}

const art = (ctx: Ctx, runId: string, name: string) => artifactPath(ctx.root, runId, name);

function readWorkspace(ctx: Ctx, runId: string): WorkspaceFile | undefined {
  return readJson<WorkspaceFile>(art(ctx, runId, "workspace.json"));
}

function readPlan(ctx: Ctx, runId: string): Plan {
  const data = readJson(art(ctx, runId, "plan.json"));
  if (data === undefined) throw new Error("Chưa có plan.json");
  const errors = validateWithSchema("plan.schema.json", data, ctx.aiDir);
  if (errors.length > 0) throw new Error(`plan.json không hợp lệ: ${errors.join("; ")}`);
  const conflicts = waveConflicts(data as Plan);
  if (conflicts.length > 0) throw new Error(`plan.json không hợp lệ: ${conflicts.join("; ")}`);
  return data as Plan;
}

const dirOf = (p: string) => (p.endsWith("/") ? p : `${p}/`);
const overlaps = (a: string, b: string) => a === b || a.startsWith(dirOf(b)) || b.startsWith(dirOf(a));

/** Task cùng wave chạy song song: phải khai báo files và không giẫm lên file của nhau. */
export function waveConflicts(plan: Pick<Plan, "tasks">): string[] {
  const out: string[] = [];
  const byWave = new Map<number, Plan["tasks"]>();
  for (const t of plan.tasks) {
    if (t.wave === undefined) continue;
    byWave.set(t.wave, [...(byWave.get(t.wave) ?? []), t]);
  }
  for (const [wave, tasks] of byWave) {
    if (tasks.length < 2) continue;
    for (const t of tasks) {
      if (!t.files || t.files.length === 0) out.push(`task ${t.id} ở wave ${wave} chạy song song nên phải khai báo files`);
    }
    for (let i = 0; i < tasks.length; i++) {
      for (let j = i + 1; j < tasks.length; j++) {
        const clash = (tasks[i].files ?? []).flatMap((a) =>
          (tasks[j].files ?? []).filter((b) => overlaps(a, b)).map((b) => `${a}~${b}`)
        );
        if (clash.length > 0) out.push(`wave ${wave}: ${tasks[i].id} và ${tasks[j].id} trùng file (${clash.join(", ")})`);
      }
    }
  }
  return out;
}

export function computeFlags(changed: string[], plan: Plan, scope: ScopeControl): Flags {
  return {
    touches_learning_content:
      Boolean(plan.scope.touches_learning_content) || touchesLearningContent(changed, scope),
    changes_dependencies:
      Boolean(plan.scope.changes_dependencies) ||
      changed.some((f) => f === "package.json" || f === "package-lock.json"),
    changes_storage_schema: Boolean(plan.scope.changes_storage_schema),
    touches_user_journey: changed.some(
      (f) => f.startsWith("src/app/") || f.startsWith("src/components/") || f.startsWith("tests/e2e/")
    ),
  };
}

function runGates(ctx: Ctx, runId: string, wt: string, specs: GateSpec[]): GateResult[] {
  const timeoutMs = ctx.budgets.max_stage_minutes * 60_000;
  const logDir = path.join(artifactsDir(ctx.root, runId), "logs");
  const results: GateResult[] = [];
  for (const spec of specs) {
    const res = ctx.ports.runGate(spec, wt, timeoutMs, logDir);
    results.push(res);
    audit(ctx, runId, res.timed_out ? "timeout" : "gate", `gate ${spec.name}: ${res.status}`, {
      gate: spec.name,
      exit_code: res.exit_code ?? null,
      duration_ms: res.duration_ms ?? null,
    });
  }
  return results;
}

const list = (items: string[]) => (items.length ? items.map((i) => `- ${i}`).join("\n") : "- (không có)");

function gateTable(results: GateResult[]): string {
  if (results.length === 0) return "- (chưa chạy gate nào)";
  return [
    "| Gate | Bắt buộc | Kết quả | Exit | Log |",
    "|---|---|---|---|---|",
    ...results.map(
      (g) => `| ${g.name} | ${g.required ? "có" : "không"} | ${g.status}${g.timed_out ? " (timeout)" : ""} | ${g.exit_code ?? "-"} | ${g.log ?? "-"} |`
    ),
  ].join("\n");
}

function findingTable(findings: SourcedFinding[]): string {
  const open = findings.filter((f) => !f.resolved);
  if (open.length === 0) return "- (không có)";
  return [
    "| Id | Mức | Trong scope | Nguồn | Nội dung |",
    "|---|---|---|---|---|",
    ...open.map((f) => `| ${f.id} | ${f.severity} | ${f.in_scope ? "có" : "không"} | ${f.source} | ${f.title}${f.detail ? ` (${f.detail})` : ""} |`),
  ].join("\n");
}

// ---------- stage chung cho IMPLEMENTING / REMEDIATING ----------

type WorkCheck =
  | { kind: "ok"; changed: string[]; flags: Flags; results: GateResult[] }
  | { kind: "out"; outcome: Outcome };

function checkWork(ctx: Ctx, runId: string): WorkCheck {
  const ws = readWorkspace(ctx, runId);
  if (!ws) return { kind: "out", outcome: block(ctx, runId, "mất workspace.json (worktree)") };
  let plan: Plan;
  try {
    plan = readPlan(ctx, runId);
  } catch (e) {
    return { kind: "out", outcome: block(ctx, runId, (e as Error).message) };
  }
  const changed = ctx.ports.changedFiles(ws.path);
  if (changed.length === 0) {
    return { kind: "out", outcome: wait("chưa có thay đổi nào trong worktree; agent làm xong thì chạy advance") };
  }
  const violations = checkScope(changed, plan.scope.files, ctx.scope);
  if (violations.length > 0) {
    const reason = `file ngoài scope: ${violations.map((v) => `${v.file} (${v.reason})`).join(", ")}`;
    audit(ctx, runId, "error", reason, { violations });
    return { kind: "out", outcome: block(ctx, runId, reason) };
  }
  const reqs = readJson<Requirements>(art(ctx, runId, "requirements.json"));
  const uiFiles = changed.filter(isUiPath);
  if (uiFiles.length > 0 && !reqs?.has_ui) {
    const reason = `sửa giao diện (${uiFiles.join(", ")}) nhưng requirements.has_ui=false: chưa qua bước thiết kế`;
    audit(ctx, runId, "error", reason);
    return { kind: "out", outcome: block(ctx, runId, reason) };
  }
  const flags = computeFlags(changed, plan, ctx.scope);
  const results = runGates(ctx, runId, ws.path, selectGates(ctx.gates, flags, { quickOnly: true }));
  writeJson(art(ctx, runId, "implementation-report.json"), {
    changed_files: changed,
    flags,
    gates: results,
    generated_at: ctx.ports.now(),
  });
  if (!requiredGatesGreen(results)) {
    const failing = results.filter((r) => r.status === "fail").map((r) => r.name);
    const run = loadRun(ctx.root, runId);
    const rr = recordRetry(run, `${run.state}:${failing.join("+")}`, ctx.budgets);
    if (!rr.ok) {
      audit(ctx, runId, "budget", rr.reason);
      return { kind: "out", outcome: block(ctx, runId, rr.reason) };
    }
    saveRun(ctx.root, rr.run);
    audit(ctx, runId, "retry", `gate nhanh đỏ: ${failing.join(", ")}`);
    return { kind: "out", outcome: wait(`gate nhanh đỏ: ${failing.join(", ")}. Agent sửa rồi chạy advance lại`) };
  }
  return { kind: "ok", changed, flags, results };
}

// ---------- tóm tắt cho approval package ----------

function planSummary(reqs: Requirements, plan: Plan): string {
  const ids = reqs.requirements.map((r) => r.id);
  const covered = ids.filter((id) => plan.requirements_covered.includes(id));
  return [
    `## Độ phủ requirement: ${covered.length}/${ids.length}`,
    list(reqs.requirements.map((r) => `${r.id}: ${r.text}`)),
    "",
    "## File được phép sửa (allowlist, bị thực thi tự động)",
    list(plan.scope.files),
    "",
    "## Cờ rủi ro",
    `- Đổi nội dung học: ${plan.scope.touches_learning_content ? "CÓ" : "không"}`,
    `- Đổi schema localStorage: ${plan.scope.changes_storage_schema ? "CÓ" : "không"}`,
    `- Đổi dependency: ${plan.scope.changes_dependencies ? "CÓ" : "không"}`,
    "",
    "## Task",
    list(plan.tasks.map((t) => `${t.id} (${t.agent}): ${t.title}`)),
    "",
    "## Rủi ro",
    list(plan.risks.map((r) => `[${r.level}] ${r.description}`)),
    "",
    "## Ngoài phạm vi",
    list(plan.out_of_scope),
    "",
    ...(reqs.open_questions?.length ? ["## Câu hỏi còn mở", list(reqs.open_questions)] : []),
  ].join("\n");
}

interface DesignsFile {
  project_id: string;
  design_system?: string;
  recommended?: string;
  options: {
    id: string;
    title: string;
    summary: string;
    approach: string;
    tradeoffs: string;
    screens: { name: string; stitch_screen_id: string; preview: string; html?: string }[];
  }[];
}

const isUiPath = (f: string) => f.startsWith("src/app/") || f.startsWith("src/components/");

/** Lỗi của designs.json; mảng rỗng nghĩa là hợp lệ. Kiểm bằng file thật trên đĩa, không tin lời agent. */
export function designErrors(ctx: Ctx, runId: string): string[] {
  let data: unknown;
  try {
    data = readJson(art(ctx, runId, "designs.json"));
  } catch (e) {
    return [(e as Error).message];
  }
  if (data === undefined) return ["chưa có designs.json (agent ui-designer)"];
  const errors = validateWithSchema("design.schema.json", data, ctx.aiDir);
  if (errors.length > 0) return errors;
  const d = data as DesignsFile;
  const out: string[] = [];
  const ids = d.options.map((o) => o.id);
  if (new Set(ids).size !== ids.length) out.push("id phương án bị trùng");
  if (d.recommended && !ids.includes(d.recommended)) out.push(`recommended "${d.recommended}" không có trong options`);
  const fingerprints = new Map<string, string>();
  for (const o of d.options) {
    const hashes: string[] = [];
    for (const sc of o.screens) {
      for (const [rel, isPreview] of [[sc.preview, true], ...(sc.html ? [[sc.html, false]] : [])] as [string, boolean][]) {
        if (!rel.startsWith("designs/") || rel.split("/").includes("..")) {
          out.push(`${o.id}: đường dẫn "${rel}" phải nằm trong artifacts/designs/`);
          continue;
        }
        const file = art(ctx, runId, rel);
        if (!existsSync(file)) {
          out.push(`${o.id}: thiếu file ${rel}`);
          continue;
        }
        if (isPreview) hashes.push(sha256File(file));
      }
    }
    const fp = hashes.sort().join("+");
    const clash = fingerprints.get(fp);
    if (fp && clash) out.push(`phương án ${o.id} có ảnh y hệt phương án ${clash}`);
    else if (fp) fingerprints.set(fp, o.id);
  }
  return out;
}

function summaryFor(ctx: Ctx, runId: string, cp: Checkpoint): string {
  switch (cp) {
    case 1: {
      const reqs = readJson<Requirements>(art(ctx, runId, "requirements.json"));
      if (!reqs) throw new Error("mất requirements.json");
      return planSummary(reqs, readPlan(ctx, runId));
    }
    case 2: {
      const rep = readJson<{ changed_files: string[]; flags: Flags; gates: GateResult[] }>(
        art(ctx, runId, "implementation-report.json")
      );
      if (!rep) throw new Error("mất implementation-report.json");
      return [
        "## File thay đổi",
        list(rep.changed_files),
        "",
        "## Cờ cần duyệt",
        `- Đổi nội dung học: ${rep.flags.touches_learning_content ? "CÓ" : "không"}`,
        `- Đổi schema localStorage: ${rep.flags.changes_storage_schema ? "CÓ" : "không"}`,
        `- Đổi dependency: ${rep.flags.changes_dependencies ? "CÓ" : "không"}`,
        "",
        "## Gate nhanh",
        gateTable(rep.gates),
      ].join("\n");
    }
    case 5: {
      const d = readJson<DesignsFile>(art(ctx, runId, "designs.json"));
      if (!d) throw new Error("mất designs.json");
      return [
        `Stitch project: \`${d.project_id}\`${d.design_system ? ` · design system: \`${d.design_system}\`` : ""}`,
        d.recommended ? `Agent đề xuất: **${d.recommended}** (chỉ là gợi ý, bạn quyết định)` : "Agent không đề xuất phương án nào.",
        "",
        ...d.options.flatMap((o) => [
          `## Phương án ${o.id}: ${o.title}`,
          o.summary,
          "",
          `- Hướng tiếp cận: ${o.approach}`,
          `- Đánh đổi: ${o.tradeoffs}`,
          "- Màn hình:",
          ...o.screens.map((sc) => `  - ${sc.name} (Stitch \`${sc.stitch_screen_id}\`): artifacts/${sc.preview}`),
          "",
        ]),
        "Chọn bằng: `--design <id>` khi approve.",
      ].join("\n");
    }
    case 6: {
      const rel = readJson<{ version: string; summary: string; changelog: string[]; verification: string[]; known_issues: string[]; rollback: string }>(
        art(ctx, runId, "release.json")
      );
      if (!rel) throw new Error("mất release.json");
      return [
        `## Phiên bản đề xuất: ${rel.version}`,
        rel.summary,
        "",
        "## Changelog",
        list(rel.changelog),
        "",
        "## Đã kiểm chứng",
        list(rel.verification),
        "",
        "## Vấn đề đã biết",
        list(rel.known_issues),
        "",
        "## Cách hoàn tác",
        rel.rollback,
        "",
        "Chấp nhận nghĩa là cho phép merge nhánh. Agent không deploy; merge và triển khai do bạn làm.",
      ].join("\n");
    }
    default:
      return `## Finding còn mở\n${findingTable(collectFindings(ctx.root, runId, ctx.aiDir))}`;
  }
}

// ---------- các stage ----------

function handle(ctx: Ctx, runId: string): Outcome {
  const run = loadRun(ctx.root, runId);

  switch (run.state) {
    case "CREATED":
      return mv(ctx, runId, "ANALYZING", {});

    case "ANALYZING": {
      let data: unknown;
      try {
        data = readJson(art(ctx, runId, "requirements.json"));
      } catch (e) {
        return wait((e as Error).message);
      }
      if (data === undefined) return wait("requirements.json (agent product-analyst)");
      const errors = validateWithSchema("requirements.schema.json", data, ctx.aiDir);
      if (errors.length > 0) return wait(`requirements.json không hợp lệ: ${errors.join("; ")}`);
      const hasUi = (data as Requirements).has_ui;
      return mv(ctx, runId, hasUi ? "DESIGNING" : "PLANNING", {
        requirementsValid: true,
        requirementsHasUi: hasUi,
      });
    }

    case "DESIGNING": {
      const errors = designErrors(ctx, runId);
      if (errors.length > 0) return wait(`designs.json chưa đạt: ${errors.join("; ")}`);
      createApprovalPackage(ctx.root, runId, 5, summaryFor(ctx, runId, 5), ctx.ports.now(), ctx.aiDir);
      return mv(ctx, runId, "WAITING_DESIGN_SELECTION", { designsValid: true });
    }

    case "PLANNING": {
      let plan: Plan;
      try {
        plan = readPlan(ctx, runId);
      } catch (e) {
        return wait(`${(e as Error).message} (agent architect)`);
      }
      const reqs = readJson<Requirements>(art(ctx, runId, "requirements.json"));
      if (!reqs) return wait("mất requirements.json");
      if (reqs.has_ui) {
        const sel = readJson<{ id: string }>(art(ctx, runId, "selected-design.json"));
        if (!sel) return block(ctx, runId, "feature có UI nhưng chưa có selected-design.json");
        if (plan.design_ref !== sel.id) {
          return wait(`plan.design_ref phải là "${sel.id}" (phương án thiết kế đã chọn)`);
        }
      }
      const missing = reqs.requirements.map((r) => r.id).filter((id) => !plan.requirements_covered.includes(id));
      if (missing.length > 0) return wait(`plan chưa phủ requirement: ${missing.join(", ")}`);
      createApprovalPackage(ctx.root, runId, 1, summaryFor(ctx, runId, 1), ctx.ports.now(), ctx.aiDir);
      return mv(ctx, runId, "WAITING_PLAN_APPROVAL", { planValid: true, planCoversAllRequirements: true });
    }

    case "PREPARING": {
      let ws = readWorkspace(ctx, runId);
      if (!ws) {
        if (!ctx.ports.isRepoClean()) {
          return wait("working tree chính chưa sạch: commit hoặc stash rồi chạy advance lại");
        }
        ws = ctx.ports.createWorktree(run.taskId);
        writeJson(art(ctx, runId, "workspace.json"), ws);
        audit(ctx, runId, "worktree", `tạo worktree ${ws.path} (branch ${ws.branch})`, { base: ws.baseSha });
      }
      let baseline = readJson<{ gates: GateResult[] }>(art(ctx, runId, "baseline-report.json"));
      if (!baseline) {
        const gates = runGates(ctx, runId, ws.path, selectGates(ctx.gates, {}));
        baseline = { gates };
        writeJson(art(ctx, runId, "baseline-report.json"), { gates, findings: [] });
      }
      if (!requiredGatesGreen(baseline.gates)) {
        const bad = baseline.gates.filter((g) => g.status === "fail").map((g) => g.name).join(", ");
        return block(ctx, runId, `baseline đỏ trước khi sửa: ${bad}`);
      }
      return mv(ctx, runId, "IMPLEMENTING", { worktreeClean: true, baselineGreen: true });
    }

    case "IMPLEMENTING": {
      const c = checkWork(ctx, runId);
      if (c.kind === "out") return c.outcome;
      return mv(ctx, runId, "IMPLEMENTATION_CHECK", { diffInScope: true, quickGatesGreen: true });
    }

    case "IMPLEMENTATION_CHECK": {
      const rep = readJson<{ changed_files: string[]; flags: Flags; gates: GateResult[] }>(
        art(ctx, runId, "implementation-report.json")
      );
      if (!rep) return block(ctx, runId, "mất implementation-report.json");
      const facts: Facts = {
        touchesLearningContent: rep.flags.touches_learning_content,
        changesStorageSchema: rep.flags.changes_storage_schema,
        changesDependencies: rep.flags.changes_dependencies,
      };
      if (!needsImplementationReview(facts)) return mv(ctx, runId, "TESTING", facts);
      createApprovalPackage(ctx.root, runId, 2, summaryFor(ctx, runId, 2), ctx.ports.now(), ctx.aiDir);
      return mv(ctx, runId, "WAITING_IMPL_REVIEW", facts);
    }

    case "TESTING": {
      const ws = readWorkspace(ctx, runId);
      if (!ws) return block(ctx, runId, "mất workspace.json (worktree)");
      let plan: Plan;
      try {
        plan = readPlan(ctx, runId);
      } catch (e) {
        return block(ctx, runId, (e as Error).message);
      }
      const changed = ctx.ports.changedFiles(ws.path);
      const violations = checkScope(changed, plan.scope.files, ctx.scope);
      if (violations.length > 0) {
        const reason = `file ngoài scope: ${violations.map((v) => v.file).join(", ")}`;
        audit(ctx, runId, "error", reason, { violations });
        return block(ctx, runId, reason);
      }
      // Review cũ hết hiệu lực khi code đổi: lưu lịch sử, bắt reviewer làm lại.
      const reviews = artifactPath(ctx.root, runId, "reviews");
      if (existsSync(reviews)) {
        const hist = artifactPath(ctx.root, runId, "reviews-history");
        mkdirSync(hist, { recursive: true });
        renameSync(reviews, path.join(hist, String(readdirSync(hist).length + 1)));
      }
      writeJson(art(ctx, runId, "tested-fingerprint.json"), { fp: ctx.ports.fingerprint(ws.path) });
      const flags = computeFlags(changed, plan, ctx.scope);
      const results = runGates(ctx, runId, ws.path, selectGates(ctx.gates, flags));
      const findings = gateFindings(results);
      writeJson(art(ctx, runId, "qa-report.json"), { gates: results, findings });
      if (requiredGatesGreen(results)) {
        return mv(ctx, runId, "REVIEWING", { requiredGatesGreen: true });
      }
      return mv(ctx, runId, "TRIAGE", { findings: summarize(findings) });
    }

    case "REVIEWING": {
      const rep = readJson<{ flags: Flags }>(art(ctx, runId, "implementation-report.json"));
      const ws = readWorkspace(ctx, runId);
      if (!rep || !ws) return block(ctx, runId, "mất implementation-report.json hoặc workspace.json");
      const flags = rep.flags;
      const required = [
        "code-reviewer",
        ...(flags.touches_user_journey ? ["design-auditor"] : []),
        ...(flags.touches_learning_content ? ["content-reviewer"] : []),
      ];
      const missing = required.filter((a) => !existsSync(artifactPath(ctx.root, runId, `reviews/${a}.json`)));
      if (missing.length > 0) return wait(`chờ review độc lập từ: ${missing.join(", ")} (artifacts/reviews/<agent>.json)`);
      let findings: SourcedFinding[];
      try {
        for (const a of required) readReport(artifactPath(ctx.root, runId, `reviews/${a}.json`), ctx.aiDir);
        findings = collectFindings(ctx.root, runId, ctx.aiDir);
      } catch (e) {
        return wait((e as Error).message);
      }
      const sum = summarize(findings);
      if (sum.openP0 + sum.openP1 > 0) return mv(ctx, runId, "TRIAGE", { findings: sum });

      // Không blocker: orchestrator commit đúng các file đã qua scope check, rồi trình duyệt cuối.
      const plan = readPlan(ctx, runId);
      const changed = ctx.ports.changedFiles(ws.path);
      const violations = checkScope(changed, plan.scope.files, ctx.scope);
      if (violations.length > 0) {
        return block(ctx, runId, `file ngoài scope: ${violations.map((v) => v.file).join(", ")}`);
      }
      let sha: string;
      try {
        sha = changed.length > 0
          ? ctx.ports.commit(ws.path, changed, `feat(${run.taskId}): ${run.runId}`)
          : ctx.ports.headSha(ws.path);
      } catch (e) {
        audit(ctx, runId, "error", `commit thất bại: ${(e as Error).message}`);
        return block(ctx, runId, `commit thất bại: ${(e as Error).message}`);
      }
      writeJson(art(ctx, runId, "workspace.json"), { ...ws, commit: sha });
      const reqs = readJson<Requirements>(art(ctx, runId, "requirements.json"));
      const qa = readReport(art(ctx, runId, "qa-report.json"), ctx.aiDir);
      const gateRows = (qa?.gates ?? []) as GateResult[];
      const known = findings.filter((f) => !f.resolved && f.severity === "P2");
      const pr = renderTemplate(
        "pr-summary.md",
        {
          title: `Giao: ${run.taskId}`,
          run_id: run.runId,
          branch: ws.branch,
          commit: sha,
          requirements: reqs
            ? list(reqs.requirements.map((r) => `${r.id}: ${r.text}`))
            : "- (không đọc được requirements)",
          changed_files: list(changed.length ? changed : ["(đã commit ở vòng trước)"]),
          gates: gateTable(gateRows),
          reviews: list(required.map((a) => `${a}: ${findings.filter((f) => f.source === a && !f.resolved).length} finding mở`)),
          known_issues: findingTable(known),
        },
        ctx.aiDir
      );
      writeText(art(ctx, runId, "pr-summary.md"), pr);
      createApprovalPackage(ctx.root, runId, 4, summaryFor(ctx, runId, 4), ctx.ports.now(), ctx.aiDir);
      return mv(ctx, runId, "WAITING_FINAL_APPROVAL", { reviewBlockers: 0, findings: sum });
    }

    case "TRIAGE": {
      let findings: SourcedFinding[];
      try {
        findings = collectFindings(ctx.root, runId, ctx.aiDir);
      } catch (e) {
        return wait((e as Error).message);
      }
      const sum = summarize(findings);
      if (sum.openP0 + sum.openP1 + sum.openP2 === 0) {
        return wait("không còn finding nào mở để triage; kiểm tra lại báo cáo");
      }
      if (sum.allInScope) {
        if (remediationExhausted(run, ctx.budgets)) {
          const reason = `đã dùng hết ${ctx.budgets.max_remediation_rounds} vòng remediation`;
          audit(ctx, runId, "budget", reason);
          return block(ctx, runId, reason);
        }
        return mv(ctx, runId, "REMEDIATING", { findings: sum, maxRemediationRounds: ctx.budgets.max_remediation_rounds });
      }
      const plan = renderTemplate(
        "remediation-plan.md",
        {
          run_id: runId,
          rounds: String(run.remediationRounds),
          findings: findingTable(findings),
          scope_impact: list(findings.filter((f) => !f.resolved && !f.in_scope).map((f) => `${f.id}: ${f.title}`)),
        },
        ctx.aiDir
      );
      writeText(art(ctx, runId, "remediation-plan.md"), plan);
      createApprovalPackage(ctx.root, runId, 3, summaryFor(ctx, runId, 3), ctx.ports.now(), ctx.aiDir);
      return mv(ctx, runId, "WAITING_REMEDIATION_APPROVAL", { findings: sum });
    }

    case "REMEDIATING": {
      const ws = readWorkspace(ctx, runId);
      const tested = readJson<{ fp: string }>(art(ctx, runId, "tested-fingerprint.json"));
      if (ws && tested && ctx.ports.fingerprint(ws.path) === tested.fp) {
        return wait("chưa có thay đổi mới kể từ lần test gần nhất; agent sửa finding rồi chạy advance");
      }
      const c = checkWork(ctx, runId);
      if (c.kind === "out") return c.outcome;
      return mv(ctx, runId, "TESTING", {});
    }

    case "RELEASING": {
      const ws = readWorkspace(ctx, runId);
      if (!ws?.commit) return block(ctx, runId, "mất commit của nhánh feature (workspace.json)");
      let data: unknown;
      try {
        data = readJson(art(ctx, runId, "release.json"));
      } catch (e) {
        return wait((e as Error).message);
      }
      const notes = art(ctx, runId, "release-notes.md");
      if (data === undefined || !existsSync(notes)) {
        return wait("release.json và release-notes.md (agent release-manager)");
      }
      const errors = validateWithSchema("release.schema.json", data, ctx.aiDir);
      if (errors.length > 0) return wait(`release.json không hợp lệ: ${errors.join("; ")}`);
      if ((data as { commit: string }).commit !== ws.commit) {
        return wait(`release.json.commit phải là ${ws.commit} (commit đã qua review)`);
      }
      // Sau request_changes ở checkpoint 6: cần release-notes mới thì mới trình duyệt lại.
      const prev = readJson<{ artifact_sha256: string }>(
        path.join(runPath(ctx.root, runId), "approvals", "6-package.json")
      );
      if (prev && prev.artifact_sha256 === sha256File(notes)) {
        return wait("release-notes.md chưa đổi sau yêu cầu sửa; agent cập nhật rồi chạy advance");
      }
      createApprovalPackage(ctx.root, runId, 6, summaryFor(ctx, runId, 6), ctx.ports.now(), ctx.aiDir);
      return mv(ctx, runId, "WAITING_RELEASE_ACCEPT", { releaseValid: true });
    }

    case "READY_TO_MERGE": {
      const ws = readWorkspace(ctx, runId);
      const confirmed = existsSync(art(ctx, runId, "merged.json"));
      if (confirmed || (ws && ctx.ports.isMerged(ws.branch, ws.baseSha))) {
        return mv(ctx, runId, "COMPLETED", { prMerged: true });
      }
      return wait("merge PR thủ công, sau đó chạy confirm-merged (hoặc advance nếu merge không squash)");
    }

    case "BLOCKED":
      return wait(`BLOCKED: ${run.blockedReason ?? "(không rõ)"}. Dùng resume hoặc cancel`);

    default: {
      const cp = checkpointForState(run.state);
      if (cp) {
        // Artifact đổi sau khi sinh package: sinh lại để quyết định gắn đúng bản hiện tại.
        const metaFile = path.join(runPath(ctx.root, runId), "approvals", `${cp}-package.json`);
        const meta = readJson<{ artifact_sha256: string }>(metaFile);
        const artFile = art(ctx, runId, CHECKPOINTS[cp].artifact);
        try {
          if (!meta || !existsSync(artFile) || sha256File(artFile) !== meta.artifact_sha256) {
            createApprovalPackage(ctx.root, runId, cp, summaryFor(ctx, runId, cp), ctx.ports.now(), ctx.aiDir);
            audit(ctx, runId, "approval", `sinh lại approval package checkpoint ${cp} do artifact đổi`);
          }
        } catch (e) {
          return wait((e as Error).message);
        }
        return wait(`quyết định của người dùng ở checkpoint ${cp} (xem approvals/${cp}-package.md)`);
      }
      return wait(`không có hành động cho state ${run.state}`);
    }
  }
}

/** Chạy các bước tự động đến khi cần agent, người duyệt hoặc run kết thúc. */
export function advance(ctx: Ctx, runId: string): AdvanceResult {
  const log: string[] = [];
  let waitingFor: string | undefined;
  for (let i = 0; i < 40; i++) {
    let run = loadRun(ctx.root, runId);
    if (TERMINAL_STATES.includes(run.state)) break;
    if (TIMED_STAGES.includes(run.state) && stageTimedOut(run, ctx.ports.now(), ctx.budgets)) {
      const reason = `stage ${run.state} quá ${ctx.budgets.max_stage_minutes} phút`;
      audit(ctx, runId, "timeout", reason);
      block(ctx, runId, reason);
      log.push(`BLOCKED: ${reason}`);
      continue;
    }
    const before = run.state;
    const out = handle(ctx, runId);
    run = loadRun(ctx.root, runId);
    if (run.state !== before) log.push(`${before} → ${run.state}`);
    if (!out.moved) {
      waitingFor = out.waitingFor;
      break;
    }
  }
  const final = loadRun(ctx.root, runId);
  return { state: final.state, log, waitingFor };
}

// ---------- adapter cho executor (Kiro): "bước tiếp theo là gì" ----------

export interface NextAction {
  state: State;
  kind: "agent" | "human" | "orchestrator" | "done";
  message: string;
  agents: { name: string; briefing: string; tier: string; model: string }[];
  warnings: string[];
  /** Các agent trong `agents` độc lập nhau: giao cho sub-agent chạy song song, mỗi agent một phiên riêng. */
  parallel?: boolean;
  /** IMPLEMENTING/REMEDIATING: task nhóm theo wave. Trong một wave chạy song song, giữa các wave chạy tuần tự. */
  waves?: { wave: number; tasks: { id: string; title: string; agent: string; files: string[] }[] }[];
  /** Checkpoint cần người duyệt (kind = human). */
  checkpoint?: number;
}

export function nextAction(
  ctx: Ctx,
  runId: string,
  opts: { record?: boolean; model?: string } = {}
): NextAction {
  const record = opts.record !== false;
  const run = loadRun(ctx.root, runId);
  if (TERMINAL_STATES.includes(run.state)) {
    return { state: run.state, kind: "done", message: `Run đã kết thúc (${run.state}).`, agents: [], warnings: [] };
  }
  const cp = checkpointForState(run.state);
  if (cp) {
    return {
      state: run.state,
      kind: "human",
      message: `Chờ người dùng duyệt checkpoint ${cp}: đọc approvals/${cp}-package.md rồi chạy approve, request-changes hoặc reject.`,
      agents: [],
      warnings: [],
      checkpoint: cp,
    };
  }
  const stage = stageFor(loadWorkflow("feature-development", ctx.aiDir), run.state);
  if (!stage) {
    return {
      state: run.state,
      kind: "orchestrator",
      message: run.state === "BLOCKED" ? `BLOCKED: ${run.blockedReason}. Dùng resume hoặc cancel.` : "Không cần agent: chạy advance.",
      agents: [],
      warnings: [],
    };
  }
  let names = stage.agents;
  if (run.state === "REVIEWING") {
    const rep = readJson<{ flags: Flags }>(art(ctx, runId, "implementation-report.json"));
    names = names.filter(
      (a) =>
        a === "code-reviewer" ||
        (a === "design-auditor" && rep?.flags.touches_user_journey) ||
        (a === "content-reviewer" && rep?.flags.touches_learning_content)
    );
  }
  if (record) {
    const call = recordAgentCall(run, ctx.budgets);
    if (!call.ok) {
      audit(ctx, runId, "budget", call.reason);
      block(ctx, runId, call.reason);
      return { state: "BLOCKED", kind: "orchestrator", message: `BLOCKED: ${call.reason}`, agents: [], warnings: [] };
    }
    saveRun(ctx.root, call.run);
  }
  const ws = readWorkspace(ctx, runId);
  const where = ws && ["IMPLEMENTING", "REMEDIATING", "REVIEWING"].includes(run.state)
    ? ` Worktree: ${ws.path}.`
    : "";
  const sel = readJson<{ id: string }>(art(ctx, runId, "selected-design.json"));
  const design = sel && run.state !== "DESIGNING" ? ` Thiết kế đã chọn: ${sel.id} (artifacts/designs/).` : "";
  const models = loadModels(ctx.aiDir);
  const agents = names.map((name) => ({
    name,
    briefing: agentBriefing(name, ctx.aiDir),
    ...modelFor(models, name),
  }));

  // Model đã dùng cho việc implement trong run này (do người dùng khai khi chạy next --model).
  const warnings: string[] = [];
  if (opts.model && run.state === "REVIEWING" && models.warn_reviewer_same_model_as_implementer) {
    const implModels = new Set(
      readAudit(ctx.root, runId)
        .filter((e) => e.type === "agent_call" && ["IMPLEMENTING", "REMEDIATING"].includes(String(e.detail?.state)))
        .map((e) => e.detail?.model_used)
        .filter((m): m is string => typeof m === "string")
    );
    if (implModels.has(opts.model)) {
      warnings.push(`Reviewer dùng cùng model "${opts.model}" với bước implement; nên dùng model khác để review độc lập hơn.`);
    }
  }
  if (record) {
    audit(ctx, runId, "agent_call", `giao việc cho ${names.join(", ")}`, {
      state: run.state,
      agents: names,
      recommended: Object.fromEntries(agents.map((a) => [a.name, `${a.tier}:${a.model}`])),
      model_used: opts.model ?? null,
    });
  }
  let waves: NextAction["waves"];
  if (run.state === "IMPLEMENTING" || run.state === "REMEDIATING") {
    try {
      const groups = new Map<number, { id: string; title: string; agent: string; files: string[] }[]>();
      readPlan(ctx, runId).tasks.forEach((t, i) => {
        const w = t.wave ?? 1000 + i; // task không khai wave chạy riêng, theo thứ tự plan
        groups.set(w, [...(groups.get(w) ?? []), { id: t.id, title: t.title, agent: t.agent, files: t.files ?? [] }]);
      });
      waves = [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([wave, tasks]) => ({ wave, tasks }));
    } catch {
      waves = undefined;
    }
  }
  return {
    state: run.state,
    kind: "agent",
    message: `${stage.instruction}${where}${design} Artifacts: ${artifactsDir(ctx.root, runId)}. Khi xong chạy advance.`,
    agents,
    warnings,
    parallel: run.state === "REVIEWING" && agents.length > 1,
    ...(waves ? { waves } : {}),
  };
}


export { CHECKPOINTS };
export type { Checkpoint };
