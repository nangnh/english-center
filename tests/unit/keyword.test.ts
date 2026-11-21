import { describe, it, expect } from "vitest";
import { cardListenText, isEnglishOnly, replayText } from "@/lib/keyword";
import type { Question } from "@/types";

const base = { topic: "animals", difficulty: 1, promptVi: "x", explanationVi: "x" } as const;

describe("isEnglishOnly", () => {
  it("nhận ra chữ Việt có dấu", () => {
    expect(isEnglishOnly('Which picture shows "cat"?')).toBe(true);
    expect(isEnglishOnly('Choose the word for "con mèo".')).toBe(false);
  });
});

describe("cardListenText", () => {
  it("đọc đề tranh thuần tiếng Anh", () => {
    const q = {
      ...base,
      id: "p1",
      kind: "picture-choice",
      questionEn: 'Which picture shows "cat"?',
      options: [],
      correctOptionId: "o1",
    } as Question;
    expect(cardListenText(q)).toBe('Which picture shows "cat"?');
  });

  it("không đọc đề lẫn tiếng Việt", () => {
    const q = {
      ...base,
      id: "c1",
      kind: "choice",
      questionEn: 'Choose the word for "con mèo".',
      options: [],
      correctOptionId: "o1",
    } as Question;
    expect(cardListenText(q)).toBeNull();
  });

  it("câu điền có tranh: nghe được câu hỏi, không đọc đáp án", () => {
    const q = {
      ...base,
      id: "f9",
      kind: "fill",
      questionEn: "What is this?",
      acceptedAnswers: ["cat"],
      promptImage: { asset: "/illustrations/cat.svg", alt: "Con mèo" },
    } as Question;
    expect(cardListenText(q)).toBe("What is this?");
  });

  it("không có nút nghe cho câu nghe (tránh lộ đáp án) và câu điền", () => {
    const listening = {
      ...base,
      id: "l1",
      kind: "listening-choice",
      speechTextEn: "cat",
      options: [],
      correctOptionId: "o1",
      readingFallback: { promptVi: "x", questionEn: "cat" },
    } as Question;
    const fill = { ...base, id: "f1", kind: "fill", questionEn: "x", acceptedAnswers: ["cat"] } as Question;
    expect(cardListenText(listening)).toBeNull();
    expect(cardListenText(fill)).toBeNull();
  });
});

describe("replayText (sau khi nộp)", () => {
  it("đọc từ đích của câu nghe, điền và ghép chữ", () => {
    expect(
      replayText({
        ...base,
        id: "l1",
        kind: "listening-choice",
        speechTextEn: "dog",
        options: [],
        correctOptionId: "o1",
        readingFallback: { promptVi: "x", questionEn: "dog" },
      } as Question)
    ).toBe("dog");
    expect(
      replayText({ ...base, id: "f1", kind: "fill", questionEn: "x", acceptedAnswers: ["apple"] } as Question)
    ).toBe("apple");
    expect(
      replayText({ ...base, id: "u1", kind: "unscramble", answerEn: "pen" } as Question)
    ).toBe("pen");
  });

  it("không đọc câu nối cặp", () => {
    expect(
      replayText({ ...base, id: "m1", kind: "matching", pairs: [] } as Question)
    ).toBeNull();
  });
});
