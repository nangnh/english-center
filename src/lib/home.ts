// Trạng thái hiển thị trang chủ (hero "Học tiếp" + lộ trình vòng).
// Logic thuần, không phụ thuộc UI để test được.
import type { Progress, Round } from "@/types";
import { PASS_SCORE } from "./engine";

export type RoundNodeState = "done" | "current" | "open" | "locked";

export interface RoundNode {
  id: string;
  number: number; // 1-based
  title: string;
  state: RoundNodeState;
  bestScore?: number;
}

export interface HomeState {
  nodes: RoundNode[];
  /** Vòng mà nút "Học tiếp" dẫn tới; null khi đã qua hết các vòng. */
  targetRoundId: string | null;
  targetNumber: number | null;
  /** Có lượt vòng đang làm dở (nút sẽ tiếp tục đúng câu). */
  resume: { questionNumber: number; total: number } | null;
  allPassed: boolean;
}

export function computeHomeState(progress: Progress, rounds: Round[]): HomeState {
  const unlocked = new Set(progress.unlockedRoundIds);
  const passed = (id: string) =>
    (progress.bestByRound[id]?.score ?? -1) >= PASS_SCORE;

  // Lượt vòng đang dở (nếu có) được ưu tiên làm "vòng hiện tại".
  const active = progress.activeAttemptId
    ? progress.attempts.find(
        (a) =>
          a.id === progress.activeAttemptId &&
          a.mode === "round" &&
          a.status === "playing" &&
          a.roundId !== undefined &&
          unlocked.has(a.roundId)
      )
    : undefined;

  let currentId: string | null = active?.roundId ?? null;
  if (!currentId) {
    const firstOpen = rounds.find((r) => unlocked.has(r.id) && !passed(r.id));
    currentId = firstOpen?.id ?? null;
  }

  const nodes: RoundNode[] = rounds.map((r, i) => {
    const best = progress.bestByRound[r.id]?.score;
    let state: RoundNodeState;
    if (!unlocked.has(r.id)) state = "locked";
    else if (r.id === currentId) state = "current";
    else if (passed(r.id)) state = "done";
    else state = "open";
    return { id: r.id, number: i + 1, title: r.titleVi, state, bestScore: best };
  });

  const allPassed = rounds.length > 0 && rounds.every((r) => passed(r.id));
  const targetIdx = currentId ? rounds.findIndex((r) => r.id === currentId) : -1;

  return {
    nodes,
    targetRoundId: currentId,
    targetNumber: targetIdx >= 0 ? targetIdx + 1 : null,
    resume: active
      ? {
          questionNumber: active.currentIndex + 1,
          total: active.questionIds.length,
        }
      : null,
    allPassed,
  };
}
