// T-4 — unit test lõi dạng `listen-spell` (run 2026-12-01-listen-and-spell).
// REQ-1, REQ-2, REQ-3, REQ-8, REQ-13. Dùng câu giả nội tuyến, không phụ thuộc câu `ls-…`
// trong src/data (trừ một test "dữ liệu thật vẫn hợp lệ").
import { describe, it, expect, vi, beforeEach } from "vitest";
import fc from "fast-check";
import { existsSync } from "node:fs";
import { join } from "node:path";
import type {
  Answer,
  Lesson,
  ListenSpellQuestion,
  Question,
  QuestionKind,
  Round,
  SentenceBuilderQuestion,
} from "@/types";
import { QUESTION_KINDS } from "@/types";
import {
  FORBIDDEN_SOURCE_PATTERNS,
  LISTEN_SPELL_ANSWER_RE,
  assembleSlots,
  buildListenSpellTiles,
  countWholeWord,
  findTargetIndex,
  forbiddenSourceMatch,
  splitSentence,
} from "@/lib/listenSpell";
import type { LetterTile } from "@/lib/letters";
import { validateBank, validateQuestion } from "@/lib/validation";
import { CORRECT_SCORE, evaluate } from "@/lib/scoring";
import { createAttempt, engineReducer } from "@/lib/engine";
import { examPool, resolvePlayParam } from "@/lib/session";
import * as data from "@/data";

// Bọc hàm tra dữ liệu để thay bằng câu giả trong test resolvePlayParam (C-6);
// mặc định vẫn gọi bản thật.
vi.mock("@/data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/data")>();
  return {
    ...actual,
    getRound: vi.fn(actual.getRound),
    getQuestionsByLesson: vi.fn(actual.getQuestionsByLesson),
    getQuestionsForRound: vi.fn(actual.getQuestionsForRound),
  };
});

// ---------- Fixture ----------

const LESSON_ID = "lesson-01";

function lsWord(over: Partial<ListenSpellQuestion> = {}): ListenSpellQuestion {
  return {
    id: "ls-test-w",
    topic: "lessons",
    kind: "listen-spell",
    variant: "word",
    difficulty: 1,
    lessonId: LESSON_ID,
    promptEn: "Listen and spell.",
    explanationEn: 'The word is "box".',
    answerEn: "box",
    speechTextEn: "box",
    hintAsset: "/illustrations/box.svg",
    hintAlt: "A box",
    readingFallback: { promptEn: "Look and spell." },
    ...over,
  };
}

function lsSentence(over: Partial<ListenSpellQuestion> = {}): ListenSpellQuestion {
  return lsWord({
    id: "ls-test-s",
    variant: "sentence",
    difficulty: 2,
    explanationEn: "This is a box.",
    speechTextEn: "This is a box.",
    ...over,
  });
}

const errs = (q: Question) => validateQuestion(q).join("\n");

/** Ô trả lời ghép đúng từ đích: mỗi chữ lấy một ô chưa dùng có cùng chữ. */
function correctSlots(tiles: readonly LetterTile[], answer: string): string[] {
  const used = new Set<string>();
  return answer.split("").map((ch) => {
    const t = tiles.find((x) => !used.has(x.id) && x.letter === ch);
    if (!t) throw new Error(`thiếu ô chữ "${ch}"`);
    used.add(t.id);
    return t.id;
  });
}

const answerOf = (slots: Array<string | null>): Answer => ({ kind: "listen-spell", slots });

// Câu đủ 7 dạng bắt buộc (giống lesson-validation.test.ts) để dựng vòng giả.
function make(id: string, kind: QuestionKind, lessonId?: string): Question {
  const base = {
    id,
    topic: "animals" as const,
    difficulty: 1 as const,
    promptEn: "Look and choose.",
    explanationEn: "Good job.",
    ...(lessonId ? { lessonId } : {}),
  };
  switch (kind) {
    case "choice":
      return {
        ...base,
        kind,
        questionEn: "What is this?",
        options: [
          { id: "a", textEn: "cat" },
          { id: "b", textEn: "dog" },
        ],
        correctOptionId: "a",
      };
    case "picture-choice":
      return {
        ...base,
        kind,
        questionEn: "Look and choose.",
        options: [
          { id: "a", asset: "/illustrations/cat.svg", alt: "A cat" },
          { id: "b", asset: "/illustrations/dog.svg", alt: "A dog" },
        ],
        correctOptionId: "a",
      };
    case "matching":
      return {
        ...base,
        kind,
        pairs: [
          { id: "p1", leftEn: "cat", rightAsset: "/illustrations/cat.svg", rightAlt: "A cat" },
          { id: "p2", leftEn: "dog", rightAsset: "/illustrations/dog.svg", rightAlt: "A dog" },
          { id: "p3", leftEn: "pig", rightAsset: "/illustrations/pig.svg", rightAlt: "A pig" },
        ],
      };
    case "fill":
      return { ...base, kind, questionEn: "A c__ is here.", acceptedAnswers: ["cat"] };
    case "listening-choice":
      return {
        ...base,
        kind,
        speechTextEn: "cat",
        options: [
          { id: "a", textEn: "cat" },
          { id: "b", textEn: "dog" },
        ],
        correctOptionId: "a",
        readingFallback: { promptEn: "Read and choose.", questionEn: "Which word is cat?" },
      };
    case "spell-fill":
      return { ...base, kind, answerEn: "cat", blankIndexes: [1] };
    case "unscramble":
      return { ...base, kind, answerEn: "cat" };
  }
  throw new Error(`kind lạ ${kind}`);
}

const LESSON: Lesson = {
  id: LESSON_ID,
  unit: 1,
  titleEn: "Unit 1",
  phonics: "b",
  words: [
    { en: "cat", asset: "/illustrations/cat.svg", alt: "A cat" },
    { en: "box", asset: "/illustrations/box.svg", alt: "A box" },
  ],
};

function round(ids: string[], over: Partial<Round> = {}): Round {
  return {
    id: "lr-test",
    titleVi: "Bài 1",
    kind: "lesson",
    lessonId: LESSON_ID,
    questionIds: ids,
    stageSize: 5,
    durationSeconds: 1800,
    passScore: 150,
    ...over,
  };
}

/** 18 câu đủ 7 dạng + 2 câu listen-spell (vị trí 3 và 6, như C-5b thay 2 câu/vòng). */
function bankWithListenSpell(): { qs: Question[]; ids: string[] } {
  const qs: Question[] = [];
  for (let i = 0; i < 18; i++)
    qs.push(make(`g-${i}`, QUESTION_KINDS[i % QUESTION_KINDS.length], LESSON_ID));
  qs.splice(2, 0, lsWord());
  qs.splice(5, 0, lsSentence());
  return { qs, ids: qs.map((q) => q.id) };
}

// ---------- validateQuestion (REQ-1, REQ-2, REQ-3) ----------

describe("validateQuestion: listen-spell", () => {
  it("câu mẫu nghe-từ và nghe-câu hợp lệ", () => {
    expect(validateQuestion(lsWord())).toEqual([]);
    expect(validateQuestion(lsSentence())).toEqual([]);
  });

  it("thiếu lessonId / promptEn / explanationEn / readingFallback ⇒ lỗi", () => {
    expect(errs(lsWord({ lessonId: undefined }))).toMatch(/cần lessonId/);
    expect(errs(lsWord({ promptEn: undefined }))).toMatch(/cần promptEn/);
    expect(errs(lsWord({ promptEn: "" }))).toMatch(/cần promptEn/);
    expect(errs(lsWord({ explanationEn: undefined }))).toMatch(/cần explanationEn/);
    expect(errs(lsWord({ readingFallback: undefined as never }))).toMatch(
      /cần readingFallback\.promptEn/
    );
    expect(errs(lsWord({ readingFallback: { promptEn: "" } }))).toMatch(
      /cần readingFallback\.promptEn/
    );
  });

  it("có promptVi hoặc explanationVi ⇒ lỗi (English-first)", () => {
    expect(errs(lsWord({ promptVi: "Nghe rồi ghép chữ." }))).toMatch(/không dùng promptVi/);
    expect(errs(lsWord({ explanationVi: "Từ là box." }))).toMatch(/không dùng explanationVi/);
  });

  it("đề/giải thích/đề thay thế chứa tiếng Việt ⇒ lỗi", () => {
    expect(errs(lsWord({ promptEn: "Nghe và ghép." }))).toMatch(/promptEn phải là tiếng Anh/);
    expect(errs(lsWord({ readingFallback: { promptEn: "Nhìn và ghép." } }))).toMatch(
      /readingFallback\.promptEn phải là tiếng Anh/
    );
  });

  it.each([
    ["yo-yo", "gạch nối"],
    ["ice cream", "khoảng trắng"],
    ["Box", "chữ hoa"],
    ["b", "1 chữ"],
    ["", "rỗng"],
    ["box1", "chữ số"],
  ])('answerEn "%s" (%s) ⇒ lỗi', (answerEn) => {
    const q = lsWord({ answerEn, speechTextEn: answerEn });
    expect(errs(q)).toMatch(/answerEn phải gồm chữ thường a–z/);
  });

  it("LISTEN_SPELL_ANSWER_RE: chỉ nhận chuỗi a–z, ≥ 2 chữ", () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[a-z]{2,12}$/), (w) => LISTEN_SPELL_ANSWER_RE.test(w))
    );
    fc.assert(
      fc.property(fc.string(), (s) => {
        const valid = /^[a-z]{2,}$/.test(s);
        return LISTEN_SPELL_ANSWER_RE.test(s) === valid;
      })
    );
  });

  it("nghe-từ: speechTextEn phải bằng đúng answerEn", () => {
    expect(errs(lsWord({ speechTextEn: "Box" }))).toMatch(/speechTextEn phải bằng đúng answerEn/);
    expect(errs(lsWord({ speechTextEn: "a box" }))).toMatch(/speechTextEn phải bằng đúng answerEn/);
    expect(errs(lsWord({ speechTextEn: "" }))).toMatch(/thiếu speechTextEn/);
  });

  it("nghe-câu: từ đích phải xuất hiện nguyên vẹn đúng 1 lần", () => {
    // "ox" nằm trong "box" không tính.
    const ox = lsSentence({ answerEn: "ox", speechTextEn: "This is a box." });
    expect(errs(ox)).toMatch(/chứa từ "ox" đúng 1 lần \(hiện 0\)/);
    // hai lần
    const twice = lsSentence({ speechTextEn: "A box and a box." });
    expect(errs(twice)).toMatch(/chứa từ "box" đúng 1 lần \(hiện 2\)/);
    // ghép gạch nối không tính
    const yo = lsSentence({ answerEn: "yo", speechTextEn: "This is a yo-yo." });
    expect(errs(yo)).toMatch(/hiện 0/);
    // số nhiều không tính là từ đích
    const plural = lsSentence({ speechTextEn: "These are boxes." });
    expect(errs(plural)).toMatch(/hiện 0/);
  });

  it("nghe-câu: từ đích viết hoa đầu câu vẫn được nhận (không phân biệt hoa/thường)", () => {
    expect(validateQuestion(lsSentence({ speechTextEn: "Box is red." }))).toEqual([]);
    expect(validateQuestion(lsSentence({ speechTextEn: "Is it a box?" }))).toEqual([]);
    expect(validateQuestion(lsSentence({ speechTextEn: "I have a box, too." }))).toEqual([]);
  });

  it.each([
    ["The word is box.", /The word is/],
    ["You heard box.", /You heard/],
    ["Box starts with b.", /starts with/],
    ["The box ends with x.", /ends with/],
    ["My box has the letter x.", /has the letter/],
    ["This is a __ box.", /__/],
    ["Find the box.", /Find/],
    ["  find the box.", /Find/],
    ["Which one is the box?", /Which one is/],
    ['This is a "box".', /ngoặc kép/],
    ["This is a “box”.", /ngoặc kép/],
  ])('nghe-câu "%s" khớp mẫu cấm ⇒ lỗi', (speechTextEn, re) => {
    const e = errs(lsSentence({ speechTextEn }));
    expect(e).toMatch(/khớp mẫu bị cấm/);
    expect(e).toMatch(re);
  });

  it("câu thường không bị chặn nhầm bởi mẫu cấm (Find/Which giữa câu)", () => {
    expect(forbiddenSourceMatch("I can find my box.")).toBeNull();
    expect(forbiddenSourceMatch("This is a box.")).toBeNull();
    expect(forbiddenSourceMatch("It's a box.")).toBeNull();
    expect(validateQuestion(lsSentence({ speechTextEn: "I can find my box." }))).toEqual([]);
  });

  it("FORBIDDEN_SOURCE_PATTERNS có đủ hai mẫu C-2a (Find …, Which one is …)", () => {
    const srcs = FORBIDDEN_SOURCE_PATTERNS.map((r) => r.source).join("\n");
    expect(srcs).toMatch(/Find/);
    expect(srcs).toMatch(/Which one is/);
  });

  it("variant lạ ⇒ lỗi", () => {
    expect(errs(lsWord({ variant: "letter" as never }))).toMatch(/variant phải là/);
  });

  it("thiếu hintAsset / hintAlt ⇒ lỗi", () => {
    expect(errs(lsWord({ hintAsset: "" }))).toMatch(/cần hintAsset và hintAlt/);
    expect(errs(lsWord({ hintAlt: "" }))).toMatch(/cần hintAsset và hintAlt/);
  });
});

// ---------- validateBank (REQ-8, REQ-13) ----------

describe("validateBank: listen-spell", () => {
  it("vòng bài có 2 câu listen-spell, đủ 7 dạng ⇒ hợp lệ", () => {
    const { qs, ids } = bankWithListenSpell();
    expect(ids).toHaveLength(20);
    const r = validateBank(qs, [round(ids)], { lessons: [LESSON] });
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it("câu listen-spell trong vòng exam ⇒ lỗi", () => {
    const { qs, ids } = bankWithListenSpell();
    const exam = round(ids, { id: "round-x", kind: "exam", lessonId: undefined });
    const r = validateBank(qs, [exam], { lessons: [LESSON] });
    expect(r.ok).toBe(false);
    expect(r.errors.join("\n")).toMatch(/nghe rồi ghép chữ "ls-test-w" không được nằm trong vòng thi/);
    expect(r.errors.join("\n")).toMatch(/"ls-test-s" không được nằm trong vòng thi/);
    // vòng không ghi kind = exam
    const noKind = round(ids, { id: "round-y", kind: undefined, lessonId: undefined });
    expect(validateBank(qs, [noKind], { lessons: [LESSON] }).errors.join("\n")).toMatch(
      /không được nằm trong vòng thi/
    );
  });

  it("answerEn không thuộc từ của bài ⇒ lỗi", () => {
    const q = lsWord({ answerEn: "bike", speechTextEn: "bike", hintAsset: "/illustrations/bike.svg", hintAlt: "A bike" });
    const r = validateBank([q], [], { lessons: [LESSON] });
    expect(r.errors.join("\n")).toMatch(/answerEn "bike" không có trong từ của bài "lesson-01"/);
  });

  it("hintAsset/hintAlt không khớp tranh của từ trong bài ⇒ lỗi", () => {
    const q = lsWord({ hintAsset: "/illustrations/cat.svg" });
    expect(validateBank([q], [], { lessons: [LESSON] }).errors.join("\n")).toMatch(
      /hintAsset\/hintAlt phải khớp tranh/
    );
    const q2 = lsWord({ hintAlt: "A red box" });
    expect(validateBank([q2], [], { lessons: [LESSON] }).errors.join("\n")).toMatch(
      /hintAsset\/hintAlt phải khớp tranh/
    );
  });

  it("vòng lesson thiếu dạng bắt buộc vẫn báo như trước (listen-spell không thay dạng bắt buộc)", () => {
    const { qs } = bankWithListenSpell();
    // Đổi mọi câu unscramble thành listen-spell ⇒ vòng thiếu "unscramble".
    const replaced = qs.map((q, i) =>
      q.kind === "unscramble" ? lsWord({ id: `ls-rep-${i}` }) : q
    );
    const r = validateBank(replaced, [round(replaced.map((q) => q.id))], { lessons: [LESSON] });
    expect(r.ok).toBe(false);
    expect(r.errors.join("\n")).toMatch(/thiếu dạng "unscramble"/);
  });

  it("dữ liệu thật vẫn hợp lệ", () => {
    const res = validateBank(data.ALL_QUESTIONS, [...data.ROUNDS, ...data.LESSON_ROUNDS], {
      lessons: data.LESSONS,
      assetExists: (a) => existsSync(join(process.cwd(), "public", a)),
    });
    expect(res.errors).toEqual([]);
    expect(res.ok).toBe(true);
  });
});

// ---------- listenSpell.ts ----------

describe("listenSpell.ts: tách viên, chỉ số từ đích, ô chữ", () => {
  it("splitSentence tách viên theo khoảng trắng, dấu câu cuối nằm ngoài viên", () => {
    expect(splitSentence("This is a box.")).toEqual({
      words: ["This", "is", "a", "box"],
      endPunctuation: ".",
    });
    expect(splitSentence("  Is it a bike?  ")).toEqual({
      words: ["Is", "it", "a", "bike"],
      endPunctuation: "?",
    });
    expect(splitSentence("I like it!!")).toEqual({ words: ["I", "like", "it"], endPunctuation: "!!" });
    expect(splitSentence("She's my  sister")).toEqual({
      words: ["She's", "my", "sister"],
      endPunctuation: "",
    });
  });

  it("findTargetIndex: đúng viên, bỏ dấu câu bám, không phân biệt hoa/thường", () => {
    expect(findTargetIndex(["This", "is", "a", "box"], "box")).toBe(3);
    expect(findTargetIndex(["Box", "is", "red"], "box")).toBe(0);
    expect(findTargetIndex(["I", "have", "a", "box,", "too"], "box")).toBe(3);
    expect(findTargetIndex(["a", "boxes"], "box")).toBe(-1);
    expect(findTargetIndex(["a", "box", "and", "a", "box"], "box")).toBe(-1); // mơ hồ
    expect(findTargetIndex([], "box")).toBe(-1);
  });

  it("countWholeWord: theo ranh giới từ", () => {
    expect(countWholeWord("This is a box.", "ox")).toBe(0);
    expect(countWholeWord("This is a box.", "box")).toBe(1);
    expect(countWholeWord("Box, box!", "box")).toBe(2);
    expect(countWholeWord("a yo-yo", "yo")).toBe(0);
    expect(countWholeWord("anything", "")).toBe(0);
  });

  it("buildListenSpellTiles: đủ chữ của từ, id duy nhất, ổn định theo id, khác từ đích", () => {
    for (const answerEn of ["box", "volleyball", "grandmother", "ox", "bike", "aa"]) {
      const q = { id: `ls-u01-${answerEn}`, answerEn };
      const tiles = buildListenSpellTiles(q);
      expect(tiles.map((t) => t.letter).sort()).toEqual(answerEn.split("").sort());
      expect(new Set(tiles.map((t) => t.id)).size).toBe(answerEn.length);
      expect(buildListenSpellTiles({ ...q })).toEqual(tiles);
      // "aa" không thể khác thứ tự chữ; mọi từ khác không được lộ đáp án.
      if (new Set(answerEn).size > 1) expect(tiles.map((t) => t.letter).join("")).not.toBe(answerEn);
    }
  });

  it("buildListenSpellTiles (thuộc tính): thứ tự ban đầu khác từ đích với mọi từ có ≥ 2 chữ khác nhau", () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[a-z]{2,12}$/).filter((w) => new Set(w).size > 1),
        fc.stringMatching(/^[a-z0-9-]{1,12}$/),
        (answerEn, id) => {
          const tiles = buildListenSpellTiles({ answerEn, id });
          const again = buildListenSpellTiles({ answerEn, id });
          return (
            tiles.map((t) => t.letter).join("") !== answerEn &&
            JSON.stringify(tiles) === JSON.stringify(again) &&
            tiles.map((t) => t.letter).sort().join("") === answerEn.split("").sort().join("")
          );
        }
      )
    );
  });

  it("assembleSlots: ô trống và id lạ thành chuỗi rỗng", () => {
    const tiles: LetterTile[] = [
      { id: "t0", letter: "b" },
      { id: "t1", letter: "o" },
      { id: "t2", letter: "x" },
    ];
    expect(assembleSlots(tiles, ["t0", "t1", "t2"])).toBe("box");
    expect(assembleSlots(tiles, ["t0", null, "t2"])).toBe("bx");
    expect(assembleSlots(tiles, ["t0", "zz", "t2"])).toBe("bx");
  });
});

// ---------- scoring (REQ-1) ----------

describe("scoring: listen-spell", () => {
  it("đúng ⇒ 10, sai ⇒ 0", () => {
    const q = lsWord();
    const tiles = buildListenSpellTiles(q);
    const ok = correctSlots(tiles, "box");
    expect(evaluate(q, answerOf(ok))).toEqual({ correct: true, score: CORRECT_SCORE });
    expect(CORRECT_SCORE).toBe(10);
    const wrong = [ok[1], ok[0], ok[2]]; // "obx"
    expect(evaluate(q, answerOf(wrong))).toEqual({ correct: false, score: 0 });
  });

  it("biến thể nghe-câu chấm theo từ đích như nghe-từ", () => {
    const q = lsSentence();
    const ok = correctSlots(buildListenSpellTiles(q), "box");
    expect(evaluate(q, answerOf(ok)).score).toBe(10);
  });

  it("ô trống ⇒ sai; thiếu/thừa ô ⇒ sai; không có đáp án ⇒ sai", () => {
    const q = lsWord();
    const ok = correctSlots(buildListenSpellTiles(q), "box");
    expect(evaluate(q, answerOf([ok[0], null, ok[2]])).correct).toBe(false);
    expect(evaluate(q, answerOf([null, null, null])).correct).toBe(false);
    expect(evaluate(q, answerOf(ok.slice(0, 2))).correct).toBe(false);
    expect(evaluate(q, answerOf([...ok, ok[0]])).correct).toBe(false);
    expect(evaluate(q, undefined)).toEqual({ correct: false, score: 0 });
    expect(evaluate(q, { kind: "unscramble", order: ok }).correct).toBe(false);
  });

  it.each([
    ["volleyball", "l"],
    ["grandmother", "r"],
  ])("hai ô cùng chữ đổi chỗ vẫn đúng (%s, chữ %s)", (answerEn, letter) => {
    const q = lsWord({ id: `ls-test-${answerEn}`, answerEn, speechTextEn: answerEn });
    const tiles = buildListenSpellTiles(q);
    const ok = correctSlots(tiles, answerEn);
    const pos = answerEn
      .split("")
      .map((c, i) => (c === letter ? i : -1))
      .filter((i) => i >= 0);
    expect(pos.length).toBeGreaterThanOrEqual(2);
    const swapped = [...ok];
    [swapped[pos[0]], swapped[pos[1]]] = [swapped[pos[1]], swapped[pos[0]]];
    expect(swapped).not.toEqual(ok);
    expect(evaluate(q, answerOf(swapped))).toEqual({ correct: true, score: 10 });
  });

  it("so khớp không phân biệt hoa/thường", () => {
    // Phòng hờ dữ liệu có chữ hoa: lõi chấm theo chữ thường.
    const q = lsWord({ answerEn: "Box", speechTextEn: "Box" });
    const ok = correctSlots(buildListenSpellTiles(q), "Box");
    expect(evaluate(q, answerOf(ok)).correct).toBe(true);
  });

  it("thuộc tính: mọi hoán vị ô ghép ra đúng chuỗi từ đích đều đúng, còn lại sai", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("box", "volleyball", "grandmother", "bike", "kitten"),
        fc.integer({ min: 0, max: 1000 }),
        (answerEn, seed) => {
          const q = lsWord({ id: `ls-p-${seed}`, answerEn, speechTextEn: answerEn });
          const tiles = buildListenSpellTiles(q);
          // Hoán vị ngẫu nhiên các ô theo seed.
          const ids = tiles.map((t) => t.id);
          for (let i = ids.length - 1; i > 0; i--) {
            const j = (seed * (i + 7)) % (i + 1);
            [ids[i], ids[j]] = [ids[j], ids[i]];
          }
          const expected = assembleSlots(tiles, ids) === answerEn;
          return evaluate(q, answerOf(ids)).correct === expected;
        }
      )
    );
  });
});

// ---------- engine (REQ-1, REQ-2) ----------

describe("engine: listen-spell", () => {
  const q = lsWord();
  const other = lsSentence();
  const tiles = buildListenSpellTiles(q);
  const ok = correctSlots(tiles, "box");
  const wrong = answerOf([ok[0], null, ok[2]]);
  const start = () =>
    createAttempt({ id: "att-t", mode: "quick", questionIds: [q.id, other.id], nowMs: 0 });
  const submit = (answer: Answer) =>
    ({ type: "SUBMIT_ANSWER", questionId: q.id, answer, question: q }) as const;

  it("sai lần 1 ⇒ vào retryIds, chưa chấm; làm lại đúng ⇒ 10 điểm", () => {
    let a = engineReducer(start(), submit(wrong));
    expect(a.retryIds).toEqual([q.id]);
    expect(a.evaluationsById[q.id]).toBeUndefined();
    expect(a.currentIndex).toBe(0);
    a = engineReducer(a, submit(answerOf(ok)));
    expect(a.evaluationsById[q.id]).toEqual({ correct: true, score: 10 });
  });

  it("sai lần 2 ⇒ chấm sai (0 điểm), khóa câu, chuyển được sang câu sau", () => {
    let a = engineReducer(start(), submit(wrong));
    a = engineReducer(a, submit(wrong));
    expect(a.evaluationsById[q.id]).toEqual({ correct: false, score: 0 });
    // chỉ một lần làm lại: nộp tiếp không đổi kết quả
    const locked = engineReducer(a, submit(answerOf(ok)));
    expect(locked.evaluationsById[q.id]).toEqual({ correct: false, score: 0 });
    a = engineReducer(a, { type: "NEXT" });
    expect(a.currentIndex).toBe(1);
    expect(a.questionIds[a.currentIndex]).toBe(other.id);
  });

  it("USE_AUDIO_FALLBACK thêm id vào audioFallbackIds (một lần) và chấm vẫn đúng 10", () => {
    let a = engineReducer(start(), { type: "USE_AUDIO_FALLBACK", questionId: q.id });
    a = engineReducer(a, { type: "USE_AUDIO_FALLBACK", questionId: q.id });
    expect(a.audioFallbackIds).toEqual([q.id]);
    a = engineReducer(a, submit(answerOf(ok)));
    expect(a.evaluationsById[q.id]).toEqual({ correct: true, score: 10 });
  });
});

// ---------- session (REQ-8, C-6) ----------

describe("session: đề thi thử và luyện nhanh theo bài", () => {
  beforeEach(() => {
    vi.mocked(data.getRound).mockClear();
    vi.mocked(data.getQuestionsByLesson).mockClear();
    vi.mocked(data.getQuestionsForRound).mockClear();
  });

  it("examPool loại câu listen-spell (kể cả lessonId lesson-01), giữ câu thường", () => {
    const choice = make("g-choice", "choice", "lesson-01");
    const pool = examPool([lsWord(), lsSentence(), choice]);
    expect(pool.map((x) => x.id)).toEqual(["g-choice"]);
  });

  it("examPool trên dữ liệu thật không có câu listen-spell", () => {
    expect(examPool().some((x) => x.kind === "listen-spell")).toBe(false);
  });

  it("resolvePlayParam('quick-lesson-01') có câu listen-spell giả, không có sentence-builder (C-6)", () => {
    const sb: SentenceBuilderQuestion = {
      id: "sb-fake",
      topic: "lessons",
      kind: "sentence-builder",
      difficulty: 1,
      lessonId: LESSON_ID,
      promptEn: "Put the words in order.",
      explanationEn: "This is a box.",
      words: ["This", "is", "a", "box"],
      endPunctuation: ".",
    };
    const fake: Question[] = [
      make("g-f1", "choice", LESSON_ID),
      lsWord({ id: "ls-fake-w" }),
      sb,
      lsSentence({ id: "ls-fake-s" }),
      make("g-f2", "unscramble", LESSON_ID),
    ];
    vi.mocked(data.getQuestionsByLesson).mockImplementation((id: string) =>
      id === LESSON_ID ? fake : []
    );
    try {
      const r = resolvePlayParam("quick-lesson-01");
      expect(r).not.toBeNull();
      expect(r!.mode).toBe("quick");
      expect(vi.mocked(data.getQuestionsByLesson)).toHaveBeenCalledWith(LESSON_ID);
      expect(r!.questionIds).toContain("ls-fake-w");
      expect(r!.questionIds).toContain("ls-fake-s");
      expect(r!.questionIds).not.toContain("sb-fake");
      expect(r!.questionIds).toHaveLength(4);
    } finally {
      vi.mocked(data.getQuestionsByLesson).mockReset();
      vi.mocked(data.getQuestionsByLesson).mockImplementation(
        (id: string) => data.ALL_QUESTIONS.filter((x) => x.lessonId === id)
      );
    }
  });
});
