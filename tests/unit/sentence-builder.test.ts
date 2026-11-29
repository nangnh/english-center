import { describe, it, expect } from "vitest";
import type { Question, Round, SentenceBuilderQuestion } from "@/types";
import { ALL_QUESTION_KINDS, QUESTION_KINDS } from "@/types";
import {
  assembleSentence,
  buildWordCards,
  isSentenceCorrect,
  sentenceText,
} from "@/lib/sentence";
import { CORRECT_SCORE, evaluate } from "@/lib/scoring";
import { autoSpeakText, cardListenText, replayText } from "@/lib/keyword";
import { validateBank, validateQuestion } from "@/lib/validation";
import { extractQuestionTexts } from "../../scripts/audio/extract";

// Fixture nội tuyến (src/data chưa có câu sentence-builder).
function sb(over: Partial<SentenceBuilderQuestion> = {}): SentenceBuilderQuestion {
  return {
    id: "sb-test-1",
    topic: "lessons",
    kind: "sentence-builder",
    difficulty: 1,
    lessonId: "lesson-1",
    promptEn: "Put the words in order.",
    explanationEn: "I like cats.",
    words: ["I", "like", "cats"],
    endPunctuation: ".",
    ...over,
  };
}

// Câu có từ lặp ("a" hai lần).
const repeated = sb({
  id: "sb-test-repeat",
  words: ["I", "see", "a", "cat", "and", "a", "dog"],
  explanationEn: "I see a cat and a dog.",
});

/** Thứ tự id thẻ ghép đúng câu: thẻ w{i} mang q.words[i]. */
const correctOrder = (q: SentenceBuilderQuestion) => q.words.map((_, i) => `w${i}`);
const text = (q: Question) => validateQuestion(q).join("\n");

describe("sentence.ts: buildWordCards", () => {
  it("ổn định theo id câu qua nhiều lần gọi", () => {
    const q = sb();
    const a = buildWordCards(q);
    const b = buildWordCards(q);
    const c = buildWordCards({ ...q, words: [...q.words] });
    expect(b).toEqual(a);
    expect(c).toEqual(a);
  });

  it("id thẻ duy nhất kể cả khi từ lặp lại; giữ đủ các từ", () => {
    const cards = buildWordCards(repeated);
    expect(cards).toHaveLength(repeated.words.length);
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
    expect(cards.map((c) => c.text).sort()).toEqual([...repeated.words].sort());
  });

  it("thứ tự hiển thị khác thứ tự đáp án (nhiều id câu, gồm câu 2 từ)", () => {
    const qs: SentenceBuilderQuestion[] = [
      sb(),
      repeated,
      sb({ id: "sb-two", words: ["Hello", "Tom"], endPunctuation: "!" }),
      ...Array.from({ length: 30 }, (_, i) =>
        sb({ id: `sb-gen-${i}`, words: ["What", "is", "your", "name"], endPunctuation: "?" })
      ),
      ...Array.from({ length: 30 }, (_, i) =>
        sb({ id: `sb-pair-${i}`, words: ["Hi", "Mai"] })
      ),
    ];
    for (const q of qs) {
      const shown = buildWordCards(q).map((c) => c.text);
      expect(shown, q.id).not.toEqual(q.words);
    }
  });
});

describe("sentence.ts: assembleSentence và sentenceText", () => {
  it("ghép từ theo thứ tự id đã chọn, bỏ id không tồn tại", () => {
    const cards = buildWordCards(sb());
    expect(assembleSentence(cards, ["w2", "w0", "w1"])).toEqual(["cats", "I", "like"]);
    expect(assembleSentence(cards, ["w0", "zz", "w1"])).toEqual(["I", "like"]);
    expect(assembleSentence(cards, [])).toEqual([]);
  });

  it("sentenceText = các từ nối dấu cách + dấu câu cuối", () => {
    expect(sentenceText(sb())).toBe("I like cats.");
    expect(sentenceText(sb({ words: ["What", "is", "it"], endPunctuation: "?" }))).toBe(
      "What is it?"
    );
  });
});

describe("sentence.ts: isSentenceCorrect", () => {
  it("đúng khi đủ thẻ, đúng thứ tự", () => {
    expect(isSentenceCorrect(sb(), correctOrder(sb()))).toBe(true);
    expect(isSentenceCorrect(repeated, correctOrder(repeated))).toBe(true);
  });

  it("từ lặp: đổi chỗ hai thẻ cùng chữ vẫn đúng (so theo chữ)", () => {
    // w2 và w5 đều là "a".
    const order = ["w0", "w1", "w5", "w3", "w4", "w2", "w6"];
    expect(isSentenceCorrect(repeated, order)).toBe(true);
  });

  it("sai thứ tự thì sai", () => {
    expect(isSentenceCorrect(sb(), ["w1", "w0", "w2"])).toBe(false);
    expect(isSentenceCorrect(sb(), ["w2", "w1", "w0"])).toBe(false);
  });

  it("thiếu thẻ thì sai", () => {
    expect(isSentenceCorrect(sb(), ["w0", "w1"])).toBe(false);
    expect(isSentenceCorrect(sb(), [])).toBe(false);
  });

  it("id thẻ lặp thì sai", () => {
    expect(isSentenceCorrect(sb(), ["w0", "w0", "w1", "w2"])).toBe(false);
    expect(isSentenceCorrect(sb({ words: ["a", "a"] }), ["w0", "w0"])).toBe(false);
  });

  it("id không tồn tại thì sai", () => {
    expect(isSentenceCorrect(sb(), ["w0", "w1", "zz"])).toBe(false);
  });

  it("phân biệt hoa thường", () => {
    const q = sb();
    const lowerCards = [
      { id: "w0", text: "i" },
      { id: "w1", text: "like" },
      { id: "w2", text: "cats" },
    ];
    expect(isSentenceCorrect(q, ["w0", "w1", "w2"], lowerCards)).toBe(false);
    const upperCards = [
      { id: "w0", text: "I" },
      { id: "w1", text: "Like" },
      { id: "w2", text: "cats" },
    ];
    expect(isSentenceCorrect(q, ["w0", "w1", "w2"], upperCards)).toBe(false);
  });
});

describe("scoring.ts: sentence-builder", () => {
  it("đúng = 10 điểm", () => {
    const r = evaluate(sb(), { kind: "sentence-builder", order: correctOrder(sb()) });
    expect(r).toEqual({ correct: true, score: CORRECT_SCORE });
    expect(r.score).toBe(10);
  });

  it("sai thứ tự = 0 điểm", () => {
    expect(evaluate(sb(), { kind: "sentence-builder", order: ["w1", "w0", "w2"] })).toEqual({
      correct: false,
      score: 0,
    });
  });

  it("chưa xếp đủ thẻ = sai, 0 điểm", () => {
    expect(evaluate(sb(), { kind: "sentence-builder", order: ["w0", "w1"] })).toEqual({
      correct: false,
      score: 0,
    });
    expect(evaluate(sb(), { kind: "sentence-builder", order: [] })).toEqual({
      correct: false,
      score: 0,
    });
  });

  it("không có đáp án hoặc đáp án khác dạng = 0 điểm", () => {
    expect(evaluate(sb(), undefined)).toEqual({ correct: false, score: 0 });
    expect(evaluate(sb(), { kind: "unscramble", order: correctOrder(sb()) })).toEqual({
      correct: false,
      score: 0,
    });
  });
});

describe("keyword.ts: sentence-builder", () => {
  it("không tự phát và không có nút Nghe trước khi nộp", () => {
    expect(autoSpeakText(sb())).toBeNull();
    expect(cardListenText(sb())).toBeNull();
  });

  it("Nghe lại = trọn câu kèm dấu câu cuối", () => {
    expect(replayText(sb())).toBe("I like cats.");
    expect(replayText(sb({ words: ["What", "is", "it"], endPunctuation: "?" }))).toBe(
      "What is it?"
    );
    expect(replayText(repeated)).toBe("I see a cat and a dog.");
  });
});

describe("scripts/audio/extract.ts: sentence-builder", () => {
  it("trích trọn câu (có dấu câu) cho câu sắp xếp từ", () => {
    const q = sb({ explanationEn: "Good job." });
    const texts = extractQuestionTexts([q]);
    expect(texts).toContain("I like cats.");
    expect(texts).toContain(replayText(q));
    expect(texts).toContain("Put the words in order.");
  });
});

describe("validation.ts: sentence-builder", () => {
  it("câu hợp lệ thì không lỗi", () => {
    expect(validateQuestion(sb())).toEqual([]);
    expect(validateQuestion(repeated)).toEqual([]);
  });

  it("thẻ từ chứa dấu câu bị từ chối", () => {
    expect(text(sb({ words: ["I", "like", "cats."] }))).toMatch(/chứa dấu câu/);
    expect(text(sb({ words: ["What", "is", "it?"] }))).toMatch(/chứa dấu câu/);
    expect(text(sb({ words: ["Hello", "Tom!"] }))).toMatch(/chứa dấu câu/);
  });

  it("thẻ từ rỗng bị từ chối", () => {
    expect(text(sb({ words: ["I", "", "cats"] }))).toMatch(/rỗng/);
    expect(text(sb({ words: ["I", "   ", "cats"] }))).toMatch(/rỗng/);
  });

  it("thẻ từ chứa khoảng trắng bị từ chối", () => {
    expect(text(sb({ words: ["I", "like cats"] }))).toMatch(/khoảng trắng/);
    expect(text(sb({ words: ["I", " like", "cats"] }))).toMatch(/khoảng trắng/);
  });

  it("thẻ từ chứa chữ tiếng Việt bị từ chối", () => {
    expect(text(sb({ words: ["Tôi", "like", "cats"] }))).toMatch(/tiếng Việt/);
    expect(text(sb({ words: ["I", "thích", "đi"] }))).toMatch(/tiếng Việt/);
  });

  it("thiếu promptEn hoặc explanationEn bị từ chối", () => {
    expect(text(sb({ promptEn: undefined }))).toMatch(/cần promptEn/);
    expect(text(sb({ promptEn: "" }))).toMatch(/cần promptEn/);
    expect(text(sb({ explanationEn: undefined }))).toMatch(/cần explanationEn/);
    // Có bản tiếng Việt cũng không thay được bản tiếng Anh.
    expect(text(sb({ promptEn: undefined, promptVi: "Xếp câu." }))).toMatch(/cần promptEn/);
  });

  it("có promptVi (hoặc explanationVi) bị từ chối", () => {
    expect(text(sb({ promptVi: "Sắp xếp các từ." }))).toMatch(/không dùng promptVi/);
    expect(text(sb({ explanationVi: "Tôi thích mèo." }))).toMatch(/không dùng explanationVi/);
  });

  it("thiếu lessonId bị từ chối", () => {
    expect(text(sb({ lessonId: undefined }))).toMatch(/cần lessonId/);
  });

  it("dấu câu cuối không hợp lệ và ít hơn 2 thẻ bị từ chối", () => {
    expect(
      text(sb({ endPunctuation: "," as unknown as SentenceBuilderQuestion["endPunctuation"] }))
    ).toMatch(/endPunctuation/);
    expect(text(sb({ words: ["Hello"] }))).toMatch(/ít nhất 2 thẻ/);
  });

  describe("validateBank: không vào vòng thi", () => {
    const q = sb();
    const round = (over: Partial<Round>): Round => ({
      id: "r-test",
      titleVi: "Vòng thử",
      questionIds: [q.id],
      stageSize: 5,
      durationSeconds: 1800,
      passScore: 150,
      ...over,
    });
    const examMsg = /không được nằm trong vòng thi/;

    it("vòng exam (kind 'exam') chứa câu sentence-builder bị báo", () => {
      expect(validateBank([q], [round({ kind: "exam" })]).errors.join("\n")).toMatch(examMsg);
    });

    it("vòng không khai báo kind (mặc định exam) cũng bị báo", () => {
      expect(validateBank([q], [round({})]).errors.join("\n")).toMatch(examMsg);
    });

    it("vòng lesson chứa câu sentence-builder không bị báo lỗi này", () => {
      const r = validateBank([q], [round({ kind: "lesson", lessonId: "lesson-1" })]);
      expect(r.errors.join("\n")).not.toMatch(examMsg);
    });
  });
});

describe("types: danh sách dạng câu", () => {
  it("QUESTION_KINDS vẫn đúng 7 dạng cũ", () => {
    expect(QUESTION_KINDS).toEqual([
      "choice",
      "picture-choice",
      "matching",
      "fill",
      "listening-choice",
      "spell-fill",
      "unscramble",
    ]);
    expect(QUESTION_KINDS).not.toContain("sentence-builder");
  });

  it("ALL_QUESTION_KINDS có sentence-builder", () => {
    expect(ALL_QUESTION_KINDS).toContain("sentence-builder");
    expect(ALL_QUESTION_KINDS).toContain("odd-one-out");
    for (const k of QUESTION_KINDS) expect(ALL_QUESTION_KINDS).toContain(k);
  });
});
