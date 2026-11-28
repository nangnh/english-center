import { describe, it, expect } from "vitest";
import type { ChoiceQuestion, Question } from "@/types";
import {
  PROPOSED_MOCK_EXAM_CONFIG,
  answerQuestion,
  compareToBest,
  createMockExam,
  isExpired,
  remainingMs,
  resolveConfig,
  submitMockExam,
  pickMockQuestions,
  mockEncouragement,
  summarizeMockExam,
  tickMockExam,
} from "@/lib/mockExam";
import {
  MOCK_EXAM_STORAGE_KEY,
  addMockExamResult,
  createEmptyMockExamStore,
  getBestScore,
  loadMockExamStore,
  saveMockExamStore,
} from "@/lib/mockExamStorage";
import { STORAGE_KEY, type KeyValueStore } from "@/lib/storage";

function mk(id: string): ChoiceQuestion {
  return {
    id,
    topic: "animals",
    kind: "choice",
    difficulty: 1,
    promptEn: "Look and choose.",
    explanationEn: "Good.",
    questionEn: "What is this?",
    options: [
      { id: "a", textEn: "cat" },
      { id: "b", textEn: "dog" },
    ],
    correctOptionId: "a",
  };
}
const right = { kind: "choice", optionId: "a" } as const;
const wrong = { kind: "choice", optionId: "b" } as const;
const QS: Question[] = ["q1", "q2", "q3", "q4"].map(mk);
const ids = QS.map((q) => q.id);

function memStore(initial: Record<string, string> = {}): KeyValueStore & {
  map: Map<string, string>;
} {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

describe("đề thi thử: cấu hình và khởi tạo", () => {
  it("mặc định đề xuất 20 câu / 15 phút / giữ 5 lần", () => {
    expect(PROPOSED_MOCK_EXAM_CONFIG).toEqual({
      questionCount: 20,
      durationSeconds: 900,
      bestKeep: 5,
    });
  });

  it("resolveConfig thay giá trị không hợp lệ bằng mặc định, làm tròn xuống", () => {
    expect(resolveConfig({ questionCount: 0, durationSeconds: -5, bestKeep: NaN })).toEqual(
      PROPOSED_MOCK_EXAM_CONFIG
    );
    expect(resolveConfig({ questionCount: 7.9 }).questionCount).toBe(7);
  });

  it("createMockExam cắt theo questionCount và tính hạn chót từ nowMs", () => {
    const s = createMockExam({
      id: "e1",
      questionIds: ids,
      nowMs: 1000,
      config: { questionCount: 3, durationSeconds: 60 },
    });
    expect(s.questionIds).toEqual(["q1", "q2", "q3"]);
    expect(s.startedAtMs).toBe(1000);
    expect(s.deadlineMs).toBe(61000);
    expect(s.status).toBe("playing");
  });
});

describe("đề thi thử: thời gian giả lập và tự nộp", () => {
  const start = () =>
    createMockExam({ id: "e", questionIds: ids, nowMs: 0, config: { durationSeconds: 100 } });

  it("remainingMs giảm dần, không âm", () => {
    const s = start();
    expect(remainingMs(s, 0)).toBe(100_000);
    expect(remainingMs(s, 40_000)).toBe(60_000);
    expect(remainingMs(s, 500_000)).toBe(0);
  });

  it("isExpired đúng tại ranh giới deadline", () => {
    const s = start();
    expect(isExpired(s, 99_999)).toBe(false);
    expect(isExpired(s, 100_000)).toBe(true);
  });

  it("tickMockExam không làm gì trước giờ, tự nộp (timeout) khi hết giờ", () => {
    const s = start();
    expect(tickMockExam(s, 50_000)).toBe(s);
    const t = tickMockExam(s, 130_000);
    expect(t.status).toBe("submitted");
    expect(t.submitReason).toBe("timeout");
    expect(t.endedAtMs).toBe(100_000); // tính đúng bằng deadline, không phải lúc gọi
  });

  it("trả lời sau khi hết giờ: tự nộp và không ghi câu trả lời", () => {
    const s = start();
    const t = answerQuestion(s, QS[0], right, 100_001);
    expect(t.status).toBe("submitted");
    expect(t.submitReason).toBe("timeout");
    expect(t.answersById).toEqual({});
  });

  it("remainingMs đóng băng sau khi nộp thủ công", () => {
    const s = submitMockExam(start(), 30_000, "manual");
    expect(s.endedAtMs).toBe(30_000);
    expect(remainingMs(s, 90_000)).toBe(70_000);
  });

  it("nộp hai lần không đổi trạng thái đầu tiên", () => {
    const s = submitMockExam(start(), 30_000, "manual");
    expect(submitMockExam(s, 99_000, "timeout")).toBe(s);
    expect(s.submitReason).toBe("manual");
  });

  it("sau khi nộp không nhận thêm câu trả lời", () => {
    const s = submitMockExam(start(), 30_000);
    expect(answerQuestion(s, QS[0], right, 31_000)).toBe(s);
  });

  it("bỏ qua câu không thuộc đề", () => {
    const s = createMockExam({ id: "e", questionIds: ["q1"], nowMs: 0 });
    expect(answerQuestion(s, QS[1], right, 1)).toBe(s);
  });
});

describe("đề thi thử: chỉ chấm câu đã làm", () => {
  it("câu chưa làm = 0 điểm, không trừ điểm; câu sai không trừ", () => {
    let s = createMockExam({ id: "e", questionIds: ids, nowMs: 0 });
    s = answerQuestion(s, QS[0], right, 1000);
    s = answerQuestion(s, QS[1], wrong, 2000);
    s = submitMockExam(s, 5000, "manual");
    const sum = summarizeMockExam(s);
    expect(sum).toMatchObject({
      totalQuestions: 4,
      answered: 2,
      correct: 1,
      score: 10,
      maxScore: 40,
      timeMs: 5000,
      submitReason: "manual",
    });
  });

  it("hết giờ khi mới làm một phần: chỉ tính phần đã làm, timeMs = thời lượng", () => {
    let s = createMockExam({
      id: "e",
      questionIds: ids,
      nowMs: 0,
      config: { durationSeconds: 10 },
    });
    s = answerQuestion(s, QS[0], right, 1000);
    s = answerQuestion(s, QS[1], right, 2000);
    s = tickMockExam(s, 60_000);
    const sum = summarizeMockExam(s);
    expect(sum.answered).toBe(2);
    expect(sum.score).toBe(20);
    expect(sum.timeMs).toBe(10_000);
    expect(sum.submitReason).toBe("timeout");
  });

  it("làm lại một câu thì lấy kết quả mới nhất, không cộng dồn", () => {
    let s = createMockExam({ id: "e", questionIds: ids, nowMs: 0 });
    s = answerQuestion(s, QS[0], wrong, 1);
    s = answerQuestion(s, QS[0], right, 2);
    s = submitMockExam(s, 3);
    const sum = summarizeMockExam(s);
    expect(sum.answered).toBe(1);
    expect(sum.score).toBe(10);
  });

  it("không có câu nào làm: 0 điểm", () => {
    const sum = summarizeMockExam(
      submitMockExam(createMockExam({ id: "e", questionIds: ids, nowMs: 0 }), 10)
    );
    expect(sum.answered).toBe(0);
    expect(sum.score).toBe(0);
  });
});

describe("đề thi thử: so sánh điểm tốt nhất", () => {
  it("lần đầu là kỷ lục, diff null", () => {
    expect(compareToBest({ score: 50 }, null)).toEqual({
      isNewBest: true,
      previousBestScore: null,
      diff: null,
    });
  });
  it("cao hơn thì kỷ lục; bằng hoặc thấp hơn thì không", () => {
    expect(compareToBest({ score: 60 }, 50)).toMatchObject({ isNewBest: true, diff: 10 });
    expect(compareToBest({ score: 50 }, 50)).toMatchObject({ isNewBest: false, diff: 0 });
    expect(compareToBest({ score: 30 }, 50)).toMatchObject({ isNewBest: false, diff: -20 });
  });
});

describe("lưu đề thi thử: khóa riêng và dữ liệu hỏng", () => {
  const summary = (score: number, timeMs = 1000) => ({
    totalQuestions: 20,
    answered: 20,
    correct: score / 10,
    score,
    maxScore: 200,
    timeMs,
    submitReason: "manual" as const,
  });

  it("khóa lưu là english-garden:mock-exam:v1, khác khóa tiến bộ", () => {
    expect(MOCK_EXAM_STORAGE_KEY).toBe("english-garden:mock-exam:v1");
    expect(MOCK_EXAM_STORAGE_KEY).not.toBe(STORAGE_KEY);
  });

  it("ghi chỉ đụng khóa mới, không sửa/xóa khóa tiến bộ cũ", () => {
    const old = JSON.stringify({ schemaVersion: 1, x: "giữ nguyên" });
    const st = memStore({ [STORAGE_KEY]: old });
    const data = addMockExamResult(
      createEmptyMockExamStore(),
      summary(100),
      { id: "a", achievedAtMs: 1 }
    );
    expect(saveMockExamStore(st, data)).toBe(true);
    expect(st.map.get(STORAGE_KEY)).toBe(old);
    expect([...st.map.keys()].sort()).toEqual([MOCK_EXAM_STORAGE_KEY, STORAGE_KEY].sort());
    const back = loadMockExamStore(st);
    expect(back.recovered).toBe(false);
    expect(back.data.best).toHaveLength(1);
  });

  it("load không đọc khóa cũ: chỉ có khóa cũ thì ra rỗng", () => {
    const st = memStore({ [STORAGE_KEY]: "{}" });
    const r = loadMockExamStore(st);
    expect(r.data.best).toEqual([]);
    expect(r.recovered).toBe(false);
  });

  it("store null: load rỗng, save trả false, không ném lỗi", () => {
    expect(loadMockExamStore(null).data.best).toEqual([]);
    expect(saveMockExamStore(null, createEmptyMockExamStore())).toBe(false);
  });

  it("JSON hỏng, sai version, sai kiểu: về rỗng và recovered=true", () => {
    for (const raw of [
      "{not json",
      "null",
      "123",
      JSON.stringify({ schemaVersion: 2, best: [] }),
      JSON.stringify({ schemaVersion: 1, best: "x" }),
      JSON.stringify({ schemaVersion: 1 }),
    ]) {
      const r = loadMockExamStore(memStore({ [MOCK_EXAM_STORAGE_KEY]: raw }));
      expect(r.data.best, raw).toEqual([]);
      expect(r.recovered, raw).toBe(true);
    }
  });

  it("bỏ từng mục hỏng, giữ mục tốt, recovered=true", () => {
    const good = addMockExamResult(createEmptyMockExamStore(), summary(80), {
      id: "ok",
      achievedAtMs: 5,
    });
    const raw = JSON.stringify({
      schemaVersion: 1,
      best: [...good.best, { id: "bad", score: "x" }, null, 7],
    });
    const r = loadMockExamStore(memStore({ [MOCK_EXAM_STORAGE_KEY]: raw }));
    expect(r.data.best.map((b) => b.id)).toEqual(["ok"]);
    expect(r.recovered).toBe(true);
  });

  it("getItem ném lỗi: không ném ra ngoài, trả rỗng", () => {
    const st: KeyValueStore = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
      removeItem: () => {},
    };
    expect(loadMockExamStore(st).data.best).toEqual([]);
  });

  it("setItem ném lỗi (quota): saveMockExamStore trả false", () => {
    const st: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {},
    };
    expect(saveMockExamStore(st, createEmptyMockExamStore())).toBe(false);
  });

  it("giữ tối đa bestKeep lần, điểm cao trước; hòa điểm thì thời gian ngắn trước", () => {
    let d = createEmptyMockExamStore();
    const scores = [50, 90, 70, 90, 30, 110, 10];
    scores.forEach((sc, i) => {
      d = addMockExamResult(d, summary(sc, 1000 + i * 100), { id: `r${i}`, achievedAtMs: i }, {
        bestKeep: 3,
      });
    });
    expect(d.best).toHaveLength(3);
    expect(d.best.map((b) => b.score)).toEqual([110, 90, 90]);
    // hai kết quả 90: r1 (1100ms) nhanh hơn r3 (1300ms)
    expect(d.best.map((b) => b.id)).toEqual(["r5", "r1", "r3"]);
    expect(getBestScore(d)).toBe(110);
  });

  it("dùng bestKeep mặc định 5 khi không truyền config", () => {
    let d = createEmptyMockExamStore();
    for (let i = 0; i < 8; i++)
      d = addMockExamResult(d, summary(10 * i), { id: `r${i}`, achievedAtMs: i });
    expect(d.best).toHaveLength(5);
    expect(d.best[0].score).toBe(70);
  });

  it("cùng id thì thay thế, không nhân đôi; getBestScore rỗng = null", () => {
    expect(getBestScore(createEmptyMockExamStore())).toBeNull();
    let d = addMockExamResult(createEmptyMockExamStore(), summary(40), { id: "x", achievedAtMs: 1 });
    d = addMockExamResult(d, summary(60), { id: "x", achievedAtMs: 2 });
    expect(d.best).toHaveLength(1);
    expect(d.best[0].score).toBe(60);
  });

  it("addMockExamResult là hàm thuần: không đổi dữ liệu đầu vào", () => {
    const d0 = createEmptyMockExamStore();
    addMockExamResult(d0, summary(10), { id: "x", achievedAtMs: 1 });
    expect(d0.best).toEqual([]);
  });
});

describe("nộp bài quá hạn (CR-5)", () => {
  it("nộp thủ công sau deadline thì ghi 'timeout' và endedAt = deadline", () => {
    const s0 = createMockExam({ id: "e", questionIds: ["q1"], nowMs: 0 });
    const s = submitMockExam(s0, s0.deadlineMs + 50_000, "manual");
    expect(s.submitReason).toBe("timeout");
    expect(s.endedAtMs).toBe(s0.deadlineMs);
    expect(summarizeMockExam(s).timeMs).toBe(s0.deadlineMs);
  });

  it("nộp thủ công trước deadline vẫn là 'manual'", () => {
    const s0 = createMockExam({ id: "e", questionIds: ["q1"], nowMs: 0 });
    const s = submitMockExam(s0, s0.deadlineMs - 1, "manual");
    expect(s.submitReason).toBe("manual");
    expect(s.endedAtMs).toBe(s0.deadlineMs - 1);
  });
});

describe("chọn câu theo dạng (CR-7)", () => {
  const kinds = ["choice", "fill", "listen", "spell-fill", "unscramble", "odd-one-out"];
  const pool = Array.from({ length: 60 }, (_, i) => ({ id: `p${i}`, kind: kinds[i % 6] }));

  it("đủ pool thì có ít nhất 5 dạng trong 20 câu, không trùng", () => {
    for (const seed of ["a", "b", "c", "d", "e"]) {
      const picked = pickMockQuestions(pool, 20, seed);
      expect(picked).toHaveLength(20);
      expect(new Set(picked.map((q) => q.id)).size).toBe(20);
      expect(new Set(picked.map((q) => q.kind)).size).toBeGreaterThanOrEqual(5);
    }
  });

  it("ổn định theo seed, pool nhỏ hơn số câu thì lấy hết", () => {
    expect(pickMockQuestions(pool, 20, "x")).toEqual(pickMockQuestions(pool, 20, "x"));
    expect(pickMockQuestions(pool.slice(0, 7), 20, "x")).toHaveLength(7);
  });
});

describe("lời khen theo điểm (DA-007)", () => {
  it("chia mức theo tỉ lệ", () => {
    expect(mockEncouragement(1)).toBe("Great effort!");
    expect(mockEncouragement(0.8)).toBe("Great effort!");
    expect(mockEncouragement(0.5)).toBe("Good job! Keep going!");
    expect(mockEncouragement(0.79)).toBe("Good job! Keep going!");
    expect(mockEncouragement(0.49)).toBe("Nice try! Let's practice more.");
    expect(mockEncouragement(0)).not.toMatch(/Well done/);
  });
});
