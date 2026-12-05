// T-6 (REQ-1, REQ-3): chọn câu cho lượt ôn, src/lib/review/pick.ts (P-10).
// Mốc thời gian theo giờ địa phương: chạy đúng ở mọi TZ.
import { describe, expect, it } from "vitest";
import type { ReviewEntry, ReviewStore } from "@/types/review";
import { REVIEW_BATCH_SIZE, dueCount, pickReviewIds, reviewedCorrectToday } from "@/lib/review/pick";
import { recordReviewOutcome, recordWrong } from "@/lib/review/book";
import { dayKey } from "@/lib/review/day";

function at(y: number, month: number, d: number, h = 10, mi = 0): number {
  return new Date(y, month - 1, d, h, mi).getTime();
}

function emptyStore(): ReviewStore {
  return { schemaVersion: 1, entries: {}, studyDays: [], streak: { lastDay: null, length: 0 }, lastReviewDoneDay: null };
}

function entry(lastWrongAtMs: number, wrongCount = 1, lastReviewedAtMs?: number, correctDays: string[] = []): ReviewEntry {
  const e: ReviewEntry = {
    wrongCount,
    firstWrongAtMs: lastWrongAtMs,
    lastWrongAtMs,
    lastWrongDay: dayKey(lastWrongAtMs),
    correctDays,
  };
  if (lastReviewedAtMs !== undefined) e.lastReviewedAtMs = lastReviewedAtMs;
  return e;
}

const all = () => true;
const NOW = at(2026, 12, 10, 9);

describe("pickReviewIds (P-10)", () => {
  it("REVIEW_BATCH_SIZE = 5", () => {
    expect(REVIEW_BATCH_SIZE).toBe(5);
  });

  it("8 mục → 5 id: lâu chưa ôn nhất trước, hòa thì sai nhiều trước, rồi theo id", () => {
    const t1 = at(2026, 12, 1, 9);
    const t2 = at(2026, 12, 2, 9);
    const t3 = at(2026, 12, 3, 9);
    const entries: Record<string, ReviewEntry> = {
      // ôn gần đây (07/12) dù sai từ rất sớm → xếp sau
      a: entry(at(2026, 11, 20, 9), 5, at(2026, 12, 7, 9)),
      // chưa ôn, sai 02/12
      b: entry(t2, 1),
      // ôn sai lần cuối 01/12 (lastReviewedAtMs = lastWrongAtMs)
      c: entry(t1, 2, t1),
      // hòa thời điểm t2 với b, sai nhiều hơn → trước b
      d: entry(t2, 4),
      // hòa t2, cùng wrongCount 1 với b → theo id: b trước e
      e: entry(t2, 1),
      // chưa ôn, sai 03/12
      f: entry(t3, 3),
      // ôn đúng 08/12 (lần ôn muộn hơn lần sai) → sau a
      g: entry(at(2026, 12, 5, 9), 1, at(2026, 12, 8, 9), ["2026-12-08"]),
      // chưa ôn, sai 09/12
      h: entry(at(2026, 12, 9, 9), 1),
    };
    // Thứ tự đầy đủ: c(t1), d(t2,4), b(t2,1), e(t2,1), f(t3), a(07/12), g(08/12), h(09/12)
    expect(pickReviewIds(entries, all, NOW)).toEqual(["c", "d", "b", "e", "f"]);
    expect(pickReviewIds(entries, all, NOW, 8)).toEqual(["c", "d", "b", "e", "f", "a", "g", "h"]);
    expect(dueCount(entries, all, NOW)).toBe(8);
  });

  it("thứ tự không phụ thuộc thứ tự khóa trong object", () => {
    const t = at(2026, 12, 2, 9);
    const x = { z: entry(t, 1), y: entry(t, 1), m: entry(t, 2) };
    const y = { m: entry(t, 2), y: entry(t, 1), z: entry(t, 1) };
    expect(pickReviewIds(x, all, NOW)).toEqual(["m", "y", "z"]);
    expect(pickReviewIds(y, all, NOW)).toEqual(["m", "y", "z"]);
  });

  it("3 mục → 3 id, không lặp", () => {
    const entries = { p: entry(at(2026, 12, 3)), q: entry(at(2026, 12, 1)), r: entry(at(2026, 12, 2)) };
    const ids = pickReviewIds(entries, all, NOW);
    expect(ids).toEqual(["q", "r", "p"]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("id không còn trong ngân hàng bị bỏ, không ném", () => {
    const entries = { gone: entry(at(2026, 12, 1)), keep: entry(at(2026, 12, 2)), gone2: entry(at(2026, 11, 1)) };
    const has = (id: string) => id === "keep";
    expect(() => pickReviewIds(entries, has, NOW)).not.toThrow();
    expect(pickReviewIds(entries, has, NOW)).toEqual(["keep"]);
    expect(dueCount(entries, has, NOW)).toBe(1);
  });

  it("sổ rỗng → [] và n = 0 → []", () => {
    expect(pickReviewIds({}, all, NOW)).toEqual([]);
    expect(pickReviewIds({ a: entry(at(2026, 12, 1)) }, all, NOW, 0)).toEqual([]);
  });
});

describe("bỏ câu đã ôn đúng hôm nay", () => {
  it("đúng hôm nay (ngày khác ngày sai) → bỏ; ngày mai lại có", () => {
    let s = recordWrong(emptyStore(), "q1", at(2026, 12, 9, 9));
    s = recordWrong(s, "q2", at(2026, 12, 9, 10));
    s = recordReviewOutcome(s, "q1", "first-correct", at(2026, 12, 10, 8)).store;
    expect(reviewedCorrectToday(s.entries.q1, NOW)).toBe(true);
    expect(pickReviewIds(s.entries, all, NOW)).toEqual(["q2"]);
    expect(dueCount(s.entries, all, NOW)).toBe(1);
    expect(pickReviewIds(s.entries, all, at(2026, 12, 11, 0, 1))).toEqual(["q2", "q1"]);
  });

  it("đúng hôm nay mà hôm nay cũng là ngày sai (không tính tiến độ) → vẫn bỏ trong hôm nay", () => {
    let s = recordWrong(emptyStore(), "q1", at(2026, 12, 10, 7));
    s = recordReviewOutcome(s, "q1", "first-correct", at(2026, 12, 10, 8)).store;
    expect(s.entries.q1.correctDays).toEqual([]);
    expect(pickReviewIds(s.entries, all, NOW)).toEqual([]);
    expect(pickReviewIds(s.entries, all, at(2026, 12, 11, 9))).toEqual(["q1"]);
  });

  it("ôn sai hôm nay → vẫn ôn được", () => {
    let s = recordWrong(emptyStore(), "q1", at(2026, 12, 9, 9));
    s = recordReviewOutcome(s, "q1", "wrong", at(2026, 12, 10, 8)).store;
    expect(reviewedCorrectToday(s.entries.q1, NOW)).toBe(false);
    expect(pickReviewIds(s.entries, all, NOW)).toEqual(["q1"]);
  });

  it("ôn đúng hôm qua 23:59 → hôm nay 00:01 vẫn ôn được", () => {
    let s = recordWrong(emptyStore(), "q1", at(2026, 12, 8, 9));
    s = recordReviewOutcome(s, "q1", "first-correct", at(2026, 12, 9, 23, 59)).store;
    expect(pickReviewIds(s.entries, all, at(2026, 12, 9, 23, 59))).toEqual([]);
    expect(pickReviewIds(s.entries, all, at(2026, 12, 10, 0, 1))).toEqual(["q1"]);
  });
});
