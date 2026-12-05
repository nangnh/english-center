// T-6 (REQ-4, REQ-7): chuỗi ngày học, src/lib/review/streak.ts (P-15, P-16, S-3).
// Mốc thời gian theo giờ địa phương: chạy đúng ở mọi TZ.
import { describe, expect, it } from "vitest";
import type { ReviewStore } from "@/types/review";
import { MAX_STUDY_DAYS, currentStreak, last7Days, markStudyDay } from "@/lib/review/streak";

function at(y: number, month: number, d: number, h = 10, mi = 0): number {
  return new Date(y, month - 1, d, h, mi).getTime();
}

function emptyStore(): ReviewStore {
  return { schemaVersion: 1, entries: {}, studyDays: [], streak: { lastDay: null, length: 0 }, lastReviewDoneDay: null };
}

/** Học lần lượt các ngày (y, m, d) lúc 10:00. */
function studyOn(days: [number, number, number][], s = emptyStore()): ReviewStore {
  return days.reduce((acc, [y, m, d]) => markStudyDay(acc, at(y, m, d)), s);
}

describe("markStudyDay", () => {
  it("sổ mới → chuỗi 1", () => {
    const s = markStudyDay(emptyStore(), at(2026, 12, 5));
    expect(s.streak).toEqual({ lastDay: "2026-12-05", length: 1 });
    expect(s.studyDays).toEqual(["2026-12-05"]);
  });

  it("D, D+1, D+2 → 3", () => {
    const s = studyOn([[2026, 12, 5], [2026, 12, 6], [2026, 12, 7]]);
    expect(s.streak.length).toBe(3);
    expect(currentStreak(s, at(2026, 12, 7, 20))).toBe(3);
  });

  it("bỏ D+3, D+4 rồi học D+5 → về 1", () => {
    const s = studyOn([[2026, 12, 5], [2026, 12, 6], [2026, 12, 7], [2026, 12, 10]]);
    expect(s.streak).toEqual({ lastDay: "2026-12-10", length: 1 });
    expect(s.studyDays).toEqual(["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-10"]);
  });

  it("2 lần trong 1 ngày không tăng", () => {
    let s = markStudyDay(emptyStore(), at(2026, 12, 5, 8));
    s = markStudyDay(s, at(2026, 12, 5, 21));
    expect(s.streak.length).toBe(1);
    expect(s.studyDays).toEqual(["2026-12-05"]);
  });

  it("23:59 D và 00:01 D+1 → 2", () => {
    let s = markStudyDay(emptyStore(), at(2026, 12, 5, 23, 59));
    s = markStudyDay(s, at(2026, 12, 6, 0, 1));
    expect(s.streak).toEqual({ lastDay: "2026-12-06", length: 2 });
  });

  it("qua năm và qua DST vẫn nối chuỗi", () => {
    const y = studyOn([[2026, 12, 30], [2026, 12, 31], [2027, 1, 1], [2027, 1, 2]]);
    expect(y.streak).toEqual({ lastDay: "2027-01-02", length: 4 });
    const dst = studyOn([[2026, 3, 7], [2026, 3, 8], [2026, 3, 9], [2026, 10, 31], [2026, 11, 1], [2026, 11, 2]]);
    expect(dst.streak.length).toBe(3);
    const spring = studyOn([[2026, 3, 7], [2026, 3, 8], [2026, 3, 9]]);
    expect(spring.streak.length).toBe(3);
  });

  it("đồng hồ lùi: không ném, chuỗi giữ ≥ 0, không xóa ngày đã ghi", () => {
    const s = studyOn([[2026, 12, 5], [2026, 12, 6], [2026, 12, 7]]);
    let back!: ReviewStore;
    expect(() => {
      back = markStudyDay(s, at(2026, 12, 2));
    }).not.toThrow();
    expect(back.streak).toEqual({ lastDay: "2026-12-07", length: 3 });
    expect(back.studyDays).toEqual(["2026-12-02", "2026-12-05", "2026-12-06", "2026-12-07"]);
    expect(currentStreak(back, at(2026, 12, 2))).toBeGreaterThanOrEqual(0);
    // Đồng hồ chạy tiếp bình thường: hôm sau của lastDay vẫn nối chuỗi.
    expect(markStudyDay(back, at(2026, 12, 8)).streak.length).toBe(4);
  });

  it("length âm (dữ liệu hỏng) không làm chuỗi âm", () => {
    const bad: ReviewStore = { ...emptyStore(), streak: { lastDay: "2026-12-05", length: -4 } };
    expect(currentStreak(bad, at(2026, 12, 5))).toBe(0);
    expect(markStudyDay(bad, at(2026, 12, 6)).streak.length).toBe(1);
    expect(markStudyDay(bad, at(2026, 12, 5)).streak.length).toBe(1);
  });

  it(`studyDays giữ ${MAX_STUDY_DAYS} ngày gần nhất, chuỗi > 60 vẫn đếm đúng`, () => {
    expect(MAX_STUDY_DAYS).toBe(60);
    let s = emptyStore();
    for (let i = 0; i < 75; i += 1) s = markStudyDay(s, at(2026, 11, 1 + i, 9));
    // 01/11/2026 + 74 ngày = 14/01/2027
    expect(s.studyDays).toHaveLength(60);
    expect(s.studyDays[59]).toBe("2027-01-14");
    expect(s.studyDays[0]).toBe("2026-11-16");
    expect(s.streak).toEqual({ lastDay: "2027-01-14", length: 75 });
    expect(currentStreak(s, at(2027, 1, 15))).toBe(75);
  });

  it("không sửa store đầu vào", () => {
    const s0 = emptyStore();
    markStudyDay(s0, at(2026, 12, 5));
    expect(s0).toEqual(emptyStore());
  });
});

describe("currentStreak (P-15)", () => {
  const s = studyOn([[2026, 12, 5], [2026, 12, 6], [2026, 12, 7]]);

  it("học hôm nay → N", () => {
    expect(currentStreak(s, at(2026, 12, 7, 23, 59))).toBe(3);
  });

  it("học hôm qua (chưa học hôm nay) → vẫn N", () => {
    expect(currentStreak(s, at(2026, 12, 8, 0, 1))).toBe(3);
    expect(currentStreak(s, at(2026, 12, 8, 23, 59))).toBe(3);
  });

  it("ngày học gần nhất trước hôm qua → 0", () => {
    expect(currentStreak(s, at(2026, 12, 9, 0, 1))).toBe(0);
    expect(currentStreak(s, at(2027, 2, 1))).toBe(0);
  });

  it("sổ mới → 0", () => {
    expect(currentStreak(emptyStore(), at(2026, 12, 5))).toBe(0);
  });

  it("hôm qua qua năm", () => {
    const y = studyOn([[2026, 12, 31]]);
    expect(currentStreak(y, at(2027, 1, 1, 0, 1))).toBe(1);
    expect(currentStreak(y, at(2027, 1, 2, 0, 1))).toBe(0);
  });
});

describe("last7Days", () => {
  it("7 ngày liên tiếp kết thúc hôm nay, cũ → mới, đánh dấu ngày đã học", () => {
    const s = studyOn([[2026, 11, 20], [2026, 11, 30], [2026, 12, 2], [2026, 12, 5]]);
    const days = last7Days(s, at(2026, 12, 5, 0, 1));
    expect(days).toEqual([
      { day: "2026-11-29", studied: false },
      { day: "2026-11-30", studied: true },
      { day: "2026-12-01", studied: false },
      { day: "2026-12-02", studied: true },
      { day: "2026-12-03", studied: false },
      { day: "2026-12-04", studied: false },
      { day: "2026-12-05", studied: true },
    ]);
  });

  it("qua năm", () => {
    const days = last7Days(emptyStore(), at(2027, 1, 2, 23, 59)).map((d) => d.day);
    expect(days).toEqual([
      "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02",
    ]);
  });

  it("qua DST: không lặp, không thiếu ngày", () => {
    expect(last7Days(emptyStore(), at(2026, 3, 10, 0, 30)).map((d) => d.day)).toEqual([
      "2026-03-04", "2026-03-05", "2026-03-06", "2026-03-07", "2026-03-08", "2026-03-09", "2026-03-10",
    ]);
    expect(last7Days(emptyStore(), at(2026, 11, 3, 23, 30)).map((d) => d.day)).toEqual([
      "2026-10-28", "2026-10-29", "2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02", "2026-11-03",
    ]);
  });
});
