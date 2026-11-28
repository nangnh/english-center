import { describe, it, expect } from "vitest";
import type { Lesson, Question, QuestionKind, Round } from "@/types";
import { QUESTION_KINDS } from "@/types";
import { validateBank } from "@/lib/validation";

const KINDS: QuestionKind[] = [...QUESTION_KINDS];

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
        promptImage: { asset: "/illustrations/cat.svg", alt: "A cat" },
      };
    case "picture-choice":
      return {
        ...base,
        kind,
        questionEn: "Find the cat.",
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
    case "odd-one-out":
      return {
        ...base,
        kind,
        questionEn: "Which one is different?",
        options: [
          { id: "a", textEn: "cat", group: "animals" },
          { id: "b", textEn: "dog", group: "animals" },
          { id: "c", textEn: "red", group: "colors" },
        ],
        correctOptionId: "c",
      };
  }
  throw new Error("kind lạ");
}

const LESSON: Lesson = {
  id: "lesson-1",
  unit: 1,
  titleEn: "Unit 1",
  phonics: "c",
  words: [{ en: "cat", asset: "/illustrations/cat.svg", alt: "A cat" }],
};

/** 20 câu đủ dạng; `inLesson` câu đầu thuộc bài, phần còn lại không có lessonId. */
function bank(inLesson: number): { qs: Question[]; ids: string[] } {
  const qs: Question[] = [];
  for (let i = 0; i < 20; i++)
    qs.push(make(`g-${i}`, KINDS[i % KINDS.length], i < inLesson ? "lesson-1" : undefined));
  return { qs, ids: qs.map((q) => q.id) };
}

function lessonRound(ids: string[], over: Partial<Round> = {}): Round {
  return {
    id: "lr-1",
    titleVi: "Bài 1",
    kind: "lesson",
    lessonId: "lesson-1",
    questionIds: ids,
    stageSize: 5,
    durationSeconds: 1800,
    passScore: 150,
    ...over,
  };
}

describe("validateBank: bài học và vòng bài", () => {
  it("dữ liệu mẫu hợp lệ thì không có lỗi", () => {
    const { qs, ids } = bank(20);
    const r = validateBank(qs, [lessonRound(ids)], {
      lessons: [LESSON],
      assetExists: () => true,
    });
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it("lessonShare: đúng ngưỡng 70% (14/20) thì qua, 13/20 thì lỗi", () => {
    const ok = bank(14);
    expect(validateBank(ok.qs, [lessonRound(ok.ids)], { lessons: [LESSON] }).errors).toEqual([]);
    const bad = bank(13);
    const r = validateBank(bad.qs, [lessonRound(bad.ids)], { lessons: [LESSON] });
    expect(r.ok).toBe(false);
    expect(r.errors.join("\n")).toMatch(/13\/20 câu thuộc bài, cần ít nhất 14/);
  });

  it("lessonShare tùy chỉnh được áp dụng", () => {
    const b = bank(10);
    expect(validateBank(b.qs, [lessonRound(b.ids)], { lessons: [LESSON], lessonShare: 0.5 }).ok).toBe(true);
    expect(validateBank(b.qs, [lessonRound(b.ids)], { lessons: [LESSON], lessonShare: 0.6 }).ok).toBe(false);
  });

  it("vòng bài thiếu lessonId hoặc lessonId không tồn tại", () => {
    const { qs, ids } = bank(20);
    const noId = validateBank(qs, [lessonRound(ids, { lessonId: undefined })], { lessons: [LESSON] });
    expect(noId.errors.join("\n")).toMatch(/thiếu lessonId/);
    const ghost = validateBank(qs, [lessonRound(ids, { lessonId: "nope" })], { lessons: [LESSON] });
    expect(ghost.errors.join("\n")).toMatch(/lessonId "nope" không tồn tại/);
  });

  it("vòng thi (exam) không được có lessonId", () => {
    const { qs, ids } = bank(20);
    const r = validateBank(qs, [lessonRound(ids, { kind: "exam" })], { lessons: [LESSON] });
    expect(r.errors.join("\n")).toMatch(/vòng thi không được có lessonId/);
  });

  it("kind của vòng sai giá trị", () => {
    const { qs, ids } = bank(20);
    const r = validateBank(qs, [lessonRound(ids, { kind: "x" as never })], { lessons: [LESSON] });
    expect(r.errors.join("\n")).toMatch(/kind phải là/);
  });

  it("vòng bài vẫn phải đủ 20 câu, không lặp, đủ 7 dạng", () => {
    const { qs, ids } = bank(20);
    const short = validateBank(qs, [lessonRound(ids.slice(0, 19))], { lessons: [LESSON] });
    expect(short.errors.join("\n")).toMatch(/đúng 20 câu/);
    const dup = validateBank(qs, [lessonRound([...ids.slice(0, 19), ids[0]])], { lessons: [LESSON] });
    expect(dup.errors.join("\n")).toMatch(/lặp câu/);
    const noSpell = qs.map((q) => (q.kind === "spell-fill" ? make(q.id, "choice", "lesson-1") : q));
    const missing = validateBank(noSpell, [lessonRound(ids)], { lessons: [LESSON] });
    expect(missing.errors.join("\n")).toMatch(/thiếu dạng "spell-fill"/);
  });

  it("câu có lessonId không tồn tại trong lessons", () => {
    const { qs, ids } = bank(20);
    qs[0] = make("g-0", "choice", "ghost");
    const r = validateBank(qs, [lessonRound(ids)], { lessons: [LESSON] });
    expect(r.errors.join("\n")).toMatch(/Câu "g-0": lessonId "ghost" không tồn tại/);
  });

  it("bài: trùng id/unit, thiếu từ, thiếu alt", () => {
    const { qs, ids } = bank(20);
    const bad: Lesson[] = [
      LESSON,
      { ...LESSON },
      { id: "lesson-2", unit: 2, titleEn: "U2", phonics: "d", words: [] },
      {
        id: "lesson-3",
        unit: 3,
        titleEn: "U3",
        phonics: "e",
        words: [{ en: "egg", asset: "/illustrations/egg.svg", alt: "" }],
      },
    ];
    const r = validateBank(qs, [lessonRound(ids)], { lessons: bad });
    const text = r.errors.join("\n");
    expect(text).toMatch(/trùng id/);
    expect(text).toMatch(/trùng unit 1/);
    expect(text).toMatch(/chưa có từ/);
    expect(text).toMatch(/từ "egg" thiếu alt/);
  });

  it("assetExists: báo asset thiếu của bài và của câu hỏi; không báo khi tồn tại", () => {
    const { qs, ids } = bank(20);
    const missing = new Set(["/illustrations/cat.svg"]);
    const r = validateBank(qs, [lessonRound(ids)], {
      lessons: [LESSON],
      assetExists: (a) => !missing.has(a),
    });
    const text = r.errors.join("\n");
    expect(text).toMatch(/Bài "lesson-1": asset không tồn tại "\/illustrations\/cat.svg"/);
    expect(text).toMatch(/Câu "g-0": asset không tồn tại/); // choice promptImage
    const ok = validateBank(qs, [lessonRound(ids)], { lessons: [LESSON], assetExists: () => true });
    expect(ok.errors).toEqual([]);
  });

  it("không đưa assetExists/lessons thì không kiểm các phần đó", () => {
    const { qs, ids } = bank(20);
    qs[0] = make("g-0", "choice", "ghost");
    const r = validateBank(qs, [lessonRound(ids, { lessonId: "ghost" })]);
    expect(r.errors.join("\n")).not.toMatch(/không tồn tại/);
  });

  it("trùng ID câu hỏi bị báo", () => {
    const { qs, ids } = bank(20);
    const r = validateBank([...qs, qs[0]], [lessonRound(ids)], { lessons: [LESSON] });
    expect(r.errors.join("\n")).toMatch(/Trùng ID câu hỏi "g-0"/);
  });

  it("hỗ trợ câu English-first: không cần promptVi, nhưng thiếu cả Vi lẫn En thì lỗi", () => {
    const q = make("g-0", "choice", "lesson-1");
    expect(validateBank([q], []).errors).toEqual([]);
    const bad = { ...q, promptEn: undefined } as Question;
    expect(validateBank([bad], []).errors.join("\n")).toMatch(/thiếu promptVi hoặc promptEn/);
    const bad2 = { ...q, explanationEn: undefined } as Question;
    expect(validateBank([bad2], []).errors.join("\n")).toMatch(/thiếu explanationVi hoặc explanationEn/);
  });

  it("nối cặp bằng hình thiếu rightAlt bị báo", () => {
    const q = make("m", "matching");
    if (q.kind !== "matching") throw new Error();
    q.pairs[0] = { id: "p1", leftEn: "cat", rightAsset: "/illustrations/cat.svg" };
    expect(validateBank([q], []).errors.join("\n")).toMatch(/thiếu rightAlt/);
  });
});
