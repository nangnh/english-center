import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { validateWithSchema } from "./policy";
import type { RunState } from "./machine";

export interface AuditEvent {
  ts: string;
  runId: string;
  type:
    | "transition"
    | "transition_rejected"
    | "approval"
    | "gate"
    | "worktree"
    | "agent_call"
    | "error"
    | "retry"
    | "timeout"
    | "budget";
  actor: "orchestrator" | "human" | "agent";
  from?: string;
  to?: string;
  reason?: string;
  detail?: Record<string, unknown>;
}

export function runDir(root: string, runId: string): string {
  return path.join(root, runId);
}

/** Ghi state.json nguyên tử (ghi file tạm rồi đổi tên) để resume an toàn. */
export function saveRun(root: string, run: RunState): void {
  const dir = runDir(root, run.runId);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "state.json");
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(run, null, 2) + "\n", "utf8");
  renameSync(tmp, file);
}

export function loadRun(root: string, runId: string): RunState {
  const file = path.join(runDir(root, runId), "state.json");
  if (!existsSync(file)) throw new Error(`Không tìm thấy run ${runId}`);
  const run = JSON.parse(readFileSync(file, "utf8")) as RunState;
  if (run.version !== 1 || run.runId !== runId) {
    throw new Error(`state.json của run ${runId} không hợp lệ`);
  }
  return run;
}

/** Ghi một dòng vào audit.jsonl (append-only), từ chối nếu sai schema. */
export function appendAudit(
  root: string,
  event: AuditEvent,
  aiDir?: string
): void {
  const errors = validateWithSchema("audit-event.schema.json", event, aiDir);
  if (errors.length > 0) {
    throw new Error(`Audit event không hợp lệ:\n${errors.join("\n")}`);
  }
  const dir = runDir(root, event.runId);
  mkdirSync(dir, { recursive: true });
  appendFileSync(
    path.join(dir, "audit.jsonl"),
    JSON.stringify(event) + "\n",
    "utf8"
  );
}

export function readAudit(root: string, runId: string): AuditEvent[] {
  const file = path.join(runDir(root, runId), "audit.jsonl");
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l) => JSON.parse(l) as AuditEvent);
}
