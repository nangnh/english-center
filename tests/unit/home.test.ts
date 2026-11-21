import { describe, it, expect } from "vitest";
import { computeHomeState } from "@/lib/home";
import { createInitialProgress } from "@/lib/storage";
import { ROUNDS } from "@/data";
import type { Attempt, Progress } from "@/types";

function withProgress(patch: Partial<Progress>): Progress {
  return { ...createInitialProgress(), ...patch };
}

function playingAttempt(roundId: string, currentIndex: number): Attempt {
  return {
    id: "att-1",
    mode: "round",
    roundId,
    questionIds: Array.from({ length: 20 }, (_, i) => `q${i}`),
    answersById: {},
    evaluationsById: {},
    currentIndex,
    startedAtMs: 0,
    deadlineMs: 1_800_000,
    status: "playing",
    audioFallbackIds: [],
  };
}

describe("computeHomeState", () => {
  it("lần đầu: vòng 1 là vòng hiện tại, các vòng còn lại khóa", () => {
    const s = computeHomeState(createInitialProgress(), ROUNDS);
    expect(s.targetRoundId).toBe("round-1");
    expect(s.targetNumber).toBe(1);
    expect(s.resume).toBeNull();
    expect(s.nodes[0].state).toBe("current");
    expect(s.nodes.slice(1).every((n) => n.state === "locked")).toBe(true);
  });

  it("vòng đã đạt ≥150 là done, vòng mở kế tiếp là current", () => {
    const s = computeHomeState(
      withProgress({
        unlockedRoundIds: ["round-1", "round-2", "round-3"],
        bestByRound: {
          "round-1": { score: 180, timeMs: 1, achievedAtMs: 1 },
          "round-2": { score: 160, timeMs: 1, achievedAtMs: 1 },
        },
      }),
      ROUNDS
    );
    expect(s.nodes[0]).toMatchObject({ state: "done", bestScore: 180 });
    expect(s.nodes[1]).toMatchObject({ state: "done", bestScore: 160 });
    expect(s.nodes[2].state).toBe("current");
    expect(s.nodes[3].state).toBe("locked");
    expect(s.targetRoundId).toBe("round-3");
  });

  it("vòng chưa đạt vẫn là current và hiện điểm tốt nhất", () => {
    const s = computeHomeState(
      withProgress({
        bestByRound: { "round-1": { score: 90, timeMs: 1, achievedAtMs: 1 } },
      }),
      ROUNDS
    );
    expect(s.nodes[0]).toMatchObject({ state: "current", bestScore: 90 });
  });

  it("lượt vòng đang dở được ưu tiên và cho biết câu đang làm", () => {
    const att = playingAttempt("round-1", 7);
    const s = computeHomeState(
      withProgress({
        unlockedRoundIds: ["round-1", "round-2"],
        bestByRound: { "round-1": { score: 200, timeMs: 1, achievedAtMs: 1 } },
        attempts: [att],
        activeAttemptId: att.id,
      }),
      ROUNDS
    );
    expect(s.targetRoundId).toBe("round-1");
    expect(s.resume).toEqual({ questionNumber: 8, total: 20 });
    expect(s.nodes[0].state).toBe("current");
    expect(s.nodes[1].state).toBe("open");
  });

  it("bỏ qua lượt dở của vòng không còn mở khóa", () => {
    const att = playingAttempt("round-5", 3);
    const s = computeHomeState(
      withProgress({ attempts: [att], activeAttemptId: att.id }),
      ROUNDS
    );
    expect(s.targetRoundId).toBe("round-1");
    expect(s.resume).toBeNull();
  });

  it("qua hết 8 vòng: không còn vòng hiện tại", () => {
    const bests = Object.fromEntries(
      ROUNDS.map((r) => [r.id, { score: 150, timeMs: 1, achievedAtMs: 1 }])
    );
    const s = computeHomeState(
      withProgress({
        unlockedRoundIds: ROUNDS.map((r) => r.id),
        bestByRound: bests,
      }),
      ROUNDS
    );
    expect(s.allPassed).toBe(true);
    expect(s.targetRoundId).toBeNull();
    expect(s.nodes.every((n) => n.state === "done")).toBe(true);
  });
});
