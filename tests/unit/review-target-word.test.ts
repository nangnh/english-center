// T-7 (REQ-2, REQ-9): từ đích của câu trong sổ ôn tập và danh sách từ yếu.
// Dùng dữ liệu thật (ALL_QUESTIONS, LESSONS), không mock nội dung.
import { describe, it, expect } from "vitest";
import { ALL_QUESTIONS, LESSONS, getQuestion } from "@/data";
import type { MatchingQuestion, Question } from "@/types";
import type { ReviewEntry } from "@/types/review";
import { targetOf, targetsOf } from "@/lib/review/targetWord";
import { weakWords } from "@/lib/review/weakWords";

function q(id: string): Question {
  const found = getQuestion(id);
  if (!found) throw new Error(`thiếu câu ${id} trong dữ liệu`);
  return found;
}

function entry(wrongCount: number, extra: Partial<ReviewEntry> = {}): ReviewEntry {
  return {
    wrongCount,
    firstWrongAtMs: 1,
    lastWrongAtMs: 2,
    lastWrongDay: "2026-12-05",
    correctDays: [],
    ...extra,
  };
}

// Chữ cái Latinh không dấu, chữ số, khoảng trắng và dấu câu đơn giản.
const ENGLISH_ONLY = /^[A-Za-z0-9 .,?!'’-]+$/;
// Mọi chữ Latinh có dấu (gồm chữ tiếng Việt: ă â đ ê ô ơ ư và các dấu thanh).
const VIETNAMESE = /[À-ỹđĐ]/;

describe("targetsOf: duyệt toàn bộ ALL_QUESTIONS", () => {
  it("có đúng 654 câu (253 cũ + 392 bài học + 9 odd-one-out)", () => {
    expect(ALL_QUESTIONS.length).toBe(654);
  });

  it("mọi câu có ít nhất một đích không rỗng, chỉ chữ tiếng Anh, không chữ tiếng Việt", () => {
    const bad: string[] = [];
    for (const question of ALL_QUESTIONS) {
      const targets = targetsOf(question, LESSONS);
      if (targets.length === 0) {
        bad.push(`${question.id}: không có đích`);
        continue;
      }
      for (const t of targets) {
        if (t.text.trim() === "") bad.push(`${question.id}: rỗng`);
        else if (VIETNAMESE.test(t.text)) bad.push(`${question.id}: tiếng Việt "${t.text}"`);
        else if (!ENGLISH_ONLY.test(t.text)) bad.push(`${question.id}: ký tự lạ "${t.text}"`);
      }
      const single = targetOf(question, LESSONS);
      if (!single || single.text.trim() === "") bad.push(`${question.id}: targetOf rỗng`);
    }
    expect(bad).toEqual([]);
  });

  // Gạch nối trong từ được phép (vd "yo-yos" của g-171).
  it("đích loại word (trừ matching) là một từ chữ thường, không tiền tố tên file", () => {
    const bad: string[] = [];
    for (const question of ALL_QUESTIONS) {
      if (question.kind === "matching" || question.kind === "sentence-builder") continue;
      const t = targetOf(question, LESSONS);
      if (!t) continue; // đã kiểm ở test trên
      if (t.type === "word" && !/^[a-z]+(?:[ -][a-z]+)*$/.test(t.text)) {
        bad.push(`${question.id}: "${t.text}"`);
      }
      if (/colou?r-/.test(t.text)) bad.push(`${question.id}: tiền tố "${t.text}"`);
    }
    expect(bad).toEqual([]);
  });

  it("chỉ câu sentence-builder ra loại sentence; câu sentence-builder đều ra sentence", () => {
    for (const question of ALL_QUESTIONS) {
      const t = targetOf(question, LESSONS);
      if (question.kind === "sentence-builder") expect(t?.type, question.id).toBe("sentence");
      else expect(t?.type, question.id).not.toBe("sentence");
    }
  });
});

describe("targetOf: mẫu bắt buộc từ dữ liệu thật", () => {
  it.each([
    ["l-013", "cat", "word"], // listening-choice: speechTextEn, không phải "con mèo"
    ["g-005", "pasta", "word"], // picture-choice g-: khớp asset trong lessons
    ["f-007", "cat", "word"], // fill: acceptedAnswers[0]
    ["c-188", "A", "letter"], // choice chữ cái
    ["sb-u1-01", "I like pizza.", "sentence"], // sentence-builder: cả câu
    ["g-036", "kitten", "word"], // picture-choice không theo mẫu "Find the X."
  ] as const)("%s → %s (%s)", (id, text, type) => {
    expect(targetOf(q(id), LESSONS)).toEqual({ text, type });
    expect(targetsOf(q(id), LESSONS)).toEqual([{ text, type }]);
  });

  it("l-013 không lấy phương án đúng tiếng Việt", () => {
    const t = targetOf(q("l-013"), LESSONS);
    expect(t?.text).not.toBe("con mèo");
  });

  it("câu chữ cái khác (f-195, l-202) cũng ra loại letter 'A'", () => {
    for (const id of ["f-195", "l-202"]) {
      expect(targetOf(q(id), LESSONS), id).toEqual({ text: "A", type: "letter" });
    }
  });
});

describe("picture-choice p- màu", () => {
  it("p-132 ra 'green', không phải 'colour-green'", () => {
    const t = targetOf(q("p-132"), LESSONS);
    expect(t).toEqual({ text: "green", type: "word" });
    expect(t?.text).not.toBe("colour-green");
  });

  it.each([
    ["p-132", "green"],
    ["p-133", "yellow"],
    ["p-134", "blue"],
    ["p-135", "red"],
    ["p-136", "orange"],
    ["p-137", "pink"],
  ])("%s → %s", (id, word) => {
    expect(targetOf(q(id), LESSONS)).toEqual({ text: word, type: "word" });
  });

  it("mọi câu p- ra đúng từ trong ngoặc kép của questionEn", () => {
    const pQuestions = ALL_QUESTIONS.filter(
      (x) => x.kind === "picture-choice" && x.id.startsWith("p-"),
    );
    expect(pQuestions.length).toBeGreaterThan(0);
    for (const question of pQuestions) {
      const quoted = /"([^"]+)"/.exec((question as { questionEn?: string }).questionEn ?? "")?.[1];
      expect(quoted, question.id).toBeTruthy();
      expect(targetOf(question, LESSONS)?.text, question.id).toBe(quoted);
    }
  });
});

describe("matching theo focusPairIds", () => {
  const m025 = q("m-025") as MatchingQuestion; // cat / dog / bird
  const g008 = q("g-008") as MatchingQuestion; // pasta / popcorn / pizza

  it("dữ liệu mẫu đúng như giả định", () => {
    expect(m025.kind).toBe("matching");
    expect(m025.pairs.map((p) => [p.id, p.leftEn])).toEqual([
      ["pair1", "cat"],
      ["pair2", "dog"],
      ["pair3", "bird"],
    ]);
    expect(g008.kind).toBe("matching");
  });

  it("nối sai đúng 1 cặp → chỉ từ của cặp đó", () => {
    expect(targetsOf(m025, LESSONS, { focusPairIds: ["pair2"] })).toEqual([
      { text: "dog", type: "word" },
    ]);
    expect(targetOf(m025, LESSONS, { focusPairIds: ["pair2"] })).toEqual({
      text: "dog",
      type: "word",
    });
    const g = targetsOf(g008, LESSONS, { focusPairIds: ["pair1"] });
    expect(g).toEqual([{ text: g008.pairs[0].leftEn, type: "word" }]);
    expect(g[0].text).toBe("pasta");
  });

  it("nối sai 2 cặp → 2 từ, targetOf nối bằng ', '", () => {
    const entryFocus = { focusPairIds: ["pair1", "pair3"] };
    expect(targetsOf(m025, LESSONS, entryFocus).map((t) => t.text)).toEqual(["cat", "bird"]);
    expect(targetOf(m025, LESSONS, entryFocus)).toEqual({ text: "cat, bird", type: "word" });
  });

  it("thiếu hoặc không khớp focusPairIds → mọi cặp", () => {
    const all = ["cat", "dog", "bird"];
    expect(targetsOf(m025, LESSONS).map((t) => t.text)).toEqual(all);
    expect(targetsOf(m025, LESSONS, { focusPairIds: [] }).map((t) => t.text)).toEqual(all);
    expect(targetsOf(m025, LESSONS, { focusPairIds: ["pair9"] }).map((t) => t.text)).toEqual(all);
  });

  it("đích matching là leftEn tiếng Anh, không dùng rightVi", () => {
    for (const t of targetsOf(m025, LESSONS)) expect(VIETNAMESE.test(t.text)).toBe(false);
  });
});

describe("weakWords", () => {
  it("gộp 'cat' 2 câu (1 + 2 = 3) xếp trước 'dog' (1), bỏ id lạ", () => {
    // l-013 → cat, f-007 → cat; tìm một câu ra 'dog' trong dữ liệu thật.
    const dogQ = ALL_QUESTIONS.find(
      (x) => x.kind !== "matching" && targetOf(x, LESSONS)?.text === "dog",
    );
    expect(dogQ, "cần một câu có đích 'dog'").toBeDefined();
    const entries: Record<string, ReviewEntry> = {
      "l-013": entry(1),
      "f-007": entry(2),
      [dogQ!.id]: entry(1),
      "zz-khong-ton-tai": entry(50),
    };
    const result = weakWords(entries, getQuestion, LESSONS);
    expect(result.map((w) => w.text)).toEqual(["cat", "dog"]);
    expect(result[0]).toEqual({
      text: "cat",
      type: "word",
      wrongCount: 3,
      questionCount: 2,
      questionIds: ["f-007", "l-013"],
    });
    expect(result[1]).toMatchObject({ text: "dog", wrongCount: 1, questionCount: 1 });
    expect(result.flatMap((w) => w.questionIds)).not.toContain("zz-khong-ton-tai");
  });

  it("matching chỉ tính từ của cặp nối sai", () => {
    const result = weakWords(
      { "m-025": entry(2, { focusPairIds: ["pair3"] }) },
      getQuestion,
      LESSONS,
    );
    expect(result).toEqual([
      { text: "bird", type: "word", wrongCount: 2, questionCount: 1, questionIds: ["m-025"] },
    ]);
  });

  it("matching cộng vào cùng nhóm từ với câu khác", () => {
    const result = weakWords(
      { "m-025": entry(4, { focusPairIds: ["pair1"] }), "l-013": entry(1) },
      getQuestion,
      LESSONS,
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ text: "cat", wrongCount: 5, questionCount: 2 });
  });

  it("hòa số lần sai thì sắp theo chữ cái; sổ rỗng ra mảng rỗng", () => {
    const result = weakWords(
      { "l-013": entry(2), "sb-u1-01": entry(2), "c-188": entry(2) },
      getQuestion,
      LESSONS,
    );
    expect(result.map((w) => w.text)).toEqual(["A", "cat", "I like pizza."]);
    expect(result.map((w) => w.type)).toEqual(["letter", "word", "sentence"]);
    expect(weakWords({}, getQuestion, LESSONS)).toEqual([]);
  });
});
