// T-10 (REQ-16, REQ-2/3): kỷ lục Góc chơi lưu ở khóa riêng, không chạm tiến bộ học.
import { describe, it, expect, beforeEach } from "vitest";
import {
  GAMES_STORAGE_KEY,
  GAMES_SCHEMA_VERSION,
  bestStarsForGame,
  clearGamesStore,
  createEmptyGamesStore,
  getGameRecord,
  loadGamesStore,
  saveGameResult,
  saveGamesStore,
} from "@/lib/games/storage";
import {
  STORAGE_KEY,
  createMemoryStore,
  loadProgress,
  type KeyValueStore,
} from "@/lib/storage";
import { GAME_IDS } from "@/types/games";

// Fixture tiến bộ v1 (như storage-legacy.test.ts), có cả lượt bài học.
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

const validRecord = {
  game: "pairs",
  selection: "lesson-01",
  score: 50,
  correct: 4,
  stars: 2,
  achievedAtMs: 1000,
};

describe("games storage: khóa riêng", () => {
  let kv: KeyValueStore;
  beforeEach(() => {
    clearGamesStore(null); // bộ nhớ tạm dùng chung module
    kv = createMemoryStore();
  });

  it("khóa riêng, khác khóa tiến bộ", () => {
    expect(GAMES_STORAGE_KEY).toBe("english-garden:games:v1");
    expect(GAMES_STORAGE_KEY).not.toBe(STORAGE_KEY);
    expect(GAMES_SCHEMA_VERSION).toBe(1);
  });

  it("mặc định khi chưa có dữ liệu: mỗi trò rỗng, persistent, không recovered", () => {
    const res = loadGamesStore(kv);
    expect(res.mode).toBe("persistent");
    expect(res.recovered).toBe(false);
    expect(res.message).toBeUndefined();
    expect(Object.keys(res.store.best).sort()).toEqual([...GAME_IDS].sort());
    for (const id of GAME_IDS) expect(res.store.best[id]).toEqual({});
  });

  it("lưu kỷ lục xong, chuỗi và parse 'english-garden:progress:v1' giống hệt trước", () => {
    kv.setItem(STORAGE_KEY, PROGRESS_RAW);
    const before = loadProgress(kv);

    saveGameResult(kv, { game: "pairs", selection: "lesson-01", score: 40, correct: 4, achievedAtMs: 5 });
    saveGameResult(kv, { game: "listen-find", selection: "mix", score: 90, correct: 9, achievedAtMs: 6 });

    expect(kv.getItem(STORAGE_KEY)).toBe(PROGRESS_RAW);
    const after = loadProgress(kv);
    expect(after).toEqual(before);
    expect(after.recovered).toBe(false);
    expect(after.progress).toEqual(PROGRESS_V1);
  });

  it("fixture progress v1 vẫn qua loadProgress khi đã có khóa games", () => {
    kv.setItem(STORAGE_KEY, PROGRESS_RAW);
    kv.setItem(GAMES_STORAGE_KEY, "{not json");
    loadGamesStore(kv);
    const res = loadProgress(kv);
    expect(res.recovered).toBe(false);
    expect(res.mode).toBe("persistent");
    expect(res.progress).toEqual(PROGRESS_V1);
  });

  it("ghi rồi nạp lại giữ kỷ lục; sao tính bằng starsFor khi không truyền", () => {
    const r = saveGameResult(kv, { game: "pairs", selection: "lesson-02", score: 70, correct: 6, achievedAtMs: 123 });
    expect(r.isNewRecord).toBe(true);
    expect(r.mode).toBe("persistent");
    const loaded = loadGamesStore(kv);
    expect(loaded.recovered).toBe(false);
    expect(getGameRecord(loaded.store, "pairs", "lesson-02")).toEqual({
      game: "pairs",
      selection: "lesson-02",
      score: 70,
      correct: 6,
      stars: 3,
      achievedAtMs: 123,
    });
    expect(bestStarsForGame(loaded.store, "pairs")).toBe(3);
    expect(bestStarsForGame(loaded.store, "listen-find")).toBe(0);
  });

  it("chỉ ghi khi là kỷ lục mới (điểm cao hơn, hoặc hòa điểm mà đúng nhiều hơn)", () => {
    saveGameResult(kv, { game: "pairs", selection: "mix", score: 50, correct: 4, achievedAtMs: 1 });
    expect(saveGameResult(kv, { game: "pairs", selection: "mix", score: 40, correct: 9, achievedAtMs: 2 }).isNewRecord).toBe(false);
    expect(saveGameResult(kv, { game: "pairs", selection: "mix", score: 50, correct: 4, achievedAtMs: 3 }).isNewRecord).toBe(false);
    expect(getGameRecord(loadGamesStore(kv).store, "pairs", "mix")?.achievedAtMs).toBe(1);
    expect(saveGameResult(kv, { game: "pairs", selection: "mix", score: 50, correct: 5, achievedAtMs: 4 }).isNewRecord).toBe(true);
    expect(getGameRecord(loadGamesStore(kv).store, "pairs", "mix")?.correct).toBe(5);
    // Lựa chọn bài khác là kỷ lục riêng.
    expect(getGameRecord(loadGamesStore(kv).store, "pairs", "lesson-01")).toBeNull();
  });

  it.each([
    ["JSON hỏng", "{oops"],
    ["sai version", JSON.stringify({ schemaVersion: 2, best: {} })],
    ["thiếu best", JSON.stringify({ schemaVersion: 1 })],
    ["best là mảng", JSON.stringify({ schemaVersion: 1, best: [] })],
    ["null", "null"],
    ["số", "42"],
  ])("%s → mặc định, recovered, không ném", (_label, raw) => {
    kv.setItem(GAMES_STORAGE_KEY, raw);
    let res!: ReturnType<typeof loadGamesStore>;
    expect(() => {
      res = loadGamesStore(kv);
    }).not.toThrow();
    expect(res.store).toEqual(createEmptyGamesStore());
    expect(res.recovered).toBe(true);
    expect(res.mode).toBe("persistent");
    expect(typeof res.message).toBe("string");
  });

  it("mục sai kiểu bị bỏ, mục đúng được giữ", () => {
    kv.setItem(
      GAMES_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        best: {
          pairs: {
            "lesson-01": validRecord,
            "lesson-02": { ...validRecord, selection: "lesson-02", score: -1 },
            "lesson-03": { ...validRecord, selection: "lesson-03", stars: 4 },
            "lesson-04": { ...validRecord, selection: "lesson-01" }, // lệch khóa
            "bad-key": { ...validRecord, selection: "bad-key" },
          },
          "listen-find": { mix: { ...validRecord, game: "pairs", selection: "mix" } }, // sai trò
          "unknown-game": { mix: validRecord },
          "missing-word": "x",
        },
      })
    );
    let res!: ReturnType<typeof loadGamesStore>;
    expect(() => {
      res = loadGamesStore(kv);
    }).not.toThrow();
    expect(res.recovered).toBe(true);
    expect(res.store.best.pairs).toEqual({ "lesson-01": validRecord });
    expect(res.store.best["listen-find"]).toEqual({});
    expect(res.store.best["missing-word"]).toEqual({});
    expect(Object.keys(res.store.best).sort()).toEqual([...GAME_IDS].sort());
  });

  it("saveGameResult trên dữ liệu hỏng không ném và ghi đè bằng store sạch", () => {
    kv.setItem(GAMES_STORAGE_KEY, "{oops");
    const r = saveGameResult(kv, { game: "pairs", selection: "lesson-01", score: 10, correct: 1, achievedAtMs: 1 });
    expect(r.isNewRecord).toBe(true);
    const res = loadGamesStore(kv);
    expect(res.recovered).toBe(false);
    expect(getGameRecord(res.store, "pairs", "lesson-01")?.score).toBe(10);
  });

  it("đầu vào điểm không hợp lệ bị chặn về 0, không ghi NaN", () => {
    saveGameResult(kv, { game: "pairs", selection: "lesson-01", score: Number.NaN, correct: -3, achievedAtMs: Number.NaN });
    const rec = getGameRecord(loadGamesStore(kv).store, "pairs", "lesson-01");
    expect(rec).toMatchObject({ score: 0, correct: 0, achievedAtMs: 0 });
    expect(loadGamesStore(kv).recovered).toBe(false);
  });
});

describe("games storage: không có localStorage → bộ nhớ tạm", () => {
  beforeEach(() => {
    clearGamesStore(null);
  });

  it("store null → mode memory, có thông báo, vẫn chơi và lưu được trong phiên", () => {
    const first = loadGamesStore(null);
    expect(first.mode).toBe("memory");
    expect(first.recovered).toBe(false);
    expect(typeof first.message).toBe("string");

    const r = saveGameResult(null, { game: "listen-find", selection: "mix", score: 30, correct: 3, achievedAtMs: 9 });
    expect(r.isNewRecord).toBe(true);
    expect(r.mode).toBe("memory");
    const again = loadGamesStore(null);
    expect(again.mode).toBe("memory");
    expect(getGameRecord(again.store, "listen-find", "mix")?.score).toBe(30);
  });

  it("đọc lỗi → mặc định, mode memory, không ném", () => {
    let res!: ReturnType<typeof loadGamesStore>;
    expect(() => {
      res = loadGamesStore(failingStore());
    }).not.toThrow();
    expect(res.mode).toBe("memory");
    expect(res.store).toEqual(createEmptyGamesStore());
  });

  it("ghi lỗi (quota) → không ném, trả mode memory", () => {
    const q = quotaStore();
    expect(saveGamesStore(q, createEmptyGamesStore())).toBe("memory");
    let r!: ReturnType<typeof saveGameResult>;
    expect(() => {
      r = saveGameResult(q, { game: "pairs", selection: "mix", score: 5, correct: 1, achievedAtMs: 1 });
    }).not.toThrow();
    expect(r.isNewRecord).toBe(true);
    expect(r.mode).toBe("memory");
  });

  it("CR-03: quota → lưu 50 điểm → lượt 30 không phải kỷ lục; load đọc bộ nhớ tạm, mode memory", () => {
    const q = quotaStore();
    const first = saveGameResult(q, { game: "pairs", selection: "mix", score: 50, correct: 5, achievedAtMs: 1 });
    expect(first.isNewRecord).toBe(true);
    expect(first.mode).toBe("memory");

    const second = saveGameResult(q, { game: "pairs", selection: "mix", score: 30, correct: 3, achievedAtMs: 2 });
    expect(second.isNewRecord).toBe(false);
    expect(second.mode).toBe("memory");

    const loaded = loadGamesStore(q);
    expect(loaded.mode).toBe("memory");
    expect(typeof loaded.message).toBe("string");
    expect(loaded.recovered).toBe(false);
    expect(getGameRecord(loaded.store, "pairs", "mix")?.score).toBe(50);
    expect(q.map.has(GAMES_STORAGE_KEY)).toBe(false);
  });

  it("CR-03: getItem ném lỗi → đọc bản trong bộ nhớ tạm, mode memory", () => {
    saveGameResult(quotaStore(), { game: "listen-find", selection: "mix", score: 40, correct: 4, achievedAtMs: 3 });
    const loaded = loadGamesStore(failingStore());
    expect(loaded.mode).toBe("memory");
    expect(typeof loaded.message).toBe("string");
    expect(getGameRecord(loaded.store, "listen-find", "mix")?.score).toBe(40);

    const r = saveGameResult(failingStore(), { game: "listen-find", selection: "mix", score: 20, correct: 2, achievedAtMs: 4 });
    expect(r.isNewRecord).toBe(false);
    expect(r.mode).toBe("memory");
  });

  it("clearGamesStore trên kho lỗi không ném", () => {
    expect(() => clearGamesStore(failingStore())).not.toThrow();
  });
});

describe("clearGamesStore chỉ xóa khóa games", () => {
  beforeEach(() => {
    clearGamesStore(null);
  });

  it("giữ nguyên khóa tiến bộ và khóa khác", () => {
    const kv = createMemoryStore();
    kv.setItem(STORAGE_KEY, PROGRESS_RAW);
    kv.setItem("english-garden:settings:v1", '{"soundOn":true}');
    saveGameResult(kv, { game: "pairs", selection: "lesson-01", score: 40, correct: 4, achievedAtMs: 1 });
    expect(kv.getItem(GAMES_STORAGE_KEY)).not.toBeNull();

    const cleared = clearGamesStore(kv);
    expect(cleared).toEqual(createEmptyGamesStore());
    expect(kv.getItem(GAMES_STORAGE_KEY)).toBeNull();
    expect(kv.getItem(STORAGE_KEY)).toBe(PROGRESS_RAW);
    expect(kv.getItem("english-garden:settings:v1")).toBe('{"soundOn":true}');
    expect(loadProgress(kv).progress).toEqual(PROGRESS_V1);
  });

  it("clearGamesStore(null) xóa kỷ lục trong bộ nhớ tạm", () => {
    saveGameResult(null, { game: "pairs", selection: "mix", score: 40, correct: 4, achievedAtMs: 1 });
    expect(getGameRecord(loadGamesStore(null).store, "pairs", "mix")).not.toBeNull();
    clearGamesStore(null);
    expect(getGameRecord(loadGamesStore(null).store, "pairs", "mix")).toBeNull();
  });
});
