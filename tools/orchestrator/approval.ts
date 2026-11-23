import { existsSync, mkdirSync, readdirSync, renameSync } from "node:fs";
import path from "node:path";
import { loadFindingSummary } from "./findings";
import type { Decision, Facts, State } from "./machine";
import { AI_DIR, loadBudgets, validateWithSchema } from "./policy";
import { transitionRun } from "./run";
import { appendAudit, loadRun } from "./store";
import { renderTemplate } from "./templates";
import {
  artifactPath,
  readJson,
  runPath,
  sha256File,
  writeJson,
  writeText,
} from "./util";

export type Checkpoint = 1 | 2 | 3 | 4 | 5 | 6;

export const CHECKPOINTS: Record<
  Checkpoint,
  { state: State; artifact: string; title: string }
> = {
  1: { state: "WAITING_PLAN_APPROVAL", artifact: "plan.json", title: "Checkpoint #1: Duyệt plan" },
  2: { state: "WAITING_IMPL_REVIEW", artifact: "implementation-report.json", title: "Checkpoint #2: Duyệt implementation" },
  3: { state: "WAITING_REMEDIATION_APPROVAL", artifact: "remediation-plan.md", title: "Checkpoint #3: Duyệt remediation" },
  4: { state: "WAITING_FINAL_APPROVAL", artifact: "pr-summary.md", title: "Checkpoint #4: Kiểm tra kết quả (verify output)" },
  6: { state: "WAITING_RELEASE_ACCEPT", artifact: "release-notes.md", title: "Checkpoint #6: Chấp nhận phát hành (accept release)" },
  5: { state: "WAITING_DESIGN_SELECTION", artifact: "designs.json", title: "Checkpoint D: Chọn phương án thiết kế UI/UX (Stitch)" },
};

export function checkpointForState(state: State): Checkpoint | undefined {
  return (Object.keys(CHECKPOINTS) as unknown as string[])
    .map(Number)
    .find((n) => CHECKPOINTS[n as Checkpoint].state === state) as Checkpoint | undefined;
}

const approvalsDir = (root: string, runId: string) =>
  path.join(runPath(root, runId), "approvals");

interface PackageMeta {
  checkpoint: Checkpoint;
  artifact: string;
  artifact_sha256: string;
  created_at: string;
}

/** Sinh approval package (R2.1): ghi hash của artifact tại thời điểm trình duyệt. */
export function createApprovalPackage(
  root: string,
  runId: string,
  checkpoint: Checkpoint,
  summary: string,
  now: string,
  aiDir = AI_DIR
): { markdownPath: string; sha256: string } {
  const cp = CHECKPOINTS[checkpoint];
  const artifactFile = artifactPath(root, runId, cp.artifact);
  if (!existsSync(artifactFile)) {
    throw new Error(`Chưa có artifact ${cp.artifact} để trình duyệt`);
  }
  const sha = sha256File(artifactFile);
  const dir = approvalsDir(root, runId);
  const md = renderTemplate(
    "approval-package.md",
    {
      title: cp.title,
      run_id: runId,
      checkpoint: String(checkpoint),
      artifact: `artifacts/${cp.artifact}`,
      sha256: sha,
      created_at: now,
      summary,
      commands: [
        `npm run ai -- approve ${runId} --checkpoint ${checkpoint} --by <tên>`,
        `npm run ai -- request-changes ${runId} --checkpoint ${checkpoint} --by <tên> --feedback "<lý do>"`,
        `npm run ai -- reject ${runId} --checkpoint ${checkpoint} --by <tên> --feedback "<lý do>"`,
      ].join("\n"),
    },
    aiDir
  );
  const markdownPath = path.join(dir, `${checkpoint}-package.md`);
  writeText(markdownPath, md);
  const meta: PackageMeta = {
    checkpoint,
    artifact: cp.artifact,
    artifact_sha256: sha,
    created_at: now,
  };
  writeJson(path.join(dir, `${checkpoint}-package.json`), meta);
  return { markdownPath, sha256: sha };
}

export interface DecisionInput {
  checkpoint: Checkpoint;
  decision: Decision;
  approver: string;
  feedback?: string;
  /** Bắt buộc khi approve checkpoint 5: id phương án thiết kế được chọn. */
  design?: string;
}

export type DecisionResult =
  | { ok: true; state: State; reason?: string }
  | { ok: false; error: string };

const TARGET: Record<Checkpoint, Record<Decision, State>> = {
  1: { approve: "PREPARING", request_changes: "PLANNING", reject: "CANCELLED" },
  2: { approve: "TESTING", request_changes: "IMPLEMENTING", reject: "CANCELLED" },
  3: { approve: "REMEDIATING", request_changes: "TRIAGE", reject: "REVIEWING" },
  4: { approve: "RELEASING", request_changes: "REMEDIATING", reject: "CANCELLED" },
  6: { approve: "READY_TO_MERGE", request_changes: "RELEASING", reject: "CANCELLED" },
  5: { approve: "PLANNING", request_changes: "DESIGNING", reject: "CANCELLED" },
};

/**
 * Ghi quyết định rồi thử chuyển state. Từ chối khi: sai checkpoint, artifact đổi sau khi
 * sinh package, thiếu feedback. Mọi quyết định (kể cả bị từ chối) đều vào audit.
 */
export function recordDecision(
  root: string,
  runId: string,
  input: DecisionInput,
  now: string = new Date().toISOString(),
  aiDir = AI_DIR
): DecisionResult {
  const fail = (error: string): DecisionResult => {
    appendAudit(root, {
      ts: now,
      runId,
      type: "approval",
      actor: "human",
      reason: `từ chối ghi quyết định: ${error}`,
      detail: { checkpoint: input.checkpoint, decision: input.decision, approver: input.approver },
    });
    return { ok: false, error };
  };

  const cp = CHECKPOINTS[input.checkpoint];
  if (!cp) return fail("checkpoint phải từ 1 đến 6");
  const run = loadRun(root, runId);
  if (run.state !== cp.state) {
    return fail(`run đang ở ${run.state}, không phải ${cp.state}`);
  }
  if (!input.approver.trim()) return fail("thiếu người duyệt (--by)");
  if (input.decision !== "approve" && !input.feedback?.trim()) {
    return fail("reject và request_changes bắt buộc có feedback");
  }

  const dir = approvalsDir(root, runId);
  const meta = readJson<PackageMeta>(path.join(dir, `${input.checkpoint}-package.json`));
  if (!meta) return fail("chưa có approval package; chạy advance để sinh");
  const artifactFile = artifactPath(root, runId, cp.artifact);
  if (!existsSync(artifactFile)) return fail(`mất artifact ${cp.artifact}`);
  const current = sha256File(artifactFile);
  if (current !== meta.artifact_sha256) {
    return fail("artifact đã đổi sau khi sinh package; chạy advance để sinh package mới");
  }

  let designSelectionValid: boolean | undefined;
  if (input.checkpoint === 5 && input.decision === "approve") {
    if (!input.design?.trim()) return fail("approve thiết kế bắt buộc có --design <id>");
    const designs = readJson<{ options: { id: string }[] }>(artifactFile);
    designSelectionValid = !!designs?.options.some((o) => o.id === input.design);
    if (!designSelectionValid) {
      return fail(`phương án "${input.design}" không có trong designs.json`);
    }
  }

  const record = {
    run_id: runId,
    checkpoint: input.checkpoint,
    artifact: cp.artifact,
    artifact_sha256: meta.artifact_sha256,
    decision: input.decision,
    approver: input.approver,
    at: now,
    ...(input.feedback ? { feedback: input.feedback } : {}),
    ...(designSelectionValid ? { selected_design: input.design } : {}),
  };
  const errors = validateWithSchema("approval.schema.json", record, aiDir);
  if (errors.length > 0) return fail(`bản ghi duyệt sai schema: ${errors.join("; ")}`);

  const existing = existsSync(dir)
    ? readdirSync(dir).filter((f) => new RegExp(`^${input.checkpoint}-decision-`).test(f)).length
    : 0;
  writeJson(path.join(dir, `${input.checkpoint}-decision-${existing + 1}.json`), record);
  appendAudit(root, {
    ts: now,
    runId,
    type: "approval",
    actor: "human",
    reason: input.feedback,
    detail: { ...record },
  });

  const findings = loadFindingSummary(root, runId, aiDir);
  const facts: Facts = {
    approval: {
      checkpoint: input.checkpoint,
      decision: input.decision,
      artifactSha256: meta.artifact_sha256,
      feedback: input.feedback,
    },
    currentArtifactSha256: current,
    designSelectionValid,
    findings,
    maxRemediationRounds: loadBudgets(aiDir).max_remediation_rounds,
  };

  // Từ chối remediation khi còn P0/P1: không được quay lại review, phải BLOCKED.
  let target = TARGET[input.checkpoint][input.decision];
  if (input.checkpoint === 3 && input.decision === "reject" && (findings.openP0 > 0 || findings.openP1 > 0)) {
    target = "BLOCKED";
    facts.reason = "người dùng từ chối remediation nhưng còn finding P0/P1";
  }

  const r = transitionRun(root, runId, target, facts, "human", now);
  if (!r.ok) return { ok: false, error: r.reason };
  if (input.checkpoint === 5 && input.decision === "approve") {
    writeJson(artifactPath(root, runId, "selected-design.json"), {
      id: input.design,
      by: input.approver,
      at: now,
      designs_sha256: meta.artifact_sha256,
    });
  }
  if (input.checkpoint === 5 && input.decision === "request_changes") archiveDesigns(root, runId);
  return { ok: true, state: r.run.state, reason: r.audit.reason };
}

/** Cất bộ thiết kế cũ vào designs-history để agent phải tạo lại bộ mới. */
function archiveDesigns(root: string, runId: string): void {
  const hist = artifactPath(root, runId, "designs-history");
  mkdirSync(hist, { recursive: true });
  const n = String(readdirSync(hist).length + 1);
  const dest = path.join(hist, n);
  mkdirSync(dest, { recursive: true });
  for (const name of ["designs.json", "designs"]) {
    const src = artifactPath(root, runId, name);
    if (existsSync(src)) renameSync(src, path.join(dest, name));
  }
}
