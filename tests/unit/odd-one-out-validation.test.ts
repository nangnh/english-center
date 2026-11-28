import { describe, it, expect } from "vitest";
import type { OddOneOutQuestion, Question } from "@/types";
import { validateBank, validateQuestion } from "@/lib/validation";

function odd(over: Partial<OddOneOutQuestion> = {}): OddOneOutQuestion {
  return {
    id: "odd-1",
    topic: "animals",
    kind: "odd-one-out",
    difficulty: 1,
    promptEn: "Find the odd one.",
    explanationEn: "Red is a color.",
    questionEn: "Which one is different?",
    options: [
      { id: "a", textEn: "cat", group: "animals" },
      { id: "b", textEn: "dog", group: "animals" },
      { id: "c", textEn: "red", group: "colors" },
    ],
    correctOptionId: "c",
    ...over,
  };
}
const text = (q: Question) => validateQuestion(q).join("\n");

describe("validation: odd-one-out", () => {
  it("câu hợp lệ thì không lỗi", () => {
    expect(validateQuestion(odd())).toEqual([]);
  });

  it("0 đáp án đúng (correctOptionId không có trong options)", () => {
    expect(text(odd({ correctOptionId: "zzz" }))).toMatch(/đúng 1 đáp án đúng \(hiện 0\)/);
  });

  it("nhiều hơn 1 đáp án đúng (id option trùng với correctOptionId)", () => {
    const q = odd({
      options: [
        { id: "c", textEn: "cat", group: "animals" },
        { id: "c", textEn: "red", group: "colors" },
        { id: "b", textEn: "dog", group: "animals" },
      ],
    });
    const t = text(q);
    expect(t).toMatch(/đúng 1 đáp án đúng \(hiện 2\)/);
    expect(t).toMatch(/trùng option id "c"/);
  });

  it("nhiễu thuộc hai nhóm khác nhau", () => {
    const q = odd({
      options: [
        { id: "a", textEn: "cat", group: "animals" },
        { id: "b", textEn: "blue", group: "colors" },
        { id: "c", textEn: "apple", group: "food" },
      ],
    });
    expect(text(q)).toMatch(/nhiễu không cùng một nhóm/);
  });

  it("nhiễu cùng nhóm với đáp án thì có thể có 2 đáp án đúng", () => {
    const q = odd({
      options: [
        { id: "a", textEn: "cat", group: "animals" },
        { id: "b", textEn: "dog", group: "animals" },
        { id: "c", textEn: "pig", group: "animals" },
      ],
    });
    expect(text(q)).toMatch(/cùng nhóm với đáp án/);
  });

  it("ít hơn 3 lựa chọn, trùng từ, thiếu group/questionEn", () => {
    expect(text(odd({ options: odd().options.slice(0, 2) }))).toMatch(/ít nhất 3 lựa chọn/);
    const dup = odd({
      options: [
        { id: "a", textEn: "cat", group: "animals" },
        { id: "b", textEn: "Cat", group: "animals" },
        { id: "c", textEn: "red", group: "colors" },
      ],
    });
    expect(text(dup)).toMatch(/trùng từ/);
    const noGroup = odd({
      options: [
        { id: "a", textEn: "cat", group: "" },
        { id: "b", textEn: "dog", group: "animals" },
        { id: "c", textEn: "red", group: "colors" },
      ],
    });
    expect(text(noGroup)).toMatch(/thiếu group/);
    expect(text(odd({ questionEn: "" }))).toMatch(/thiếu questionEn/);
  });
});

describe("validateBank: allowedWords cho odd-one-out", () => {
  const allowed = new Set(["cat", "dog", "red"]);

  it("tất cả từ nằm trong allowedWords thì không lỗi", () => {
    expect(validateBank([odd()], [], { allowedWords: allowed }).errors).toEqual([]);
  });

  it("từ ngoài allowedWords bị báo, kể cả từ nhiễu; so khớp không phân biệt hoa thường/khoảng trắng", () => {
    const q = odd({
      options: [
        { id: "a", textEn: " Cat ", group: "animals" },
        { id: "b", textEn: "wolf", group: "animals" },
        { id: "c", textEn: "red", group: "colors" },
      ],
    });
    const r = validateBank([q], [], { allowedWords: allowed });
    expect(r.ok).toBe(false);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/từ "wolf" không có trong bài hoặc chủ đề cũ/);
  });

  it("không truyền allowedWords thì bỏ qua kiểm tra này", () => {
    const q = odd({
      options: [
        { id: "a", textEn: "wolf", group: "animals" },
        { id: "b", textEn: "fox", group: "animals" },
        { id: "c", textEn: "red", group: "colors" },
      ],
    });
    expect(validateBank([q], []).errors).toEqual([]);
  });

  it("allowedWords chỉ áp dụng cho odd-one-out, không ảnh hưởng dạng khác", () => {
    const choice: Question = {
      id: "c1",
      topic: "animals",
      kind: "choice",
      difficulty: 1,
      promptEn: "Look.",
      explanationEn: "ok",
      questionEn: "What is this?",
      options: [
        { id: "a", textEn: "wolf" },
        { id: "b", textEn: "fox" },
      ],
      correctOptionId: "a",
    };
    expect(validateBank([choice], [], { allowedWords: allowed }).errors).toEqual([]);
  });
});

describe("odd-one-out: hình cho lựa chọn (CT-11)", () => {
  it("asset không có alt thì lỗi", () => {
    const q = odd({
      options: [
        { id: "a", textEn: "cat", group: "animals", asset: "/illustrations/cat.svg" },
        { id: "b", textEn: "dog", group: "animals" },
        { id: "c", textEn: "red", group: "colors" },
      ],
    });
    expect(text(q)).toMatch(/asset thì phải có alt/);
  });

  it("alt tiếng Việt thì lỗi", () => {
    const q = odd({
      options: [
        { id: "a", textEn: "cat", group: "animals", asset: "/illustrations/cat.svg", alt: "con mèo" },
        { id: "b", textEn: "dog", group: "animals" },
        { id: "c", textEn: "red", group: "colors" },
      ],
    });
    expect(text(q)).toMatch(/alt phải là tiếng Anh/);
  });

  it("asset không tồn tại bị validateBank báo", () => {
    const q = odd({
      options: [
        { id: "a", textEn: "cat", group: "animals", asset: "/illustrations/nope.svg", alt: "A cat." },
        { id: "b", textEn: "dog", group: "animals" },
        { id: "c", textEn: "red", group: "colors" },
      ],
    });
    const r = validateBank([q], [], { assetExists: () => false });
    expect(r.errors.join("\n")).toMatch(/asset không tồn tại/);
  });
});
