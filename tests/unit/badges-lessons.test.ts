import { describe, it, expect } from "vitest";
import { LESSON_BADGE_COUNT, computeBadges } from "@/lib/badges";
import { LESSONS } from "@/data";
import { createInitialProgress } from "@/lib/storage";
import type { BestRecord, Progress } from "@/types";

const best = (score: number): BestRecord => ({ score, timeMs: 1000, achievedAtMs: 0 });

function withBests(bests: Record<string, BestRecord>): Progress {
  const p = createInitialProgress();
  p.bestByRound = bests;
  return p;
}

const earned = (p: Progress, id: string) => computeBadges(p).find((b) => b.id === id)?.earned;

describe("huy hiệu bài học lesson-N-done", () => {
  it("số huy hiệu bài = LESSONS.length, mỗi bài đúng một huy hiệu lesson-N-done, chưa đạt khi tiến bộ rỗng", () => {
    const badges = computeBadges(createInitialProgress());
    const lessonBadges = badges.filter((b) => /^lesson-\d+-done$/.test(b.id));
    expect(LESSONS.length).toBeGreaterThan(0);
    expect(lessonBadges).toHaveLength(LESSONS.length);
    expect(LESSON_BADGE_COUNT).toBe(LESSONS.length);
    for (const lesson of LESSONS) {
      const matches = badges.filter((x) => x.id === `lesson-${lesson.unit}-done`);
      expect(matches).toHaveLength(1);
      expect(matches[0].earned).toBe(false);
    }
    // Không có huy hiệu bài thừa (Unit không thuộc LESSONS).
    const units = new Set(LESSONS.map((l) => `lesson-${l.unit}-done`));
    for (const b of lessonBadges) expect(units.has(b.id)).toBe(true);
  });

  it("đạt khi ≥150 (150 và 200)", () => {
    expect(earned(withBests({ "lesson-01": best(150) }), "lesson-1-done")).toBe(true);
    expect(earned(withBests({ "lesson-04": best(200) }), "lesson-4-done")).toBe(true);
  });

  it("không đạt khi <150 (140, 0)", () => {
    expect(earned(withBests({ "lesson-01": best(140) }), "lesson-1-done")).toBe(false);
    expect(earned(withBests({ "lesson-02": best(0) }), "lesson-2-done")).toBe(false);
  });

  it("mỗi huy hiệu chỉ theo bài của nó", () => {
    const p = withBests({ "lesson-02": best(170) });
    expect(earned(p, "lesson-2-done")).toBe(true);
    expect(earned(p, "lesson-1-done")).toBe(false);
    expect(earned(p, "lesson-3-done")).toBe(false);
    expect(earned(p, "lesson-4-done")).toBe(false);
  });

  it("vòng bài không làm đạt huy hiệu vòng thi (first-pass, perfect)", () => {
    const p = withBests({ "lesson-01": best(200) });
    expect(earned(p, "first-pass")).toBe(false);
    expect(earned(p, "perfect")).toBe(false);
  });

  it("vòng thi ≥150 không làm đạt huy hiệu bài", () => {
    const p = withBests({ "round-1": best(200) });
    expect(earned(p, "first-pass")).toBe(true);
    expect(earned(p, "lesson-1-done")).toBe(false);
  });
});
