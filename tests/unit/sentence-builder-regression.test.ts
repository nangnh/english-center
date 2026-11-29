// T-14 — hồi quy cho run 2026-11-28-sentence-builder.
// So với main b004527: dữ liệu cũ, khóa lưu trữ, tiến bộ cũ và dependency không đổi.
// lesson-rounds.json đổi có chủ đích (D-1) nên KHÔNG so ở đây.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  STORAGE_KEY,
  SCHEMA_VERSION,
  createMemoryStore,
  loadProgress,
  saveProgress,
} from "@/lib/storage";
import { computeBadges } from "@/lib/badges";
import { getQuestion } from "@/data";
import type { Attempt, Progress } from "@/types";

const ROOT = process.cwd();
const BASE = "b004527";

function gitShow(path: string): string | null {
  try {
    return execFileSync("git", ["show", `${BASE}:${path}`], {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}

const readNow = (path: string): unknown => JSON.parse(readFileSync(join(ROOT, path), "utf8"));

type WithId = { id: string };
const byId = <T extends WithId>(arr: T[]): Map<string, T> => new Map(arr.map((x) => [x.id, x]));

const gitOk = gitShow("src/data/questions.json") !== null;

describe("T-14 dữ liệu cũ khớp BASE b004527", () => {
  // CI checkout nông (fetch-depth 1) không có BASE: bỏ qua như legacy-questions-unchanged.test.ts.
  // Ở local vẫn bắt buộc đọc được BASE để không bỏ qua im lặng.
  it.skipIf(!!process.env.CI && !gitOk)("git BASE đọc được (không bỏ qua im lặng)", () => {
    expect(gitOk).toBe(true);
  });

  for (const path of [
    "src/data/questions.json",
    "src/data/odd-questions.json",
    "src/data/mock-exam.json",
    "src/data/lessons.json",
  ]) {
    it.skipIf(!gitOk)(`${path} deep-equal BASE`, () => {
      const base = JSON.parse(gitShow(path) as string) as unknown;
      const now = readNow(path);
      expect(now).toEqual(base);
      if (Array.isArray(base)) {
        const b = byId(base as WithId[]);
        const n = byId(now as WithId[]);
        expect([...n.keys()]).toEqual([...b.keys()]);
        for (const [id, q] of b) expect(n.get(id), id).toEqual(q);
      }
    });
  }

  it.skipIf(!gitOk)("mọi câu g- trong lesson-questions.json giữ nguyên theo id", () => {
    const base = (JSON.parse(gitShow("src/data/lesson-questions.json") as string) as WithId[]).filter((q) =>
      q.id.startsWith("g-")
    );
    const now = byId((readNow("src/data/lesson-questions.json") as WithId[]).filter((q) => q.id.startsWith("g-")));
    expect(base.length).toBeGreaterThan(0);
    for (const q of base) expect(now.get(q.id), q.id).toEqual(q);
    // Không thêm câu g- mới, không xóa câu g- nào.
    expect([...now.keys()].sort()).toEqual(base.map((q) => q.id).sort());
  });

  it.skipIf(!gitOk)("package.json dependencies/devDependencies khớp BASE", () => {
    const base = JSON.parse(gitShow("package.json") as string) as Record<string, unknown>;
    const now = readNow("package.json") as Record<string, unknown>;
    expect(now.dependencies).toEqual(base.dependencies);
    expect(now.devDependencies).toEqual(base.devDependencies);
  });
});

describe("T-14 lưu trữ cũ vẫn dùng được", () => {
  it("STORAGE_KEY và schemaVersion không đổi", () => {
    expect(STORAGE_KEY).toBe("english-garden:progress:v1");
    expect(SCHEMA_VERSION).toBe(1);
  });

  const OLD_IDS = ["g-003", "g-005", "g-010", "g-016"];
  const active: Attempt = {
    id: "att-old-lesson-01",
    mode: "round",
    roundId: "lesson-01",
    questionIds: OLD_IDS,
    answersById: { "g-003": { kind: "choice", optionId: "a" } },
    evaluationsById: { "g-003": { correct: true, score: 10 } },
    currentIndex: 1,
    startedAtMs: 1_700_000_000_000,
    status: "playing",
    audioFallbackIds: [],
  };
  const OLD: Progress = {
    schemaVersion: 1,
    unlockedRoundIds: ["round-1"],
    bestByRound: { "lesson-01": { score: 170, timeMs: 60000, achievedAtMs: 1_699_000_000_000 } },
    attempts: [active],
    activeAttemptId: active.id,
  };

  it("tiến bộ cũ (best lesson-01 + lượt đang làm với id cũ) nạp nguyên vẹn", () => {
    const store = createMemoryStore();
    store.setItem("english-garden:progress:v1", JSON.stringify(OLD));
    const r = loadProgress(store);
    expect(r.recovered).toBe(false);
    expect(r.mode).toBe("persistent");
    expect(r.progress).toEqual(OLD);
    expect(r.progress.activeAttemptId).toBe(active.id);
    const att = r.progress.attempts.find((a) => a.id === r.progress.activeAttemptId);
    expect(att?.questionIds).toEqual(OLD_IDS);
  });

  it("các id cũ trong lượt đang làm vẫn tra được câu hỏi", () => {
    for (const id of OLD_IDS) expect(getQuestion(id), id).toBeDefined();
  });

  it("huy hiệu lesson-1-done vẫn giữ sau khi nạp và lưu lại", () => {
    const store = createMemoryStore();
    store.setItem(STORAGE_KEY, JSON.stringify(OLD));
    const loaded = loadProgress(store).progress;
    expect(computeBadges(loaded).find((b) => b.id === "lesson-1-done")?.earned).toBe(true);
    expect(saveProgress(store, loaded)).toBe("persistent");
    const again = loadProgress(store);
    expect(again.recovered).toBe(false);
    expect(again.progress).toEqual(OLD);
    expect(computeBadges(again.progress).find((b) => b.id === "lesson-1-done")?.earned).toBe(true);
  });
});
