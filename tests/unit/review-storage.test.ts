// T-10 (REQ-8, REQ-10): Sổ ôn tập lưu ở khóa riêng, không chạm tiến bộ/khóa khác, không ném lỗi.
import { describe, it, expect, beforeEach } from "vitest";
import {
  REVIEW_STORAGE_KEY,
  REVIEW_SCHEMA_VERSION,
  clearReviewStore,
  createEmptyReviewStore,
  loadReviewStore,
  saveReviewStore,
  updateReviewStore,
} from "@/lib/review/storage";
import { MAX_ENTRIES, MAX_WRONG } from "@/lib/review/book";
import { MAX_STUDY_DAYS } from "@/lib/review/streak";
import { addDays } from "@/lib/review/day";
import type { ReviewEntry, ReviewStore } from "@/types/review";
import {
  STORAGE_KEY,
  SCHEMA_VERSION,
  createMemoryStore,
  loadProgress,
  type KeyValueStore,
} from "@/lib/storage";
import { MOCK_EXAM_STORAGE_KEY } from "@/lib/mockExamStorage";
import { GAMES_STORAGE_KEY } from "@/lib/games/storage";
import { PHONICS_STORAGE_KEY } from "@/lib/phonics/storage";
import { SOUND_KEY } from "@/components/useSettings";
import { LOCK_KEY } from "@/lib/tabs";

const PROGRESS_V1 = {
  schemaVersion: 1,
  unlockedRoundIds: ["round-1", "round-2"],
  bestByRound: {
    "round-1": { score: 180, timeMs: 90000, achievedAtMs: 1700000000000 },
    "lesson-03": { score: 120, timeMs: 60000, achievedAtMs: 1700000200000 },
  },
  attempts: [],
  activeAttemptId: null,
};
const PROGRESS_RAW = JSON.stringify(PROGRESS_V1);

function failingStore(): KeyValueStore {
  const boom = () => {
    throw new Error("blocked");
  };
  return { getItem: boom, setItem: boom, removeItem: boom };
}

function quotaStore(): KeyValueStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

/** Ghi được nhưng đọc lỗi. */
function getFailStore(): KeyValueStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: () => {
      throw new Error("SecurityError");
    },
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

const entry = (over: Partial<ReviewEntry> = {}): ReviewEntry => ({
  wrongCount: 1,
  firstWrongAtMs: 1000,
  lastWrongAtMs: 1000,
  lastWrongDay: "2026-12-01",
  correctDays: [],
  ...over,
});

const storeWith = (over: Partial<ReviewStore> = {}): ReviewStore => ({
  ...createEmptyReviewStore(),
  ...over,
});

const putRaw = (kv: KeyValueStore, value: unknown) =>
  kv.setItem(REVIEW_STORAGE_KEY, typeof value === "string" ? value : JSON.stringify(value));

let kv: KeyValueStore;
beforeEach(() => {
  clearReviewStore(null); // xóa bộ nhớ tạm dùng chung của module
  kv = createMemoryStore();
});

describe("review storage: khóa riêng và khóa cũ giữ nguyên", () => {
  it("khóa riêng, version 1", () => {
    expect(REVIEW_STORAGE_KEY).toBe("english-garden:review:v1");
    expect(REVIEW_SCHEMA_VERSION).toBe(1);
  });

  it("các khóa hiện có giữ tên và khác khóa review", () => {
    expect(STORAGE_KEY).toBe("english-garden:progress:v1");
    expect(SCHEMA_VERSION).toBe(1);
    expect(MOCK_EXAM_STORAGE_KEY).toBe("english-garden:mock-exam:v1");
    expect(GAMES_STORAGE_KEY).toBe("english-garden:games:v1");
    expect(PHONICS_STORAGE_KEY).toBe("english-garden:phonics:v1");
    expect(SOUND_KEY).toBe("english-garden:sound-on:v1");
    expect(LOCK_KEY).toBe("english-garden:active-lock:v1");
    const others = [
      STORAGE_KEY,
      MOCK_EXAM_STORAGE_KEY,
      GAMES_STORAGE_KEY,
      PHONICS_STORAGE_KEY,
      SOUND_KEY,
      LOCK_KEY,
    ];
    expect(others).not.toContain(REVIEW_STORAGE_KEY);
  });

  it("mọi thao tác không đổi từng ký tự các khóa khác; loadProgress vẫn đọc được fixture v1", () => {
    kv.setItem(STORAGE_KEY, PROGRESS_RAW);
    kv.setItem(GAMES_STORAGE_KEY, "games-raw");
    kv.setItem(PHONICS_STORAGE_KEY, "phonics-raw");
    kv.setItem(MOCK_EXAM_STORAGE_KEY, "mock-raw");
    kv.setItem(SOUND_KEY, "1");
    kv.setItem(LOCK_KEY, "lock-raw");
    const check = () => {
      expect(kv.getItem(STORAGE_KEY)).toBe(PROGRESS_RAW);
      expect(kv.getItem(GAMES_STORAGE_KEY)).toBe("games-raw");
      expect(kv.getItem(PHONICS_STORAGE_KEY)).toBe("phonics-raw");
      expect(kv.getItem(MOCK_EXAM_STORAGE_KEY)).toBe("mock-raw");
      expect(kv.getItem(SOUND_KEY)).toBe("1");
      expect(kv.getItem(LOCK_KEY)).toBe("lock-raw");
    };
    loadReviewStore(kv);
    check();
    saveReviewStore(kv, storeWith({ entries: { q1: entry() }, studyDays: ["2026-12-01"] }));
    check();
    updateReviewStore(kv, (s) => ({ ...s, entries: { ...s.entries, q2: entry() } }));
    check();
    putRaw(kv, "{hỏng");
    loadReviewStore(kv);
    check();
    clearReviewStore(kv);
    check();
    const loaded = loadProgress(kv);
    expect(loaded.recovered).toBe(false);
    expect(loaded.progress.unlockedRoundIds).toEqual(["round-1", "round-2"]);
    expect(loaded.progress.bestByRound["lesson-03"]?.score).toBe(120);
    expect(loaded.progress.attempts).toEqual([]);
  });

  it("chỉ ghi/xóa vào khóa review", () => {
    const writes: string[] = [];
    const spy: KeyValueStore = {
      getItem: (k) => kv.getItem(k),
      setItem: (k, v) => {
        writes.push(k);
        kv.setItem(k, v);
      },
      removeItem: (k) => {
        writes.push(k);
        kv.removeItem(k);
      },
    };
    saveReviewStore(spy, storeWith({ entries: { q1: entry() } }));
    updateReviewStore(spy, (s) => ({ ...s, lastReviewDoneDay: "2026-12-02" }));
    clearReviewStore(spy);
    expect(writes.length).toBeGreaterThan(0);
    expect(new Set(writes)).toEqual(new Set([REVIEW_STORAGE_KEY]));
  });
});

describe("review storage: lưu/đọc", () => {
  it("trống khi chưa có dữ liệu", () => {
    const res = loadReviewStore(kv);
    expect(res.store).toEqual(createEmptyReviewStore());
    expect(res.mode).toBe("persistent");
    expect(res.recovered).toBe(false);
    expect(res.message).toBeUndefined();
  });

  it("lưu rồi đọc lại đúng, ghi JSON schemaVersion 1", () => {
    const store = storeWith({
      entries: {
        q1: entry({
          wrongCount: 3,
          lastReviewedAtMs: 5000,
          focusPairIds: ["a", "b"],
          correctDays: ["2026-12-03"],
        }),
      },
      studyDays: ["2026-12-01", "2026-12-02"],
      streak: { lastDay: "2026-12-02", length: 2 },
      lastReviewDoneDay: "2026-12-02",
    });
    expect(saveReviewStore(kv, store)).toBe("persistent");
    const res = loadReviewStore(kv);
    expect(res.store).toEqual(store);
    expect(res.recovered).toBe(false);
    expect(JSON.parse(kv.getItem(REVIEW_STORAGE_KEY) as string).schemaVersion).toBe(1);
  });
});

describe("review storage: dữ liệu hỏng", () => {
  it("JSON hỏng -> rỗng, recovered, không ném, khóa progress không đổi", () => {
    kv.setItem(STORAGE_KEY, PROGRESS_RAW);
    putRaw(kv, "{không phải json");
    const res = loadReviewStore(kv);
    expect(res.store).toEqual(createEmptyReviewStore());
    expect(res.recovered).toBe(true);
    expect(res.message).toBeTruthy();
    expect(kv.getItem(STORAGE_KEY)).toBe(PROGRESS_RAW);
  });

  it.each([
    ["sai schemaVersion", { schemaVersion: 2, entries: { q1: entry() } }],
    ["thiếu schemaVersion", { entries: { q1: entry() } }],
    ["schemaVersion là chuỗi", { schemaVersion: "1", entries: {} }],
    ["entries là mảng", { schemaVersion: 1, entries: [] }],
    ["thiếu entries", { schemaVersion: 1 }],
    ["gốc là mảng", []],
    ["gốc là null", null],
    ["gốc là số", 42],
  ])("%s -> rỗng, recovered", (_n, value) => {
    kv.setItem(STORAGE_KEY, PROGRESS_RAW);
    putRaw(kv, value);
    const res = loadReviewStore(kv);
    expect(res.store).toEqual(createEmptyReviewStore());
    expect(res.recovered).toBe(true);
    expect(kv.getItem(STORAGE_KEY)).toBe(PROGRESS_RAW);
  });

  it.each([
    ["wrongCount 0", { wrongCount: 0 }],
    ["wrongCount 100", { wrongCount: MAX_WRONG + 1 }],
    ["wrongCount thập phân", { wrongCount: 1.5 }],
    ["wrongCount chuỗi", { wrongCount: "2" }],
    ["firstWrongAtMs âm", { firstWrongAtMs: -1 }],
    ["lastWrongAtMs chuỗi", { lastWrongAtMs: "1" }],
    ["lastWrongDay sai dạng", { lastWrongDay: "01/12/2026" }],
    ["lastWrongDay ngày không có", { lastWrongDay: "2026-02-30" }],
    ["correctDays không phải mảng", { correctDays: "2026-12-02" }],
    ["correctDays có phần tử sai", { correctDays: ["2026-12-02", "x"] }],
    ["lastReviewedAtMs sai kiểu", { lastReviewedAtMs: "5" }],
    ["focusPairIds sai kiểu", { focusPairIds: [1, 2] }],
  ])("mục sai kiểu (%s) bị lọc, mục tốt giữ lại, recovered", (_n, bad) => {
    putRaw(kv, {
      schemaVersion: 1,
      entries: { good: entry({ wrongCount: 2 }), bad: { ...entry(), ...bad }, str: "x", nul: null },
    });
    const res = loadReviewStore(kv);
    expect(Object.keys(res.store.entries)).toEqual(["good"]);
    expect(res.store.entries.good.wrongCount).toBe(2);
    expect(res.recovered).toBe(true);
    expect(res.message).toBeTruthy();
  });

  it("khóa câu rỗng hoặc quá dài bị lọc", () => {
    putRaw(kv, {
      schemaVersion: 1,
      entries: { "  ": entry(), ["x".repeat(129)]: entry(), ok: entry() },
    });
    const res = loadReviewStore(kv);
    expect(Object.keys(res.store.entries)).toEqual(["ok"]);
    expect(res.recovered).toBe(true);
  });

  it("studyDays/streak/lastReviewDoneDay sai kiểu: lọc phần sai, giữ phần tốt", () => {
    putRaw(kv, {
      schemaVersion: 1,
      entries: {},
      studyDays: ["2026-12-02", "bad", 5, "2026-12-01", "2026-12-02"],
      streak: { lastDay: "nope", length: 3 },
      lastReviewDoneDay: "xx",
    });
    const res = loadReviewStore(kv);
    expect(res.store.studyDays).toEqual(["2026-12-01", "2026-12-02"]);
    expect(res.store.streak).toEqual({ lastDay: null, length: 0 });
    expect(res.store.lastReviewDoneDay).toBeNull();
    expect(res.recovered).toBe(true);
  });

  it("studyDays không phải mảng -> rỗng, recovered", () => {
    putRaw(kv, { schemaVersion: 1, entries: {}, studyDays: "2026-12-01" });
    const res = loadReviewStore(kv);
    expect(res.store.studyDays).toEqual([]);
    expect(res.recovered).toBe(true);
  });

  it("đọc lại sau khi hỏng không ném và có thể ghi tiếp", () => {
    putRaw(kv, "xxx");
    const res = updateReviewStore(kv, (s) => ({ ...s, entries: { q1: entry() } }));
    expect(Object.keys(res.store.entries)).toEqual(["q1"]);
    const again = loadReviewStore(kv);
    expect(again.recovered).toBe(false);
    expect(Object.keys(again.store.entries)).toEqual(["q1"]);
  });
});

describe("review storage: giới hạn", () => {
  it("quá 100 mục: giữ 100 mục có lần sai gần nhất mới nhất", () => {
    const entries: Record<string, ReviewEntry> = {};
    for (let i = 0; i < MAX_ENTRIES + 20; i++) {
      entries[`q${i}`] = entry({ firstWrongAtMs: 0, lastWrongAtMs: 1000 + i });
    }
    putRaw(kv, { schemaVersion: 1, entries });
    const res = loadReviewStore(kv);
    const ids = Object.keys(res.store.entries);
    expect(ids).toHaveLength(MAX_ENTRIES);
    expect(ids).not.toContain("q0");
    expect(ids).not.toContain("q19");
    expect(ids).toContain("q20");
    expect(ids).toContain(`q${MAX_ENTRIES + 19}`);
    expect(res.recovered).toBe(true);
  });

  it("lưu cũng cắt còn 100 mục", () => {
    const entries: Record<string, ReviewEntry> = {};
    for (let i = 0; i < MAX_ENTRIES + 5; i++) {
      entries[`q${i}`] = entry({ lastWrongAtMs: 1000 + i });
    }
    saveReviewStore(kv, storeWith({ entries }));
    const saved = JSON.parse(kv.getItem(REVIEW_STORAGE_KEY) as string) as ReviewStore;
    expect(Object.keys(saved.entries)).toHaveLength(MAX_ENTRIES);
    expect(saved.entries.q0).toBeUndefined();
    expect(saved.entries[`q${MAX_ENTRIES + 4}`]).toBeDefined();
  });

  it("đúng 100 mục thì không bị coi là hỏng", () => {
    const entries: Record<string, ReviewEntry> = {};
    for (let i = 0; i < MAX_ENTRIES; i++) entries[`q${i}`] = entry({ lastWrongAtMs: i });
    putRaw(kv, { schemaVersion: 1, entries });
    const res = loadReviewStore(kv);
    expect(Object.keys(res.store.entries)).toHaveLength(MAX_ENTRIES);
    expect(res.recovered).toBe(false);
  });

  it("wrongCount 99 hợp lệ, 100 bị lọc", () => {
    putRaw(kv, {
      schemaVersion: 1,
      entries: { a: entry({ wrongCount: MAX_WRONG }), b: entry({ wrongCount: MAX_WRONG + 1 }) },
    });
    const res = loadReviewStore(kv);
    expect(Object.keys(res.store.entries)).toEqual(["a"]);
    expect(res.store.entries.a.wrongCount).toBe(99);
  });

  it("quá 60 ngày học: giữ 60 ngày gần nhất", () => {
    const start = "2026-01-01";
    const days = Array.from({ length: MAX_STUDY_DAYS + 10 }, (_, i) => addDays(start, i));
    putRaw(kv, { schemaVersion: 1, entries: {}, studyDays: days });
    const res = loadReviewStore(kv);
    expect(res.store.studyDays).toHaveLength(MAX_STUDY_DAYS);
    expect(res.store.studyDays[0]).toBe(days[10]);
    expect(res.store.studyDays[MAX_STUDY_DAYS - 1]).toBe(days[days.length - 1]);
    expect(res.recovered).toBe(true);
    saveReviewStore(kv, storeWith({ studyDays: days }));
    const saved = JSON.parse(kv.getItem(REVIEW_STORAGE_KEY) as string) as ReviewStore;
    expect(saved.studyDays).toHaveLength(MAX_STUDY_DAYS);
  });
});

describe("review storage: updateReviewStore đọc-gộp-ghi", () => {
  it("hai tab ghi xen kẽ không mất dữ liệu", () => {
    updateReviewStore(kv, (s) => ({ ...s, entries: { ...s.entries, q1: entry() } })); // tab A
    // tab B ghi trực tiếp vào khóa dùng chung
    const other = JSON.parse(kv.getItem(REVIEW_STORAGE_KEY) as string) as ReviewStore;
    other.entries.q2 = entry({ wrongCount: 2 });
    other.studyDays = ["2026-12-04"];
    putRaw(kv, other);
    // tab A (đã có bản cũ trong bộ nhớ) cập nhật tiếp
    const res = updateReviewStore(kv, (s) => ({ ...s, entries: { ...s.entries, q3: entry() } }));
    expect(Object.keys(res.store.entries).sort()).toEqual(["q1", "q2", "q3"]);
    expect(res.store.studyDays).toEqual(["2026-12-04"]);
    const final = loadReviewStore(kv).store;
    expect(Object.keys(final.entries).sort()).toEqual(["q1", "q2", "q3"]);
  });

  it("khóa bị tab khác đổi ngay trước khi fn chạy: fn nhận bản mới nhất", () => {
    updateReviewStore(kv, (s) => ({ ...s, entries: { q1: entry() } }));
    let seen: string[] = [];
    const racing: KeyValueStore = {
      getItem: (k) => {
        const v = kv.getItem(k);
        // sau lần đọc đầu, tab B chen vào ghi
        if (k === REVIEW_STORAGE_KEY && v) {
          const o = JSON.parse(v) as ReviewStore;
          o.entries.fromB = entry();
          kv.setItem(k, JSON.stringify(o));
        }
        return v;
      },
      setItem: (k, v) => kv.setItem(k, v),
      removeItem: (k) => kv.removeItem(k),
    };
    // lần này bản đọc là bản trước khi B chen; lần sau phải thấy fromB
    updateReviewStore(racing, (s) => {
      seen = Object.keys(s.entries);
      return s;
    });
    expect(seen).toEqual(["q1"]);
    updateReviewStore(kv, (s) => {
      seen = Object.keys(s.entries).sort();
      return s;
    });
    expect(seen).toEqual(["fromB", "q1"]);
  });

  it("fn trả cùng tham chiếu thì không ghi", () => {
    let writes = 0;
    const spy: KeyValueStore = {
      getItem: (k) => kv.getItem(k),
      setItem: (k, v) => {
        writes++;
        kv.setItem(k, v);
      },
      removeItem: (k) => kv.removeItem(k),
    };
    const res = updateReviewStore(spy, (s) => s);
    expect(writes).toBe(0);
    expect(res.store).toEqual(createEmptyReviewStore());
    expect(kv.getItem(REVIEW_STORAGE_KEY)).toBeNull();
  });

  it("fn ném lỗi: không ném ra ngoài, giữ nguyên sổ và chuỗi lưu", () => {
    saveReviewStore(kv, storeWith({ entries: { q1: entry() } }));
    const before = kv.getItem(REVIEW_STORAGE_KEY);
    let res: ReturnType<typeof updateReviewStore> | undefined;
    expect(() => {
      res = updateReviewStore(kv, () => {
        throw new Error("lỗi trong fn");
      });
    }).not.toThrow();
    expect(Object.keys(res!.store.entries)).toEqual(["q1"]);
    expect(kv.getItem(REVIEW_STORAGE_KEY)).toBe(before);
  });

  it("kết quả của fn được làm sạch trước khi ghi", () => {
    const res = updateReviewStore(kv, (s) => ({
      ...s,
      entries: { ok: entry(), bad: { ...entry(), wrongCount: 0 } },
    }));
    expect(Object.keys(res.store.entries)).toEqual(["ok"]);
    const saved = JSON.parse(kv.getItem(REVIEW_STORAGE_KEY) as string) as ReviewStore;
    expect(Object.keys(saved.entries)).toEqual(["ok"]);
  });
});

describe("review storage: không có localStorage / lỗi ghi / lỗi đọc", () => {
  it("kv null -> bộ nhớ tạm, có message, không ném, ghi rồi đọc lại được", () => {
    const first = loadReviewStore(null);
    expect(first.mode).toBe("memory");
    expect(first.message).toBeTruthy();
    expect(first.recovered).toBe(false);
    const upd = updateReviewStore(null, (s) => ({ ...s, entries: { q1: entry() } }));
    expect(upd.mode).toBe("memory");
    const again = loadReviewStore(null);
    expect(again.mode).toBe("memory");
    expect(Object.keys(again.store.entries)).toEqual(["q1"]);
    expect(again.message).toBeTruthy();
    expect(saveReviewStore(null, storeWith())).toBe("memory");
  });

  it("setItem ném quota -> không ném, mode memory, đọc lại thấy bản tạm", () => {
    const q = quotaStore();
    let mode: string | undefined;
    expect(() => {
      mode = saveReviewStore(q, storeWith({ entries: { q1: entry() } }));
    }).not.toThrow();
    expect(mode).toBe("memory");
    expect(q.map.size).toBe(0);
    const res = loadReviewStore(q);
    expect(res.mode).toBe("memory");
    expect(Object.keys(res.store.entries)).toEqual(["q1"]);
    expect(res.message).toBeTruthy();
  });

  it("updateReviewStore khi quota: không ném, giữ thay đổi trong bản tạm qua nhiều lần", () => {
    const q = quotaStore();
    const a = updateReviewStore(q, (s) => ({ ...s, entries: { ...s.entries, q1: entry() } }));
    expect(a.mode).toBe("memory");
    const b = updateReviewStore(q, (s) => ({ ...s, entries: { ...s.entries, q2: entry() } }));
    expect(b.mode).toBe("memory");
    expect(Object.keys(b.store.entries).sort()).toEqual(["q1", "q2"]);
  });

  it("getItem ném lỗi -> không ném, đọc bản tạm (rỗng nếu chưa có)", () => {
    const g = getFailStore();
    const empty = loadReviewStore(g);
    expect(empty.mode).toBe("memory");
    expect(empty.store).toEqual(createEmptyReviewStore());
    expect(empty.message).toBeTruthy();
    const save = saveReviewStore(g, storeWith({ entries: { q1: entry() } }));
    expect(save).toBe("persistent"); // ghi được
    const res = loadReviewStore(g);
    expect(res.mode).toBe("memory");
    expect(res.store).toBeDefined();
  });

  it("getItem và setItem đều ném: updateReviewStore không ném, giữ bản tạm", () => {
    const f = failingStore();
    expect(() => loadReviewStore(f)).not.toThrow();
    const a = updateReviewStore(f, (s) => ({ ...s, entries: { q1: entry() } }));
    expect(a.mode).toBe("memory");
    const res = loadReviewStore(f);
    expect(Object.keys(res.store.entries)).toEqual(["q1"]);
    expect(() => clearReviewStore(f)).not.toThrow();
  });

  it("bộ nhớ tạm được xóa giữa các ca (clearReviewStore(null))", () => {
    updateReviewStore(null, (s) => ({ ...s, entries: { q1: entry() } }));
    clearReviewStore(null);
    expect(loadReviewStore(null).store).toEqual(createEmptyReviewStore());
  });
});

describe("review storage: clearReviewStore", () => {
  it("chỉ xóa khóa review, trả sổ rỗng", () => {
    kv.setItem(STORAGE_KEY, PROGRESS_RAW);
    kv.setItem(GAMES_STORAGE_KEY, "games-raw");
    kv.setItem(PHONICS_STORAGE_KEY, "phonics-raw");
    kv.setItem(MOCK_EXAM_STORAGE_KEY, "mock-raw");
    saveReviewStore(kv, storeWith({ entries: { q1: entry() } }));
    expect(kv.getItem(REVIEW_STORAGE_KEY)).not.toBeNull();
    const res = clearReviewStore(kv);
    expect(res).toEqual(createEmptyReviewStore());
    expect(kv.getItem(REVIEW_STORAGE_KEY)).toBeNull();
    expect(kv.getItem(STORAGE_KEY)).toBe(PROGRESS_RAW);
    expect(kv.getItem(GAMES_STORAGE_KEY)).toBe("games-raw");
    expect(kv.getItem(PHONICS_STORAGE_KEY)).toBe("phonics-raw");
    expect(kv.getItem(MOCK_EXAM_STORAGE_KEY)).toBe("mock-raw");
    expect(loadReviewStore(kv).store).toEqual(createEmptyReviewStore());
  });

  it("xóa cả bản tạm do ghi lỗi trước đó", () => {
    const q = quotaStore();
    saveReviewStore(q, storeWith({ entries: { q1: entry() } }));
    clearReviewStore(q);
    expect(loadReviewStore(q).store).toEqual(createEmptyReviewStore());
  });

  it("kv null và kv ném lỗi: không ném", () => {
    expect(() => clearReviewStore(null)).not.toThrow();
    expect(() => clearReviewStore(failingStore())).not.toThrow();
  });
});
