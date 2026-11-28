import { describe, it, expect } from "vitest";
import {
  STORAGE_KEY,
  SCHEMA_VERSION,
  createMemoryStore,
  createInitialProgress,
  loadProgress,
  saveProgress,
  finalizeRoundAttempt,
} from "@/lib/storage";
import type { Attempt } from "@/types";

const LEGACY = {
  schemaVersion: 1,
  unlockedRoundIds: ["round-1", "round-2", "round-3"],
  bestByRound: {
    "round-1": { score: 180, timeMs: 90000, achievedAtMs: 1700000000000 },
    "round-2": { score: 150, timeMs: 120000, achievedAtMs: 1700000100000 },
  },
  attempts: [],
  activeAttemptId: null,
};

function lessonAttempt(roundId: string, correct: number): Attempt {
  const ids = Array.from({ length: 20 }, (_, i) => `q${i}`);
  const evaluationsById: Attempt["evaluationsById"] = {};
  ids.forEach((id, i) => {
    evaluationsById[id] = { correct: i < correct, score: i < correct ? 10 : 0 };
  });
  return {
    id: `att-${roundId}`,
    mode: "round",
    roundId,
    questionIds: ids,
    answersById: {},
    evaluationsById,
    currentIndex: 20,
    startedAtMs: 1000,
    endedAtMs: 61000,
    status: "finished",
    audioFallbackIds: [],
  };
}

describe("localStorage cũ english-garden:progress:v1", () => {
  it("khóa và schemaVersion không đổi", () => {
    expect(STORAGE_KEY).toBe("english-garden:progress:v1");
    expect(SCHEMA_VERSION).toBe(1);
  });

  it("nạp dữ liệu cũ (schemaVersion 1) đọc đúng, không phục hồi/mất dữ liệu", () => {
    const store = createMemoryStore();
    store.setItem("english-garden:progress:v1", JSON.stringify(LEGACY));
    const r = loadProgress(store);
    expect(r.recovered).toBe(false);
    expect(r.mode).toBe("persistent");
    expect(r.progress).toEqual(LEGACY);
  });

  it("dữ liệu cũ + khóa lạ (vd đề thi thử, lesson-0N) vẫn đọc được", () => {
    const store = createMemoryStore();
    const withExtra = {
      ...LEGACY,
      bestByRound: { ...LEGACY.bestByRound, "lesson-01": { score: 160, timeMs: 1, achievedAtMs: 2 } },
      someFutureKey: { x: 1 },
    };
    store.setItem(STORAGE_KEY, JSON.stringify(withExtra));
    const r = loadProgress(store);
    expect(r.recovered).toBe(false);
    expect(r.progress.unlockedRoundIds).toEqual(LEGACY.unlockedRoundIds);
    expect(r.progress.bestByRound["round-1"].score).toBe(180);
    expect(r.progress.bestByRound["lesson-01"].score).toBe(160);
  });
});

describe("bestByRound lưu id lesson-0N", () => {
  it("ghi best theo id lesson-0N, giữ best cũ của vòng thi, không đổi unlockedRoundIds", () => {
    const base = loadProgressFrom(LEGACY);
    const p = finalizeRoundAttempt(base, lessonAttempt("lesson-01", 17), "round-4");
    expect(p.bestByRound["lesson-01"]).toMatchObject({ score: 170, timeMs: 60000 });
    expect(p.bestByRound["round-1"].score).toBe(180);
    expect(p.unlockedRoundIds).toEqual(LEGACY.unlockedRoundIds);
    expect(p.schemaVersion).toBe(1);
  });

  it("lưu rồi nạp lại giữ nguyên id lesson-0N", () => {
    const store = createMemoryStore();
    const p = finalizeRoundAttempt(createInitialProgress(), lessonAttempt("lesson-03", 15));
    expect(saveProgress(store, p)).toBe("persistent");
    const back = loadProgress(store);
    expect(back.recovered).toBe(false);
    expect(Object.keys(back.progress.bestByRound)).toEqual(["lesson-03"]);
    expect(back.progress.bestByRound["lesson-03"].score).toBe(150);
  });

  it("làm lại điểm thấp hơn không hạ best của bài", () => {
    let p = finalizeRoundAttempt(createInitialProgress(), lessonAttempt("lesson-02", 18));
    p = finalizeRoundAttempt(p, { ...lessonAttempt("lesson-02", 10), id: "att-2" });
    expect(p.bestByRound["lesson-02"].score).toBe(180);
  });
});

function loadProgressFrom(obj: unknown) {
  const store = createMemoryStore();
  store.setItem(STORAGE_KEY, JSON.stringify(obj));
  return loadProgress(store).progress;
}
