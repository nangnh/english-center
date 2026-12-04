// T-8 (REQ-7): kết quả "Luyện âm" lưu ở khóa riêng, không chạm tiến bộ học hay khóa khác.
import { describe, it, expect, beforeEach } from "vitest";
import {
  PHONICS_STORAGE_KEY,
  PHONICS_SCHEMA_VERSION,
  clearPhonicsStore,
  createEmptyPhonicsStore,
  getPhonicsBest,
  isBetterPhonicsResult,
  loadPhonicsStore,
  savePhonicsResult,
  savePhonicsStore,
  type PhonicsResultInput,
} from "@/lib/phonics/storage";
import {
  STORAGE_KEY,
  SCHEMA_VERSION,
  createMemoryStore,
  loadProgress,
  type KeyValueStore,
} from "@/lib/storage";
import { MOCK_EXAM_STORAGE_KEY } from "@/lib/mockExamStorage";
import { GAMES_STORAGE_KEY } from "@/lib/games/storage";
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
  return {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
    removeItem: () => {
      throw new Error("blocked");
    },
  };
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

const r = (over: Partial<PhonicsResultInput> = {}): PhonicsResultInput => ({
  lessonId: "lesson-01",
  stars: 2,
  correct: 7,
  total: 10,
  achievedAtMs: 1000,
  ...over,
});

const validBest = { stars: 2, correct: 7, total: 10, achievedAtMs: 1000 };

let kv: KeyValueStore;
beforeEach(() => {
  clearPhonicsStore(null); // xóa bộ nhớ tạm dùng chung của module
  kv = createMemoryStore();
});

describe("phonics storage: khóa riêng và khóa cũ giữ nguyên", () => {
  it("khóa riêng, version 1", () => {
    expect(PHONICS_STORAGE_KEY).toBe("english-garden:phonics:v1");
    expect(PHONICS_SCHEMA_VERSION).toBe(1);
  });

  it("các khóa cũ giữ nguyên giá trị và khác khóa phonics", () => {
    expect(STORAGE_KEY).toBe("english-garden:progress:v1");
    expect(SCHEMA_VERSION).toBe(1);
    expect(MOCK_EXAM_STORAGE_KEY).toBe("english-garden:mock-exam:v1");
    expect(GAMES_STORAGE_KEY).toBe("english-garden:games:v1");
    expect(SOUND_KEY).toBe("english-garden:sound-on:v1");
    expect(LOCK_KEY).toBe("english-garden:active-lock:v1");
    const others = [STORAGE_KEY, MOCK_EXAM_STORAGE_KEY, GAMES_STORAGE_KEY, SOUND_KEY, LOCK_KEY];
    expect(others).not.toContain(PHONICS_STORAGE_KEY);
  });

  it("lưu phonics không đổi chuỗi progress:v1 từng ký tự; loadProgress vẫn đọc được", () => {
    kv.setItem(STORAGE_KEY, PROGRESS_RAW);
    kv.setItem(GAMES_STORAGE_KEY, "games-raw");
    kv.setItem(MOCK_EXAM_STORAGE_KEY, "mock-raw");
    savePhonicsResult(kv, r());
    savePhonicsResult(kv, r({ lessonId: "lesson-02", stars: 3, correct: 10 }));
    expect(kv.getItem(STORAGE_KEY)).toBe(PROGRESS_RAW);
    expect(kv.getItem(GAMES_STORAGE_KEY)).toBe("games-raw");
    expect(kv.getItem(MOCK_EXAM_STORAGE_KEY)).toBe("mock-raw");
    const loaded = loadProgress(kv);
    expect(loaded.recovered).toBe(false);
    expect(loaded.progress.unlockedRoundIds).toEqual(["round-1", "round-2"]);
    expect(loaded.progress.bestByRound["lesson-03"]?.score).toBe(120);
  });

  it("chỉ ghi vào khóa phonics", () => {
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
    savePhonicsResult(spy, r());
    clearPhonicsStore(spy);
    expect(writes.length).toBeGreaterThan(0);
    expect(new Set(writes)).toEqual(new Set([PHONICS_STORAGE_KEY]));
  });
});

describe("phonics storage: lưu/đọc", () => {
  it("store trống khi chưa có dữ liệu", () => {
    const res = loadPhonicsStore(kv);
    expect(res.store).toEqual(createEmptyPhonicsStore());
    expect(res.mode).toBe("persistent");
    expect(res.recovered).toBe(false);
  });

  it("lưu rồi đọc lại đúng kết quả", () => {
    const saved = savePhonicsResult(kv, r());
    expect(saved.isNewBest).toBe(true);
    expect(saved.mode).toBe("persistent");
    const res = loadPhonicsStore(kv);
    expect(getPhonicsBest(res.store, "lesson-01")).toEqual(validBest);
    expect(getPhonicsBest(res.store, "lesson-99")).toBeNull();
    expect(JSON.parse(kv.getItem(PHONICS_STORAGE_KEY) as string)).toEqual({
      schemaVersion: 1,
      best: { "lesson-01": validBest },
    });
  });

  it("getPhonicsBest không lấy thuộc tính prototype", () => {
    expect(getPhonicsBest(createEmptyPhonicsStore(), "toString")).toBeNull();
  });
});

describe("phonics storage: chỉ ghi khi tốt hơn", () => {
  it("isBetterPhonicsResult: sao cao hơn thắng; hòa sao thì đúng nhiều hơn", () => {
    expect(isBetterPhonicsResult(null, { stars: 1, correct: 0 })).toBe(true);
    expect(isBetterPhonicsResult({ stars: 2, correct: 9 }, { stars: 3, correct: 8 })).toBe(true);
    expect(isBetterPhonicsResult({ stars: 3, correct: 8 }, { stars: 2, correct: 9 })).toBe(false);
    expect(isBetterPhonicsResult({ stars: 2, correct: 7 }, { stars: 2, correct: 8 })).toBe(true);
    expect(isBetterPhonicsResult({ stars: 2, correct: 7 }, { stars: 2, correct: 7 })).toBe(false);
    expect(isBetterPhonicsResult({ stars: 2, correct: 7 }, { stars: 2, correct: 6 })).toBe(false);
  });

  it("kết quả kém hơn hoặc bằng không ghi đè", () => {
    savePhonicsResult(kv, r());
    const before = kv.getItem(PHONICS_STORAGE_KEY);
    const worse = savePhonicsResult(kv, r({ stars: 1, correct: 3, achievedAtMs: 2000 }));
    expect(worse.isNewBest).toBe(false);
    const equal = savePhonicsResult(kv, r({ achievedAtMs: 3000 }));
    expect(equal.isNewBest).toBe(false);
    expect(kv.getItem(PHONICS_STORAGE_KEY)).toBe(before);
  });

  it("kết quả tốt hơn ghi đè; bài khác giữ nguyên", () => {
    savePhonicsResult(kv, r());
    savePhonicsResult(kv, r({ lessonId: "lesson-02", stars: 1, correct: 2 }));
    const better = savePhonicsResult(kv, r({ stars: 3, correct: 10, achievedAtMs: 5000 }));
    expect(better.isNewBest).toBe(true);
    const res = loadPhonicsStore(kv);
    expect(getPhonicsBest(res.store, "lesson-01")).toEqual({
      stars: 3,
      correct: 10,
      total: 10,
      achievedAtMs: 5000,
    });
    expect(getPhonicsBest(res.store, "lesson-02")?.stars).toBe(1);
  });

  it("đầu vào sai (lessonId rỗng, sao 0, correct > total) không ghi, không ném", () => {
    const bad: PhonicsResultInput[] = [
      r({ lessonId: "" }),
      r({ lessonId: "   " }),
      r({ stars: 0 as unknown as 1 }),
      r({ correct: 11 }),
      r({ total: 0, correct: 0 }),
      r({ correct: -1 }),
      r({ achievedAtMs: Number.NaN }),
    ];
    for (const b of bad) {
      expect(() => savePhonicsResult(kv, b)).not.toThrow();
      expect(savePhonicsResult(kv, b).isNewBest).toBe(false);
    }
    expect(kv.getItem(PHONICS_STORAGE_KEY)).toBeNull();
  });
});

describe("phonics storage: dữ liệu hỏng → mặc định, không ném", () => {
  const cases: Array<[string, string]> = [
    ["JSON hỏng", "{not json"],
    ["null", "null"],
    ["mảng", "[]"],
    ["sai version", JSON.stringify({ schemaVersion: 2, best: { "lesson-01": validBest } })],
    ["thiếu version", JSON.stringify({ best: { "lesson-01": validBest } })],
    ["best là mảng", JSON.stringify({ schemaVersion: 1, best: [] })],
    ["best thiếu", JSON.stringify({ schemaVersion: 1 })],
  ];
  for (const [name, raw] of cases) {
    it(name, () => {
      kv.setItem(PHONICS_STORAGE_KEY, raw);
      let res: ReturnType<typeof loadPhonicsStore> | undefined;
      expect(() => {
        res = loadPhonicsStore(kv);
      }).not.toThrow();
      expect(res?.store).toEqual(createEmptyPhonicsStore());
      expect(res?.recovered).toBe(true);
      expect(res?.message).toBeTruthy();
    });
  }

  it("mục sai kiểu bị bỏ, mục đúng giữ lại", () => {
    kv.setItem(
      PHONICS_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        best: {
          "lesson-01": validBest,
          "lesson-02": { ...validBest, stars: 4 },
          "lesson-03": { ...validBest, correct: 11 },
          "lesson-04": "x",
          "lesson-05": { ...validBest, total: 0, correct: 0 },
          "lesson-06": { ...validBest, achievedAtMs: "1000" },
          "": validBest,
        },
      })
    );
    const res = loadPhonicsStore(kv);
    expect(res.recovered).toBe(true);
    expect(Object.keys(res.store.best)).toEqual(["lesson-01"]);
    expect(res.store.best["lesson-01"]).toEqual(validBest);
  });

  it("sau dữ liệu hỏng vẫn lưu được kết quả mới", () => {
    kv.setItem(PHONICS_STORAGE_KEY, "{oops");
    const saved = savePhonicsResult(kv, r());
    expect(saved.isNewBest).toBe(true);
    expect(loadPhonicsStore(kv).recovered).toBe(false);
  });
});

describe("phonics storage: không có localStorage / lỗi lưu trữ", () => {
  it("null store → bộ nhớ tạm, có thông báo, đọc lại được trong phiên", () => {
    const saved = savePhonicsResult(null, r());
    expect(saved.mode).toBe("memory");
    expect(saved.isNewBest).toBe(true);
    const res = loadPhonicsStore(null);
    expect(res.mode).toBe("memory");
    expect(res.message).toBeTruthy();
    expect(getPhonicsBest(res.store, "lesson-01")).toEqual(validBest);
  });

  it("bộ nhớ tạm được dọn giữa các ca (beforeEach)", () => {
    expect(loadPhonicsStore(null).store).toEqual(createEmptyPhonicsStore());
  });

  it("store ném mọi thao tác → không ném, mode memory", () => {
    const fs = failingStore();
    expect(() => loadPhonicsStore(fs)).not.toThrow();
    expect(loadPhonicsStore(fs).mode).toBe("memory");
    let saved: ReturnType<typeof savePhonicsResult> | undefined;
    expect(() => {
      saved = savePhonicsResult(fs, r());
    }).not.toThrow();
    expect(saved?.mode).toBe("memory");
    expect(() => clearPhonicsStore(fs)).not.toThrow();
  });

  it("quota (setItem lỗi) → ghi bản tạm, đọc lại bản tạm", () => {
    const qs = quotaStore();
    const saved = savePhonicsResult(qs, r());
    expect(saved.mode).toBe("memory");
    expect(qs.map.has(PHONICS_STORAGE_KEY)).toBe(false);
    const res = loadPhonicsStore(qs);
    expect(res.mode).toBe("memory");
    expect(getPhonicsBest(res.store, "lesson-01")).toEqual(validBest);
  });

  it("savePhonicsStore trả memory khi quota", () => {
    const store = { schemaVersion: 1 as const, best: { "lesson-01": validBest as never } };
    expect(savePhonicsStore(quotaStore(), store)).toBe("memory");
    expect(savePhonicsStore(kv, store)).toBe("persistent");
  });

  it("getItem lỗi → đọc bản tạm của phiên", () => {
    const qs = quotaStore();
    savePhonicsResult(qs, r()); // vào bản tạm
    const gs = getFailStore();
    const res = loadPhonicsStore(gs);
    expect(res.mode).toBe("memory");
    expect(getPhonicsBest(res.store, "lesson-01")).toEqual(validBest);
  });

  it("getItem lỗi và bản tạm trống → mặc định, không ném", () => {
    const res = loadPhonicsStore(getFailStore());
    expect(res.mode).toBe("memory");
    expect(res.store).toEqual(createEmptyPhonicsStore());
  });

  it("ghi thành công vào localStorage thì bỏ bản tạm cũ", () => {
    savePhonicsResult(quotaStore(), r()); // bản tạm: 2 sao
    const better = r({ stars: 3, correct: 10 });
    savePhonicsResult(kv, better);
    // bản tạm đã bị xóa → đọc từ kv
    const res = loadPhonicsStore(kv);
    expect(res.mode).toBe("persistent");
    expect(getPhonicsBest(res.store, "lesson-01")?.stars).toBe(3);
    expect(loadPhonicsStore(null).store).toEqual(createEmptyPhonicsStore());
  });
});

describe("phonics storage: clearPhonicsStore", () => {
  it("chỉ xóa khóa phonics, giữ khóa khác từng ký tự", () => {
    kv.setItem(STORAGE_KEY, PROGRESS_RAW);
    kv.setItem(GAMES_STORAGE_KEY, "games-raw");
    kv.setItem(MOCK_EXAM_STORAGE_KEY, "mock-raw");
    kv.setItem(SOUND_KEY, "true");
    kv.setItem(LOCK_KEY, "lock-raw");
    savePhonicsResult(kv, r());
    expect(kv.getItem(PHONICS_STORAGE_KEY)).not.toBeNull();
    const empty = clearPhonicsStore(kv);
    expect(empty).toEqual(createEmptyPhonicsStore());
    expect(kv.getItem(PHONICS_STORAGE_KEY)).toBeNull();
    expect(kv.getItem(STORAGE_KEY)).toBe(PROGRESS_RAW);
    expect(kv.getItem(GAMES_STORAGE_KEY)).toBe("games-raw");
    expect(kv.getItem(MOCK_EXAM_STORAGE_KEY)).toBe("mock-raw");
    expect(kv.getItem(SOUND_KEY)).toBe("true");
    expect(kv.getItem(LOCK_KEY)).toBe("lock-raw");
  });

  it("xóa cả bản tạm của phiên", () => {
    savePhonicsResult(null, r());
    clearPhonicsStore(kv);
    expect(loadPhonicsStore(null).store).toEqual(createEmptyPhonicsStore());
  });
});
