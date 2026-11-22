import type { Budgets } from "./policy";
import type { RunState } from "./machine";

type Counters = NonNullable<RunState["counters"]>;

function counters(run: RunState): Counters {
  return run.counters ?? { agentCalls: 0, retries: {} };
}

export type BudgetResult =
  | { ok: true; run: RunState }
  | { ok: false; reason: string };

/** Mỗi lần giao việc cho agent tính 1 lượt (R6.1). */
export function recordAgentCall(run: RunState, b: Budgets): BudgetResult {
  const c = counters(run);
  if (c.agentCalls >= b.max_agent_calls_per_run) {
    return {
      ok: false,
      reason: `vượt ${b.max_agent_calls_per_run} lượt gọi agent trong một run`,
    };
  }
  return {
    ok: true,
    run: { ...run, counters: { ...c, agentCalls: c.agentCalls + 1 } },
  };
}

/** Ghi một lần thất bại cùng một lỗi. Đủ `max_retries_same_error` lần thì hết ngân sách. */
export function recordRetry(
  run: RunState,
  key: string,
  b: Budgets
): BudgetResult {
  const c = counters(run);
  const n = (c.retries[key] ?? 0) + 1;
  if (n >= b.max_retries_same_error) {
    return {
      ok: false,
      reason: `lỗi "${key}" lặp ${n} lần (tối đa ${b.max_retries_same_error})`,
    };
  }
  return {
    ok: true,
    run: { ...run, counters: { ...c, retries: { ...c.retries, [key]: n } } },
  };
}

export function remediationExhausted(run: RunState, b: Budgets): boolean {
  return run.remediationRounds >= b.max_remediation_rounds;
}

/** `updatedAt` là thời điểm vào state hiện tại. */
export function stageTimedOut(run: RunState, nowIso: string, b: Budgets): boolean {
  const elapsed = Date.parse(nowIso) - Date.parse(run.updatedAt);
  return elapsed > b.max_stage_minutes * 60_000;
}
