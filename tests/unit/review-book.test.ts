// T-6 (REQ-1, REQ-3): Sổ ôn tập, src/lib/review/book.ts + day.ts.
// Mốc thời gian tạo bằng new Date(y, m, d, h, mi) theo giờ địa phương nên chạy đúng ở mọi TZ.
import { describe, expect, it } from "vitest";
import type { ReviewStore } from "@/types/review";
import {
  GRADUATE_DAYS,
  MAX_ENTRIES,
  MAX_WRONG,
  recordReviewOutcome,
  recordWrong,
} from "@/lib/review/book";
import { addDays, dayKey, diffDays, isDayKey } from "@/lib/review/day";

/** Thời điểm theo giờ địa phương; month 1..12. */
function at(y: number, month: number, d: number, h = 10, mi = 0): number {
  return new Date(y, month - 1, d, h, mi).getTime();
}

function emptyStore(): ReviewStore {
  return { schemaVersion: 1, entries: {}, studyDays: [], streak: { lastDay: null, length: 0 }, lastReviewDoneDay: null };
}

const Q = "g-u1-q1";

describe("day.ts: ngày lịch theo giờ thiết bị", () => {
  it("dayKey dùng giờ địa phương, 23:59 và 00:01 là hai ngày", () => {
    expect(dayKey(at(2026, 12, 5, 23, 59))).toBe("2026-12-05");
    expect(dayKey(at(2026, 12, 6, 0, 1))).toBe("2026-12-06");
    expect(dayKey(at(2026, 12, 6, 0, 0))).toBe("2026-12-06");
  });

  it("qua năm và năm nhuận", () => {
    expect(dayKey(at(2026, 12, 31, 23, 59))).toBe("2026-12-31");
    expect(dayKey(at(2027, 1, 1, 0, 1))).toBe("2027-01-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(diffDays("2026-12-31", "2027-01-01")).toBe(1);
  });

  it("qua mốc DST (Mỹ 08/03/2026, 01/11/2026) vẫn đúng 1 ngày/bước", () => {
    expect(diffDays(dayKey(at(2026, 3, 7, 12)), dayKey(at(2026, 3, 9, 12)))).toBe(2);
    expect(addDays("2026-03-08", 1)).toBe("2026-03-09");
    expect(addDays("2026-11-01", 1)).toBe("2026-11-02");
    expect(dayKey(at(2026, 3, 8, 0, 30))).toBe("2026-03-08");
    expect(dayKey(at(2026, 11, 1, 23, 59))).toBe("2026-11-01");
  });

  it("isDayKey chặn sai dạng, ngày không có thật", () => {
    expect(isDayKey("2026-12-05")).toBe(true);
    expect(isDayKey("2026-02-30")).toBe(false);
    expect(isDayKey("2026-1-5")).toBe(false);
    expect(isDayKey(20261205)).toBe(false);
  });
});

describe("recordWrong", () => {
  it("sổ rỗng → 1 mục wrongCount 1", () => {
    const t = at(2026, 12, 5, 9);
    const s = recordWrong(emptyStore(), Q, t);
    expect(Object.keys(s.entries)).toEqual([Q]);
    expect(s.entries[Q]).toMatchObject({
      wrongCount: 1,
      firstWrongAtMs: t,
      lastWrongAtMs: t,
      lastWrongDay: "2026-12-05",
      correctDays: [],
    });
  });

  it("sai lại → wrongCount 2, lastWrongAtMs là lần 2, firstWrongAtMs giữ", () => {
    const t1 = at(2026, 12, 5, 9);
    const t2 = at(2026, 12, 6, 14);
    const s = recordWrong(recordWrong(emptyStore(), Q, t1), Q, t2);
    expect(s.entries[Q].wrongCount).toBe(2);
    expect(s.entries[Q].lastWrongAtMs).toBe(t2);
    expect(s.entries[Q].firstWrongAtMs).toBe(t1);
    expect(s.entries[Q].lastWrongDay).toBe("2026-12-06");
  });

  it("không sửa store đầu vào", () => {
    const s0 = emptyStore();
    recordWrong(s0, Q, at(2026, 12, 5));
    expect(s0.entries).toEqual({});
  });

  it(`số lần sai dừng ở ${MAX_WRONG}`, () => {
    expect(MAX_WRONG).toBe(99);
    let s = emptyStore();
    for (let i = 0; i < 120; i += 1) s = recordWrong(s, Q, at(2026, 1, 1) + i * 60_000);
    expect(s.entries[Q].wrongCount).toBe(99);
  });

  it(`đầy ${MAX_ENTRIES} mục thì bỏ mục có lần sai gần nhất cũ nhất`, () => {
    expect(MAX_ENTRIES).toBe(100);
    let s = emptyStore();
    const base = at(2026, 6, 1, 8);
    for (let i = 0; i < 100; i += 1) s = recordWrong(s, `q-${String(i).padStart(3, "0")}`, base + i * 60_000);
    expect(Object.keys(s.entries)).toHaveLength(100);
    // q-000 được sai lại muộn nhất → q-001 thành cũ nhất.
    s = recordWrong(s, "q-000", base + 500 * 60_000);
    expect(Object.keys(s.entries)).toHaveLength(100);
    s = recordWrong(s, "new", base + 600 * 60_000);
    expect(Object.keys(s.entries)).toHaveLength(100);
    expect(s.entries.new).toBeDefined();
    expect(s.entries["q-000"]).toBeDefined();
    expect(s.entries["q-001"]).toBeUndefined();
    expect(s.entries["q-002"]).toBeDefined();
  });
});

describe("recordReviewOutcome: ra sổ (P-6) và sai lại (P-9)", () => {
  it(`GRADUATE_DAYS = 2`, () => {
    expect(GRADUATE_DAYS).toBe(2);
  });

  it("sai D → đúng D+1 (1/2) → đúng D+3 ra sổ", () => {
    let s = recordWrong(emptyStore(), Q, at(2026, 12, 5, 9));
    let r = recordReviewOutcome(s, Q, "first-correct", at(2026, 12, 6, 9));
    expect(r.graduated).toBe(false);
    expect(r.store.entries[Q].correctDays).toEqual(["2026-12-06"]);
    expect(r.store.entries[Q].lastReviewedAtMs).toBe(at(2026, 12, 6, 9));
    s = r.store;
    r = recordReviewOutcome(s, Q, "first-correct", at(2026, 12, 8, 9));
    expect(r.graduated).toBe(true);
    expect(r.store.entries[Q]).toBeUndefined();
  });

  it("đúng trong cùng ngày sai không tính tiến độ", () => {
    const s = recordWrong(emptyStore(), Q, at(2026, 12, 5, 9));
    const r1 = recordReviewOutcome(s, Q, "first-correct", at(2026, 12, 5, 11));
    expect(r1.graduated).toBe(false);
    expect(r1.store.entries[Q].correctDays).toEqual([]);
    const r2 = recordReviewOutcome(r1.store, Q, "first-correct", at(2026, 12, 6, 9));
    expect(r2.graduated).toBe(false);
    expect(r2.store.entries[Q].correctDays).toEqual(["2026-12-06"]);
  });

  it("2 lần đúng cùng D+1 chỉ tính 1 ngày", () => {
    let s = recordWrong(emptyStore(), Q, at(2026, 12, 5, 9));
    s = recordReviewOutcome(s, Q, "first-correct", at(2026, 12, 6, 8)).store;
    const r = recordReviewOutcome(s, Q, "first-correct", at(2026, 12, 6, 20));
    expect(r.graduated).toBe(false);
    expect(r.store.entries[Q].correctDays).toEqual(["2026-12-06"]);
  });

  it("D+1 đúng, D+2 sai → tiến độ về 0, D+3 chưa ra, D+4 ra", () => {
    let s = recordWrong(emptyStore(), Q, at(2026, 12, 5, 9));
    s = recordReviewOutcome(s, Q, "first-correct", at(2026, 12, 6, 9)).store;
    const w = recordReviewOutcome(s, Q, "wrong", at(2026, 12, 7, 9));
    expect(w.graduated).toBe(false);
    expect(w.store.entries[Q].correctDays).toEqual([]);
    expect(w.store.entries[Q].wrongCount).toBe(2);
    expect(w.store.entries[Q].lastWrongDay).toBe("2026-12-07");
    expect(w.store.entries[Q].lastReviewedAtMs).toBe(at(2026, 12, 7, 9));
    const d3 = recordReviewOutcome(w.store, Q, "first-correct", at(2026, 12, 8, 9));
    expect(d3.graduated).toBe(false);
    expect(d3.store.entries[Q].correctDays).toEqual(["2026-12-08"]);
    const d4 = recordReviewOutcome(d3.store, Q, "first-correct", at(2026, 12, 9, 9));
    expect(d4.graduated).toBe(true);
    expect(d4.store.entries[Q]).toBeUndefined();
  });

  it("sai 23:59 và đúng 00:01 hôm sau là 2 ngày khác nhau", () => {
    const s = recordWrong(emptyStore(), Q, at(2026, 12, 5, 23, 59));
    const r1 = recordReviewOutcome(s, Q, "first-correct", at(2026, 12, 6, 0, 1));
    expect(r1.store.entries[Q].correctDays).toEqual(["2026-12-06"]);
    const r2 = recordReviewOutcome(r1.store, Q, "first-correct", at(2026, 12, 6, 23, 59));
    expect(r2.graduated).toBe(false);
    const r3 = recordReviewOutcome(r2.store, Q, "first-correct", at(2026, 12, 7, 0, 1));
    expect(r3.graduated).toBe(true);
  });

  it("qua năm: sai 31/12, đúng 01/01 và 03/01 → ra sổ", () => {
    const s = recordWrong(emptyStore(), Q, at(2026, 12, 31, 23, 0));
    const r1 = recordReviewOutcome(s, Q, "first-correct", at(2027, 1, 1, 0, 30));
    expect(r1.store.entries[Q].correctDays).toEqual(["2027-01-01"]);
    expect(recordReviewOutcome(r1.store, Q, "first-correct", at(2027, 1, 3, 9)).graduated).toBe(true);
  });

  it("qua DST: sai 07/03, đúng 08/03 và 09/03 → ra sổ", () => {
    const s = recordWrong(emptyStore(), Q, at(2026, 3, 7, 12));
    const r1 = recordReviewOutcome(s, Q, "first-correct", at(2026, 3, 8, 12));
    expect(r1.store.entries[Q].correctDays).toEqual(["2026-03-08"]);
    expect(recordReviewOutcome(r1.store, Q, "first-correct", at(2026, 3, 9, 12)).graduated).toBe(true);
  });

  it("câu không có trong sổ mà đúng ngay: không đổi gì", () => {
    const s = recordWrong(emptyStore(), Q, at(2026, 12, 5));
    const r = recordReviewOutcome(s, "other", "first-correct", at(2026, 12, 6));
    expect(r.graduated).toBe(false);
    expect(r.store).toEqual(s);
  });

  it("không sửa store đầu vào khi ra sổ", () => {
    let s = recordWrong(emptyStore(), Q, at(2026, 12, 5));
    s = recordReviewOutcome(s, Q, "first-correct", at(2026, 12, 6)).store;
    const snapshot = JSON.parse(JSON.stringify(s));
    recordReviewOutcome(s, Q, "first-correct", at(2026, 12, 7));
    expect(s).toEqual(snapshot);
  });
});
