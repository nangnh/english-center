// T-6 (run 2026-12-04-phonics-practice): logic Luyện âm trên dữ liệu giả.
// Không import src/data: mọi bộ âm, bài học, quy tắc Unit dưới đây là fixture.
import { describe, expect, it } from "vitest";
import type { Lesson } from "@/types";
import type {
  PhonicsItem,
  PhonicsMark,
  PhonicsSet,
  PhonicsUnitRule,
} from "@/types/phonics";
import { marksMatchPosition, segmentWord, validateMarks } from "@/lib/phonics/marks";
import { candidateDistractors, isSafeDistractor } from "@/lib/phonics/distractors";
import {
  PHONICS_POINTS_PER_ITEM,
  check,
  createSession,
  currentQueueItem,
  markAudioFallback,
  next,
  phonicsReducer,
  select,
  starsFor,
  summary,
  type PhonicsSessionState,
} from "@/lib/phonics/session";
import { isBareSound, isSpeakable, spokenTextsOf, vocabularyOf } from "@/lib/phonics/spoken";
import { validatePhonicsSets } from "@/lib/phonics/validate";

const marked = (word: string, marks: PhonicsMark[]) =>
  segmentWord(word, marks)
    .filter((s) => s.marked)
    .map((s) => s.text);

// ---------------------------------------------------------------- marks
describe("marks: tô đúng vị trí", () => {
  it("tent tô hai chữ t (đầu và cuối)", () => {
    const marks = [
      { start: 0, end: 1 },
      { start: 3, end: 4 },
    ];
    expect(segmentWord("tent", marks)).toEqual([
      { text: "t", marked: true },
      { text: "en", marked: false },
      { text: "t", marked: true },
    ]);
    expect(validateMarks("tent", marks, ["t"])).toEqual([]);
    expect(marksMatchPosition("tent", marks, "start-end")).toBe(true);
  });

  it("sliding chỉ tô chữ i đầu tiên", () => {
    const marks = [{ start: 2, end: 3 }];
    const segs = segmentWord("sliding", marks);
    expect(segs).toEqual([
      { text: "sl", marked: false },
      { text: "i", marked: true },
      { text: "ding", marked: false },
    ]);
    expect(segs.filter((s) => s.marked)).toHaveLength(1);
    expect(validateMarks("sliding", marks, ["i"])).toEqual([]);
    expect(marksMatchPosition("sliding", marks, "middle")).toBe(true);
    expect(marksMatchPosition("sliding", marks, "start")).toBe(false);
  });

  it("bike tô chữ k", () => {
    const marks = [{ start: 2, end: 3 }];
    expect(marked("bike", marks)).toEqual(["k"]);
    expect(segmentWord("bike", marks).map((s) => s.text).join("")).toBe("bike");
    expect(validateMarks("bike", marks, ["k"])).toEqual([]);
  });

  it("popcorn tô cả hai chữ p, ghép lại vẫn đủ từ", () => {
    const marks = [
      { start: 0, end: 1 },
      { start: 2, end: 3 },
    ];
    const segs = segmentWord("popcorn", marks);
    expect(segs.map((s) => s.text).join("")).toBe("popcorn");
    expect(segs).toEqual([
      { text: "p", marked: true },
      { text: "o", marked: false },
      { text: "p", marked: true },
      { text: "corn", marked: false },
    ]);
    expect(validateMarks("popcorn", marks, ["p"])).toEqual([]);
  });

  it("segmentWord bỏ qua đoạn lỗi để UI không vỡ", () => {
    const segs = segmentWord("tent", [
      { start: 0, end: 1 },
      { start: 0, end: 2 }, // chồng
      { start: 3, end: 9 }, // ngoài biên
    ]);
    expect(segs.map((s) => s.text).join("")).toBe("tent");
    expect(segs.filter((s) => s.marked).map((s) => s.text)).toEqual(["t"]);
  });
});

describe("marks: validateMarks bắt lỗi", () => {
  it("không có đoạn tô", () => {
    expect(validateMarks("tent", [], ["t"])).toHaveLength(1);
  });
  it("đoạn ngoài biên", () => {
    expect(validateMarks("tent", [{ start: 3, end: 5 }], ["t"]).length).toBeGreaterThan(0);
    expect(validateMarks("tent", [{ start: -1, end: 1 }], ["t"]).length).toBeGreaterThan(0);
  });
  it("đoạn rỗng", () => {
    expect(validateMarks("tent", [{ start: 1, end: 1 }], ["t"]).length).toBeGreaterThan(0);
  });
  it("đoạn chồng nhau hoặc không sắp tăng", () => {
    const errs = validateMarks(
      "tent",
      [
        { start: 3, end: 4 },
        { start: 0, end: 1 },
      ],
      ["t"]
    );
    expect(errs.some((e) => e.includes("chồng"))).toBe(true);
    const overlap = validateMarks(
      "shop",
      [
        { start: 0, end: 2 },
        { start: 1, end: 2 },
      ],
      ["sh", "h"]
    );
    expect(overlap.some((e) => e.includes("chồng"))).toBe(true);
  });
  it("đoạn tô không khớp chữ viết cho phép", () => {
    const errs = validateMarks("tent", [{ start: 1, end: 2 }], ["t"]);
    expect(errs.some((e) => e.includes("không thuộc"))).toBe(true);
    // sliding tô i thứ hai vẫn hợp lệ về chữ; nhưng tô "id" thì sai
    expect(validateMarks("sliding", [{ start: 2, end: 4 }], ["i"]).length).toBeGreaterThan(0);
  });
  it("so sánh chữ viết không phân biệt hoa/thường", () => {
    expect(validateMarks("Tent", [{ start: 0, end: 1 }], ["t"])).toEqual([]);
  });
});

// ---------------------------------------------------------------- distractors
const ruleK: PhonicsUnitRule = {
  lessonId: "lesson-fx-k",
  unit: 1,
  sound: "k",
  graphemes: ["k"],
  targetLetters: ["k"],
  excludedWords: ["cake", "car", "box"],
};
const ruleS: PhonicsUnitRule = {
  lessonId: "lesson-fx-s",
  unit: 2,
  sound: "s",
  graphemes: ["s"],
  targetLetters: ["s"],
  excludedWords: ["juice", "rice"],
};
const ruleZ: PhonicsUnitRule = {
  lessonId: "lesson-fx-z",
  unit: 3,
  sound: "z",
  graphemes: ["z"],
  targetLetters: ["z"],
  excludedWords: ["shoes", "nose"],
};
const ruleN: PhonicsUnitRule = {
  lessonId: "lesson-fx-n",
  unit: 4,
  sound: "n",
  graphemes: ["n"],
  targetLetters: ["n"],
  excludedWords: ["blanket", "sliding"],
};
const ruleT: PhonicsUnitRule = {
  lessonId: "lesson-fx-t",
  unit: 5,
  sound: "t",
  graphemes: ["t"],
  targetLetters: ["t"],
  excludedWords: ["thirteen"],
};

describe("distractors: isSafeDistractor", () => {
  it("loại từ chứa chữ đích (không phân biệt hoa/thường)", () => {
    expect(isSafeDistractor("kite", ruleK)).toBe(false);
    expect(isSafeDistractor("BIKE", ruleK)).toBe(false);
    expect(isSafeDistractor("bus", ruleS)).toBe(false);
    expect(isSafeDistractor("tent", ruleT)).toBe(false);
  });
  it("loại từ trong bảng loại trừ", () => {
    expect(isSafeDistractor("cake", ruleK)).toBe(false);
    expect(isSafeDistractor("juice", ruleS)).toBe(false);
    expect(isSafeDistractor("shoes", ruleZ)).toBe(false);
    expect(isSafeDistractor("blanket", ruleN)).toBe(false);
    expect(isSafeDistractor("sliding", ruleN)).toBe(false);
    expect(isSafeDistractor("thirteen", ruleT)).toBe(false);
  });
  it("loại cặp âm gần chỉ có trong bảng loại trừ (không chứa chữ đích)", () => {
    expect(isSafeDistractor("car", ruleK)).toBe(false);
    expect(isSafeDistractor("box", ruleK)).toBe(false);
    expect(isSafeDistractor(" Juice ", ruleS)).toBe(false);
  });
  it("nhận từ an toàn, bỏ chuỗi rỗng", () => {
    expect(isSafeDistractor("fish", ruleK)).toBe(true);
    expect(isSafeDistractor("ball", ruleS)).toBe(true);
    expect(isSafeDistractor("   ", ruleK)).toBe(false);
  });
});

describe("distractors: candidateDistractors", () => {
  const pool = [
    { en: "kite", unit: 1 }, // cùng Unit
    { en: "fish", unit: 1 }, // cùng Unit, an toàn về chữ nhưng phải bỏ
    { en: "bike", unit: 2 }, // chứa k
    { en: "cake", unit: 3 }, // loại trừ
    { en: "ball", unit: 2 },
    { en: "doll", unit: 3 },
    { en: "pen", unit: 4 },
    { en: "Ball", unit: 5 }, // trùng
    { en: "egg", unit: 6 },
    { en: "hat", unit: 7 },
    { en: "box", unit: 8 }, // loại trừ
    { en: "mop", unit: 9 },
  ];

  it("không chứa chữ đích, không nằm trong bảng loại trừ, không cùng Unit, không trùng", () => {
    const out = candidateDistractors(pool, ruleK, 4);
    for (const c of out) {
      expect(c.unit).not.toBe(ruleK.unit);
      expect(c.en.toLowerCase()).not.toContain("k");
      expect(ruleK.excludedWords).not.toContain(c.en.toLowerCase());
    }
    const words = out.map((c) => c.en.toLowerCase()).sort();
    expect(words).toEqual(["ball", "doll", "egg", "hat", "mop", "pen"]);
  });

  it("ưu tiên từ của Unit trước preferUnitsBefore", () => {
    const out = candidateDistractors(pool, ruleK, 4);
    const firstAfter = out.findIndex((c) => c.unit >= 4);
    expect(out.slice(0, firstAfter).every((c) => c.unit < 4)).toBe(true);
    expect(out.slice(firstAfter).every((c) => c.unit >= 4)).toBe(true);
    expect(out.slice(0, firstAfter).map((c) => c.en).sort()).toEqual(["ball", "doll"]);
  });

  it("ổn định theo seed (lessonId): chạy lại cho cùng kết quả, không đổi pool đầu vào", () => {
    const copy = pool.map((p) => ({ ...p }));
    const a = candidateDistractors(pool, ruleK, 4);
    const b = candidateDistractors([...pool], ruleK, 4);
    expect(b).toEqual(a);
    expect(pool).toEqual(copy);
  });

  it("thứ tự phụ thuộc lessonId (seed), không phụ thuộc thứ tự lần gọi", () => {
    const big = Array.from({ length: 30 }, (_, i) => ({ en: `w${String.fromCharCode(97 + (i % 26))}${i}x`, unit: 20 }))
      .filter((c) => !c.en.includes("k"));
    const orders = new Set(
      ["s1", "s2", "s3", "s4", "s5"].map((id) =>
        candidateDistractors(big, { ...ruleK, lessonId: id }, 4)
          .map((c) => c.en)
          .join(",")
      )
    );
    expect(orders.size).toBeGreaterThan(1);
    expect(candidateDistractors(big, { ...ruleK, lessonId: "s1" }, 4)).toEqual(
      candidateDistractors(big, { ...ruleK, lessonId: "s1" }, 4)
    );
  });
});

// ---------------------------------------------------------------- session
const opt = (id: string, en: string, hasSound: boolean) => ({
  id,
  en,
  asset: `/illustrations/${en}.svg`,
  alt: `a ${en}`,
  hasSound,
});

function item(id: string, step: "find" | "odd", correctOptionId: string): PhonicsItem {
  return {
    id,
    step,
    promptEn: step === "find" ? "Find the picture." : "Find the odd one out.",
    explanationEn: "Look and listen.",
    options: [opt("a", "kite", true), opt("b", "fish", false), opt("c", "ball", false)],
    correctOptionId,
    difficulty: 1,
  };
}

const sessionSet: PhonicsSet = {
  lessonId: "lesson-fx-k",
  unit: 1,
  sound: "k",
  titleEn: "Sound k",
  meet: [
    {
      en: "kite",
      asset: "/illustrations/kite.svg",
      alt: "a kite",
      marks: [{ start: 0, end: 1 }],
      position: "start",
    },
  ],
  // Cố tình xen kẽ để kiểm thứ tự Find rồi Odd.
  items: [
    item("ph-u01-o1", "odd", "b"),
    item("ph-u01-f1", "find", "a"),
    item("ph-u01-o2", "odd", "c"),
    item("ph-u01-f2", "find", "a"),
    item("ph-u01-f3", "find", "a"),
  ],
};

const answer = (s: PhonicsSessionState, optionId: string) => check(select(s, optionId));

describe("session", () => {
  it("bắt đầu ở Meet, không chấm, Tiếp đi được ngay", () => {
    let s = createSession(sessionSet);
    expect(s.step).toBe("meet");
    expect(currentQueueItem(s)).toBeNull();
    // Ở Meet chọn/kiểm tra không có tác dụng
    expect(select(s, "a")).toBe(s);
    expect(check(s)).toBe(s);
    expect(s.resultsById).toEqual({});
    s = next(s);
    expect(s.step).toBe("find");
    expect(Object.keys(s.resultsById)).toHaveLength(0);
  });

  it("thứ tự: mọi câu Find rồi mọi câu Odd one out", () => {
    const s = createSession(sessionSet);
    expect(s.queue.map((q) => q.id)).toEqual([
      "ph-u01-f1",
      "ph-u01-f2",
      "ph-u01-f3",
      "ph-u01-o1",
      "ph-u01-o2",
    ]);
    // Đi hết lượt và ghi lại step
    let st = next(s);
    const steps: string[] = [];
    while (st.step !== "done") {
      steps.push(st.step);
      st = next(answer(st, currentQueueItem(st)!.correctOptionId));
    }
    expect(steps).toEqual(["find", "find", "find", "odd", "odd"]);
  });

  it("sai lần 1 → retry, chưa chấm, không lộ đáp án đúng", () => {
    const s0 = next(createSession(sessionSet));
    const s1 = answer(s0, "b");
    expect(s1.phase).toBe("retry");
    expect(s1.tries).toBe(1);
    expect(s1.resultsById).toEqual({});
    expect(s1.selectedOptionId).toBeNull();
    expect(s1.lastWrongOptionId).toBe("b");
    // Ngoài queue (dữ liệu nội bộ), không trường nào chứa đáp án đúng "a"
    const { queue: _queue, ...visible } = s1;
    void _queue;
    expect(JSON.stringify(visible)).not.toContain('"a"');
    // Không đi tiếp được khi chưa chấm
    expect(next(s1)).toBe(s1);
  });

  it("đúng ở lần 2 vẫn đủ 10 điểm", () => {
    const s = answer(answer(next(createSession(sessionSet)), "c"), "a");
    expect(s.phase).toBe("graded");
    expect(s.resultsById["ph-u01-f1"]).toEqual({
      correct: true,
      score: PHONICS_POINTS_PER_ITEM,
      chosenOptionId: "a",
      tries: 2,
    });
    expect(PHONICS_POINTS_PER_ITEM).toBe(10);
  });

  it("đúng lần 1 được 10 điểm", () => {
    const s = answer(next(createSession(sessionSet)), "a");
    expect(s.resultsById["ph-u01-f1"]).toMatchObject({ correct: true, score: 10, tries: 1 });
  });

  it("sai 2 lần → chấm sai 0 điểm", () => {
    const s = answer(answer(next(createSession(sessionSet)), "b"), "c");
    expect(s.phase).toBe("graded");
    expect(s.resultsById["ph-u01-f1"]).toEqual({
      correct: false,
      score: 0,
      chosenOptionId: "c",
      tries: 2,
    });
  });

  it("không chấm lại câu đã chấm, không đổi lựa chọn sau khi chấm", () => {
    const graded = answer(next(createSession(sessionSet)), "b");
    const g2 = check(select(graded, "a"));
    expect(g2.phase).toBe("graded");
    const s = answer(graded, "c");
    expect(s.resultsById["ph-u01-f1"].score).toBe(0);
    expect(check(s)).toBe(s);
    expect(select(s, "a")).toBe(s);
    expect(s.resultsById["ph-u01-f1"]).toEqual(check(select(s, "a")).resultsById["ph-u01-f1"]);
  });

  it("không kiểm tra khi chưa chọn tranh", () => {
    const s0 = next(createSession(sessionSet));
    expect(check(s0)).toBe(s0);
  });

  it("markAudioFallback không đổi điểm hay trạng thái chấm", () => {
    let s = next(createSession(sessionSet));
    const before = { ...s };
    s = markAudioFallback(s, "ph-u01-f1");
    expect(s.audioFallbackIds).toEqual(["ph-u01-f1"]);
    expect(markAudioFallback(s, "ph-u01-f1")).toBe(s);
    expect(s.phase).toBe(before.phase);
    expect(s.resultsById).toEqual(before.resultsById);
    s = answer(s, "a");
    expect(s.resultsById["ph-u01-f1"].score).toBe(10);
    const s2 = markAudioFallback(s, "ph-u01-f2");
    expect(s2.resultsById).toEqual(s.resultsById);
    expect(summary(s2).score).toBe(summary(s).score);
  });

  it("starsFor: 3 khi đúng hết, 2 khi ≥ 60%, 1 còn lại", () => {
    expect(starsFor(5, 5)).toBe(3);
    expect(starsFor(4, 5)).toBe(2);
    expect(starsFor(3, 5)).toBe(2); // đúng 60%
    expect(starsFor(6, 10)).toBe(2);
    expect(starsFor(59, 100)).toBe(1);
    expect(starsFor(2, 5)).toBe(1);
    expect(starsFor(0, 5)).toBe(1);
    expect(starsFor(0, 0)).toBe(1);
  });

  it("summary và reducer trên cả lượt", () => {
    let s = phonicsReducer(createSession(sessionSet), { type: "NEXT" });
    // f1 đúng, f2 đúng lần 2, f3 sai 2 lần, o1 đúng, o2 sai 2 lần → 3/5
    const plan: string[][] = [["a"], ["b", "a"], ["b", "c"], ["b"], ["a", "b"]];
    for (const tries of plan) {
      for (const id of tries) {
        s = phonicsReducer(s, { type: "SELECT", optionId: id });
        s = phonicsReducer(s, { type: "CHECK" });
      }
      s = phonicsReducer(s, { type: "NEXT" });
    }
    expect(s.step).toBe("done");
    expect(summary(s)).toEqual({ correct: 3, total: 5, score: 30, maxScore: 50, stars: 2 });
    const r = phonicsReducer(s, { type: "RESTART", set: sessionSet });
    expect(r.step).toBe("meet");
    expect(r.resultsById).toEqual({});
  });
});

// ---------------------------------------------------------------- spoken
describe("spoken", () => {
  it("isBareSound: âm/chữ đứng riêng là true, từ là false", () => {
    for (const t of ["k", "sh", "er", "/k/", "k, k", "K"]) expect(isBareSound(t)).toBe(true);
    for (const t of ["kite", "a kite", "ship"]) expect(isBareSound(t)).toBe(false);
  });

  it('"ox" là từ hợp lệ khi có trong vocabulary', () => {
    expect(isBareSound("ox")).toBe(true);
    expect(isBareSound("ox", new Set(["ox"]))).toBe(false);
    expect(isBareSound(" OX ", new Set(["ox"]))).toBe(false);
  });

  const oxSet: PhonicsSet = {
    lessonId: "lesson-fx-o",
    unit: 9,
    sound: "o",
    titleEn: "Sound o",
    meet: [
      { en: "ox", asset: "/illustrations/ox.svg", alt: "an ox", marks: [{ start: 0, end: 1 }], position: "start" },
      { en: "mop", asset: "/illustrations/mop.svg", alt: "a mop", marks: [{ start: 1, end: 2 }], position: "middle" },
    ],
    items: [
      {
        id: "ph-u09-f1",
        step: "find",
        promptEn: "Find the picture.",
        explanationEn: "Mop has the sound.",
        options: [opt("a", "mop", true), opt("b", "fish", false), opt("c", "ox", true)],
        correctOptionId: "a",
        difficulty: 1,
      },
    ],
  };

  it("spokenTextsOf chỉ gồm từ, không trùng, không có âm đứng riêng", () => {
    const texts = spokenTextsOf(oxSet);
    expect(texts).toEqual(["ox", "mop", "fish"]);
    const vocab = vocabularyOf(oxSet);
    expect(texts.every((t) => !isBareSound(t, vocab))).toBe(true);
    expect(texts).not.toContain(oxSet.sound);
    expect(texts).not.toContain("Find the picture.");
    expect(spokenTextsOf(oxSet, { readPrompts: true })).toContain("Find the picture.");
  });

  it("isSpeakable: chặn âm đứng riêng và văn bản ngoài danh sách", () => {
    expect(isSpeakable(oxSet, "ox")).toBe(true);
    expect(isSpeakable(oxSet, "mop")).toBe(true);
    expect(isSpeakable(oxSet, "o")).toBe(false);
    expect(isSpeakable(oxSet, "Sound o")).toBe(false);
    expect(isSpeakable(oxSet, "Mop has the sound.")).toBe(false);
  });
});

// ---------------------------------------------------------------- validate
const lessonT: Lesson = {
  id: "lesson-fx-t",
  unit: 5,
  titleEn: "At the park",
  phonics: "t",
  words: [
    { en: "tent", asset: "/illustrations/tent.svg", alt: "a tent" },
    { en: "tiger", asset: "/illustrations/tiger.svg", alt: "a tiger" },
    { en: "cat", asset: "/illustrations/cat.svg", alt: "a cat" },
  ],
};
const lessonOther: Lesson = {
  id: "lesson-fx-other",
  unit: 6,
  titleEn: "My things",
  phonics: "b",
  words: [
    { en: "fish", asset: "/illustrations/fish.svg", alt: "a fish" },
    { en: "ball", asset: "/illustrations/ball.svg", alt: "a ball" },
    { en: "juice", asset: "/illustrations/juice.svg", alt: "a glass of juice" },
    { en: "thirteen", asset: "/illustrations/thirteen.svg", alt: "the number thirteen" },
  ],
};
const lessons = [lessonT, lessonOther];
const word = (en: string) => lessons.flatMap((l) => l.words).find((w) => w.en === en)!;
const pic = (id: string, en: string, hasSound: boolean) => ({ id, ...word(en), hasSound });

function validSet(): PhonicsSet {
  return {
    lessonId: "lesson-fx-t",
    unit: 5,
    sound: "t",
    titleEn: "Sound t",
    meet: [
      { ...word("tent"), marks: [{ start: 0, end: 1 }, { start: 3, end: 4 }], position: "start-end" },
      { ...word("tiger"), marks: [{ start: 0, end: 1 }], position: "start" },
      { ...word("cat"), marks: [{ start: 2, end: 3 }], position: "end" },
    ],
    items: [
      {
        id: "ph-u05-f1",
        step: "find",
        promptEn: "Which picture has the sound?",
        explanationEn: "Tent has the sound.",
        options: [pic("a", "tent", true), pic("b", "fish", false), pic("c", "ball", false)],
        correctOptionId: "a",
        difficulty: 1,
      },
      {
        id: "ph-u05-o1",
        step: "odd",
        promptEn: "Find the odd one out.",
        explanationEn: "Fish does not have the sound.",
        options: [pic("a", "tiger", true), pic("b", "cat", true), pic("c", "fish", false)],
        correctOptionId: "c",
        difficulty: 2,
      },
    ],
  };
}
const ruleFxT: PhonicsUnitRule = {
  lessonId: "lesson-fx-t",
  unit: 5,
  sound: "t",
  graphemes: ["t"],
  targetLetters: ["t"],
  excludedWords: ["thirteen"],
};
const assetExists = () => true;
const run = (sets: PhonicsSet[], opts = {}) =>
  validatePhonicsSets(sets, lessons, [ruleFxT], assetExists, opts);
const expectError = (set: PhonicsSet, pattern: RegExp) => {
  const r = run([set]);
  expect(r.ok).toBe(false);
  expect(r.errors.some((e) => pattern.test(e))).toBe(true);
};

describe("validate", () => {
  it("bộ hợp lệ không có lỗi", () => {
    expect(run([validSet()])).toEqual({ ok: true, errors: [] });
  });

  it("2 đáp án đúng (hai phương án cùng id đáp án)", () => {
    const s = validSet();
    s.items[0].options[1] = { ...s.items[0].options[1], id: "a" };
    expectError(s, /correctOptionId phải khớp đúng một/);
  });

  it("correctOptionId không khớp phương án nào", () => {
    const s = validSet();
    s.items[0].correctOptionId = "z";
    expectError(s, /correctOptionId phải khớp đúng một/);
  });

  it("Find có 2 tranh có âm", () => {
    const s = validSet();
    s.items[0].options[1] = pic("b", "tiger", true);
    expectError(s, /Find cần đúng 1 tranh có âm/);
  });

  it("Find chọn sai tranh làm đáp án", () => {
    const s = validSet();
    s.items[0].correctOptionId = "b";
    expectError(s, /đáp án Find phải là tranh có âm/);
  });

  it("Odd one out không có tranh thiếu âm", () => {
    const s = validSet();
    s.items[1].options[2] = pic("c", "tent", true);
    expectError(s, /Odd one out cần đúng 1 tranh không có âm/);
  });

  it("id câu trùng", () => {
    const s = validSet();
    s.items[1] = { ...s.items[1], id: "ph-u05-f1", step: "find" };
    expectError(s, /id trùng/);
  });

  it("id sai dạng hoặc lệch Unit/step", () => {
    const a = validSet();
    a.items[0].id = "u05-find-1";
    expectError(a, /id phải dạng/);
    const b = validSet();
    b.items[0].id = "ph-u06-f1";
    expectError(b, /số Unit trong id khác bài/);
    const c = validSet();
    c.items[0].id = "ph-u05-o9";
    expectError(c, /tiền tố id không khớp step/);
  });

  it("chuỗi có chữ tiếng Việt", () => {
    const a = validSet();
    a.items[0].promptEn = "Tìm tranh có âm t";
    expectError(a, /promptEn rỗng hoặc không phải ASCII/);
    const b = validSet();
    b.items[1].explanationEn = "Con cá không có âm.";
    expectError(b, /explanationEn rỗng hoặc không phải ASCII/);
    const c = validSet();
    c.titleEn = "Âm t";
    expectError(c, /titleEn/);
  });

  it("có trường promptVi (English-first, không có trường tiếng Việt)", () => {
    const s = validSet();
    (s.items[0] as PhonicsItem & { promptVi: string }).promptVi = "Tim tranh co am t";
    const r = run([s]);
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => /promptVi/.test(e))).toBe(true);
  });

  it('câu "starts with" cho từ có âm ở cuối', () => {
    const s = validSet();
    s.items[0] = {
      ...s.items[0],
      promptEn: "Which word starts with t?",
      options: [pic("a", "cat", true), pic("b", "fish", false), pic("c", "ball", false)],
    };
    expectError(s, /starts\/ends with/);
  });

  it("nhiễu không an toàn (bảng loại trừ / chứa chữ đích)", () => {
    const s = validSet();
    s.items[0].options[2] = pic("c", "thirteen", false);
    expectError(s, /nhiễu "thirteen" không an toàn/);
  });

  it("marks sai trong Meet", () => {
    const a = validSet();
    a.meet[0].marks = [{ start: 1, end: 2 }];
    expectError(a, /không thuộc chữ viết cho phép/);
    const b = validSet();
    b.meet[2].position = "start";
    expectError(b, /marks không khớp vị trí/);
  });

  it("văn bản phát là âm đứng riêng", () => {
    const s = validSet();
    s.items[0].options[1] = { ...pic("b", "fish", false), en: "sh" };
    expectError(s, /âm\/chữ đứng riêng/);
  });

  it("lessonId trùng", () => {
    const r = run([validSet(), validSet()]);
    expect(r.errors.some((e) => /lessonId trùng/.test(e))).toBe(true);
  });

  it("sound lệch Lesson.phonics", () => {
    const s = validSet();
    s.sound = "k";
    expectError(s, /sound "k" khác Lesson.phonics/);
  });

  it("asset không tồn tại", () => {
    const r = validatePhonicsSets([validSet()], lessons, [ruleFxT], (p) => p !== "/illustrations/fish.svg");
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => /asset không tồn tại/.test(e))).toBe(true);
  });
});

describe("validate: từ khác bài (C-4, crossLessonWords)", () => {
  // Câu Odd trộn: tiger (của bài) + thirteen (khác bài, có chữ t) + fish (không có âm).
  const mixedSet = (crossEn: string): PhonicsSet => {
    const s = validSet();
    s.items[1] = {
      ...s.items[1],
      options: [pic("a", "tiger", true), pic("b", crossEn, true), pic("c", "fish", false)],
    };
    if (crossEn === "fish") s.items[1].options[2] = pic("c", "ball", false);
    return s;
  };
  const crossError = (r: { errors: string[] }, en: string) =>
    r.errors.some((e) => e.includes(`"${en}" có âm nhưng không phải từ của bài`));

  it("hợp lệ khi từ khác bài có trong danh sách của bài và chứa chữ đích", () => {
    const r = run([mixedSet("thirteen")], { crossLessonWords: { "lesson-fx-t": ["thirteen"] } });
    expect(r).toEqual({ ok: true, errors: [] });
  });

  it("bị chặn khi không có trong danh sách (kể cả danh sách của bài khác) hoặc không chứa chữ đích", () => {
    const notListed = run([mixedSet("thirteen")], {
      crossLessonWords: { "lesson-fx-t": ["juice"], "lesson-fx-other": ["thirteen"] },
    });
    expect(crossError(notListed, "thirteen")).toBe(true);
    const noLetter = run([mixedSet("fish")], { crossLessonWords: { "lesson-fx-t": ["fish"] } });
    expect(crossError(noLetter, "fish")).toBe(true);
  });

  it("không truyền tùy chọn thì giữ hành vi cũ: tranh có âm phải là từ của bài", () => {
    const r = run([mixedSet("thirteen")]);
    expect(r.ok).toBe(false);
    expect(crossError(r, "thirteen")).toBe(true);
  });
});
