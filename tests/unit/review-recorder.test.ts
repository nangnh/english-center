import { describe, it, expect } from "vitest";
import {
  createAttempt,
  engineReducer,
  type EngineAction,
} from "@/lib/engine";
import {
  answerQuestion,
  createMockExam,
  submitMockExam,
  tickMockExam,
} from "@/lib/mockExam";
import {
  firstTryOutcome,
  matchingWrongPairs,
  mockExamWrongIds,
  studyActivityFor,
} from "@/lib/review/recorder";
import { reviewCardState, nextLessonFor, type CardLesson } from "@/lib/review/card";
import { createEmptyReviewStore } from "@/lib/review/storage";
import { dayKey } from "@/lib/review/day";
import type {
  Answer,
  Attempt,
  ChoiceQuestion,
  MatchingQuestion,
  Progress,
} from "@/types";
import type { ReviewEntry, ReviewStore } from "@/types/review";

const T0 = new Date(2026, 11, 5, 10, 0, 0).getTime(); // giờ địa phương

function choice(id: string): ChoiceQuestion {
  return {
    id,
    kind: "choice",
    topic: "animals",
    difficulty: 1,
    promptVi: "x",
    questionEn: "x",
    options: [
      { id: "ok", textEn: "a" },
      { id: "bad", textEn: "b" },
    ],
    correctOptionId: "ok",
    explanationVi: "x",
  };
}

const RIGHT: Answer = { kind: "choice", optionId: "ok" };
const WRONG: Answer = { kind: "choice", optionId: "bad" };

function matching(id: string): MatchingQuestion {
  return {
    id,
    kind: "matching",
    topic: "animals",
    difficulty: 1,
    promptVi: "x",
    explanationVi: "x",
    pairs: [
      { id: "p1", leftEn: "cat", rightVi: "mèo" },
      { id: "p2", leftEn: "dog", rightVi: "chó" },
      { id: "p3", leftEn: "cow", rightVi: "bò" },
    ],
  } as MatchingQuestion;
}

const ids = ["q1", "q2", "q3"];
const qs = Object.fromEntries(ids.map((i) => [i, choice(i)]));

function start(): Attempt {
  return createAttempt({ id: "a", mode: "round", roundId: "lesson-01", questionIds: ids, nowMs: T0 });
}
function submit(a: Attempt, qid: string, answer: Answer): Attempt {
  const action: EngineAction = { type: "SUBMIT_ANSWER", questionId: qid, answer, question: qs[qid] };
  return engineReducer(a, action);
}

describe("firstTryOutcome với engineReducer thật (P-1, P-8)", () => {
  it("sai lần 1 → 'wrong'", () => {
    const a0 = start();
    const a1 = submit(a0, "q1", WRONG);
    expect(firstTryOutcome(a0, a1, "q1")).toBe("wrong");
    // câu khác không bị ảnh hưởng
    expect(firstTryOutcome(a0, a1, "q2")).toBeNull();
  });

  it("sai cả 2 lần → chỉ đúng 1 lần 'wrong'", () => {
    let a = start();
    const outcomes: Array<string | null> = [];
    for (const ans of [WRONG, WRONG]) {
      const next = submit(a, "q1", ans);
      outcomes.push(firstTryOutcome(a, next, "q1"));
      a = next;
    }
    expect(outcomes).toEqual(["wrong", null]);
    expect(outcomes.filter((o) => o === "wrong")).toHaveLength(1);
    expect(a.evaluationsById.q1.correct).toBe(false);
  });

  it("nộp thêm sau khi đã chấm không đếm lại", () => {
    const a0 = start();
    const a1 = submit(a0, "q1", WRONG);
    const a2 = submit(a1, "q1", WRONG);
    const a3 = submit(a2, "q1", WRONG);
    expect(firstTryOutcome(a2, a3, "q1")).toBeNull();
  });

  it("đúng ngay lần 1 → 'first-correct'", () => {
    const a0 = start();
    const a1 = submit(a0, "q1", RIGHT);
    expect(firstTryOutcome(a0, a1, "q1")).toBe("first-correct");
  });

  it("nộp trùng sau khi đúng ngay → null", () => {
    const a0 = start();
    const a1 = submit(a0, "q1", RIGHT);
    const a2 = submit(a1, "q1", RIGHT);
    expect(firstTryOutcome(a1, a2, "q1")).toBeNull();
  });

  it("đúng ở lần thử lại sau khi sai → null (không tính tiến độ, P-8)", () => {
    const a0 = start();
    const a1 = submit(a0, "q1", WRONG);
    const a2 = submit(a1, "q1", RIGHT);
    expect(a2.evaluationsById.q1.correct).toBe(true);
    expect(firstTryOutcome(a1, a2, "q1")).toBeNull();
  });

  it("thiếu retryIds được coi là rỗng", () => {
    expect(firstTryOutcome({ evaluationsById: {} }, { evaluationsById: {} }, "q1")).toBeNull();
  });
});

describe("matchingWrongPairs", () => {
  const q = matching("m1");
  it("trả id các cặp nối sai hoặc chưa nối", () => {
    const ans: Answer = { kind: "matching", links: { p1: "p1", p2: "p3" } };
    expect(matchingWrongPairs(q, ans)).toEqual(["p2", "p3"]);
  });
  it("nối đúng hết → undefined", () => {
    const ans: Answer = { kind: "matching", links: { p1: "p1", p2: "p2", p3: "p3" } };
    expect(matchingWrongPairs(q, ans)).toBeUndefined();
  });
  it("không phải câu nối cặp hoặc đáp án khác dạng/thiếu → undefined", () => {
    expect(matchingWrongPairs(choice("c"), WRONG)).toBeUndefined();
    expect(matchingWrongPairs(q, WRONG)).toBeUndefined();
    expect(matchingWrongPairs(q, undefined)).toBeUndefined();
  });
  it("khớp với engine: sai lần 1 nối cặp ra đúng cặp sai", () => {
    const wrongAns: Answer = { kind: "matching", links: { p1: "p2", p2: "p1", p3: "p3" } };
    const a0 = createAttempt({ id: "a", mode: "quick", questionIds: ["m1"], nowMs: T0 });
    const a1 = engineReducer(a0, {
      type: "SUBMIT_ANSWER",
      questionId: "m1",
      answer: wrongAns,
      question: q,
    });
    expect(firstTryOutcome(a0, a1, "m1")).toBe("wrong");
    expect(matchingWrongPairs(q, a1.answersById.m1)).toEqual(["p1", "p2"]);
  });
});

describe("mockExamWrongIds với mockExam thật (P-2)", () => {
  const eqs = ["e1", "e2", "e3", "e4"].map(choice);
  const ex = () => createMockExam({ id: "x", questionIds: eqs.map((q) => q.id), nowMs: T0 });

  it("chỉ gồm câu trả lời sai, theo thứ tự đề; bỏ câu đúng và câu trống", () => {
    let s = ex();
    s = answerQuestion(s, eqs[3], WRONG, T0 + 1000);
    s = answerQuestion(s, eqs[0], WRONG, T0 + 2000);
    s = answerQuestion(s, eqs[1], RIGHT, T0 + 3000);
    // e3 để trống
    s = submitMockExam(s, T0 + 4000);
    expect(mockExamWrongIds(s)).toEqual(["e1", "e4"]);
  });

  it("hết giờ: câu sai đã trả lời vẫn ghi, câu trống không ghi", () => {
    let s = ex();
    s = answerQuestion(s, eqs[0], WRONG, T0 + 1000);
    const ticked = tickMockExam(s, s.deadlineMs + 5);
    expect(ticked.status).toBe("submitted");
    expect(ticked.submitReason).toBe("timeout");
    expect(mockExamWrongIds(ticked)).toEqual(["e1"]);
  });

  it("không trả lời gì → rỗng", () => {
    expect(mockExamWrongIds(submitMockExam(ex(), T0 + 10))).toEqual([]);
  });

  it("id trùng trong đề chỉ ghi một lần", () => {
    const out = mockExamWrongIds({
      questionIds: ["a", "a"],
      answersById: { a: WRONG },
      evaluationsById: { a: { correct: false, score: 0 } },
    });
    expect(out).toEqual(["a"]);
  });
});

describe("studyActivityFor (P-14)", () => {
  it("vòng bài học → lesson-round", () => {
    expect(studyActivityFor("lesson-01", "round")).toBe("lesson-round");
    expect(studyActivityFor("lesson-16", "round")).toBe("lesson-round");
  });
  it("luyện nhanh theo bài → quick-lesson", () => {
    expect(studyActivityFor("quick-lesson-01", "quick")).toBe("quick-lesson");
    expect(studyActivityFor("quick-lesson-12", "quick")).toBe("quick-lesson");
  });
  it("không tính round-N, luyện nhanh theo chủ đề, mock, games", () => {
    expect(studyActivityFor("round-1", "round")).toBeNull();
    expect(studyActivityFor("quick-animals", "quick")).toBeNull();
    expect(studyActivityFor("quick-round-1", "quick")).toBeNull();
    expect(studyActivityFor("mock", "round")).toBeNull();
    expect(studyActivityFor("games", "quick")).toBeNull();
    expect(studyActivityFor("", "round")).toBeNull();
  });
  it("sai chế độ → null", () => {
    expect(studyActivityFor("lesson-01", "quick")).toBeNull();
    expect(studyActivityFor("quick-lesson-01", "round")).toBeNull();
  });
});

describe("reviewCardState (P-11, P-19, P-20)", () => {
  const lessons: CardLesson[] = [
    { unit: 2, roundId: "lesson-02" },
    { unit: 1, roundId: "lesson-01" },
    { unit: 3, roundId: "lesson-03" },
  ];
  const noProgress: Pick<Progress, "bestByRound"> = { bestByRound: {} };
  const has = () => true;

  function entry(over: Partial<ReviewEntry> = {}): ReviewEntry {
    const t = T0 - 3 * 86_400_000;
    return {
      wrongCount: 1,
      firstWrongAtMs: t,
      lastWrongAtMs: t,
      lastWrongDay: dayKey(t),
      correctDays: [],
      ...over,
    };
  }
  function storeWith(n: number, over: Partial<ReviewStore> = {}): ReviewStore {
    const entries: Record<string, ReviewEntry> = {};
    for (let i = 1; i <= n; i++) entries[`q${i}`] = entry();
    return { ...createEmptyReviewStore(), entries, ...over };
  }

  it("trẻ mới (sổ trống, chưa có tiến bộ) → empty, bài 1 (P-20)", () => {
    const s = reviewCardState(createEmptyReviewStore(), noProgress, lessons, T0, has);
    expect(s).toEqual({ kind: "empty", nextLesson: { unit: 1, roundId: "lesson-01" } });
  });

  it("có câu cần ôn → due, count = số câu", () => {
    expect(reviewCardState(storeWith(3), noProgress, lessons, T0, has)).toEqual({
      kind: "due",
      count: 3,
    });
  });

  it("count tối đa 5 dù có nhiều câu hơn", () => {
    const s = reviewCardState(storeWith(12), noProgress, lessons, T0, has);
    expect(s).toEqual({ kind: "due", count: 5 });
  });

  it("câu không còn trong ngân hàng bị bỏ", () => {
    const store = storeWith(3);
    const s = reviewCardState(store, noProgress, lessons, T0, (id) => id !== "q1" && id !== "q2");
    expect(s).toEqual({ kind: "due", count: 1 });
    const none = reviewCardState(store, noProgress, lessons, T0, () => false);
    expect(none.kind).toBe("empty");
  });

  it("câu đã ôn đúng hôm nay không tính", () => {
    const store = storeWith(2);
    store.entries.q1 = entry({ correctDays: [dayKey(T0)] });
    expect(reviewCardState(store, noProgress, lessons, T0, has)).toEqual({ kind: "due", count: 1 });
  });

  it("hôm nay đã ôn xong → done-today kèm moreCount", () => {
    const store = storeWith(8, { lastReviewDoneDay: dayKey(T0) });
    expect(reviewCardState(store, noProgress, lessons, T0, has)).toEqual({
      kind: "done-today",
      moreCount: 8,
    });
  });

  it("done-today với moreCount 0 khi hết câu", () => {
    const store = storeWith(0, { lastReviewDoneDay: dayKey(T0) });
    expect(reviewCardState(store, noProgress, lessons, T0, has)).toEqual({
      kind: "done-today",
      moreCount: 0,
    });
  });

  it("lastReviewDoneDay là ngày khác → không phải done-today", () => {
    const store = storeWith(2, { lastReviewDoneDay: dayKey(T0 - 86_400_000 * 2) });
    expect(reviewCardState(store, noProgress, lessons, T0, has).kind).toBe("due");
  });

  it("empty: đạt lesson-01 → bài 2", () => {
    const progress = { bestByRound: { "lesson-01": { score: 150, timeMs: 1, achievedAtMs: 1 } } };
    expect(reviewCardState(createEmptyReviewStore(), progress, lessons, T0, has)).toEqual({
      kind: "empty",
      nextLesson: { unit: 2, roundId: "lesson-02" },
    });
  });
});

describe("nextLessonFor", () => {
  const lessons: CardLesson[] = [
    { unit: 3, roundId: "lesson-03" },
    { unit: 1, roundId: "lesson-01" },
    { unit: 2, roundId: "lesson-02" },
  ];
  const rec = (score: number) => ({ score, timeMs: 1, achievedAtMs: 1 });

  it("điểm dưới ngưỡng (149) chưa tính là đạt", () => {
    expect(nextLessonFor({ bestByRound: { "lesson-01": rec(149) } }, lessons).unit).toBe(1);
  });
  it("bỏ qua bài chưa đạt ở giữa: lấy bài chưa đạt đầu tiên theo Unit", () => {
    const p = { bestByRound: { "lesson-01": rec(200), "lesson-03": rec(200) } };
    expect(nextLessonFor(p, lessons)).toEqual({ unit: 2, roundId: "lesson-02" });
  });
  it("đạt hết → Bài 1", () => {
    const p = {
      bestByRound: { "lesson-01": rec(200), "lesson-02": rec(160), "lesson-03": rec(150) },
    };
    expect(nextLessonFor(p, lessons)).toEqual({ unit: 1, roundId: "lesson-01" });
  });
  it("danh sách bài rỗng → dự phòng Bài 1", () => {
    expect(nextLessonFor({ bestByRound: {} }, [])).toEqual({ unit: 1, roundId: "lesson-01" });
  });
});
