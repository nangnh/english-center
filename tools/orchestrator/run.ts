import {
  applyTransition,
  type Facts,
  type RunState,
  type State,
  type TransitionResult,
} from "./machine";
import { appendAudit, loadRun, saveRun } from "./store";

/**
 * Chuyển state có lưu: luôn ghi audit (kể cả khi bị từ chối), chỉ lưu state khi thành công.
 */
export function transitionRun(
  root: string,
  runId: string,
  to: State,
  facts: Facts,
  actor: "orchestrator" | "human",
  now: string = new Date().toISOString()
): TransitionResult {
  const run: RunState = loadRun(root, runId);
  const result = applyTransition(run, to, facts, now);
  appendAudit(root, {
    ts: now,
    runId,
    type: result.audit.type,
    actor,
    from: result.audit.from,
    to: result.audit.to,
    reason: result.audit.reason,
  });
  if (result.ok) saveRun(root, result.run);
  return result;
}
