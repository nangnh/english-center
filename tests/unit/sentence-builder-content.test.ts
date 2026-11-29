// T-12 (run 2026-11-28-sentence-builder): kiểm nội dung sentence builder trong src/data.
// Danh sách câu và cách xếp vô nghĩa theo content-decisions.md #1–#4 và
// nonsense-orders-proposal.md (người dùng duyệt 28/11/2026).
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import {
  ALL_QUESTIONS,
  LESSON_QUESTIONS,
  LESSON_ROUNDS,
  ROUNDS,
  getQuestion,
} from "@/data";
import type { Question, SentenceBuilderQuestion } from "@/types";
import { QUESTION_KINDS } from "@/types";
import {
  buildWordCards,
  isNonsenseOrder,
  isSentenceCorrect,
  sentenceText,
} from "@/lib/sentence";
import { examPool, resolvePlayParam } from "@/lib/session";
import { SENTENCE_QUESTION_SOURCES } from "../../scripts/content/lessons-source";

// ---- Danh sách đã duyệt (chuỗi chính xác, kèm dấu cuối) ----
const APPROVED: Record<string, { lessonId: string; sentence: string; nonsense: string[] }> = {
  "sb-u1-01": { lessonId: "lesson-01", sentence: "I like pizza.", nonsense: [] },
  "sb-u1-02": { lessonId: "lesson-01", sentence: "I like pasta.", nonsense: [] },
  "sb-u1-03": { lessonId: "lesson-01", sentence: "The popcorn is yummy.", nonsense: [] },
  "sb-u1-04": { lessonId: "lesson-01", sentence: "The pizza is yummy.", nonsense: [] },
  "sb-u2-01": { lessonId: "lesson-02", sentence: "He's flying a kite.", nonsense: ["He's a flying kite."] },
  "sb-u2-02": { lessonId: "lesson-02", sentence: "She's riding a bike.", nonsense: ["She's a riding bike."] },
  "sb-u2-03": {
    lessonId: "lesson-02",
    sentence: "She's playing with a kitten.",
    nonsense: ["She's with a playing kitten.", "She's with a kitten playing."],
  },
  "sb-u2-04": { lessonId: "lesson-02", sentence: "Is she flying a kite?", nonsense: ["Is she a flying kite?"] },
  "sb-u2-05": { lessonId: "lesson-02", sentence: "Is he riding a bike?", nonsense: ["Is he a riding bike?"] },
  "sb-u3-01": { lessonId: "lesson-03", sentence: "I can see the sea.", nonsense: ["I see the sea can."] },
  "sb-u3-02": { lessonId: "lesson-03", sentence: "I can see the sand.", nonsense: ["I see the sand can."] },
  "sb-u3-03": { lessonId: "lesson-03", sentence: "Let's look at the sail!", nonsense: ["Let's sail at the look!"] },
  "sb-u3-04": { lessonId: "lesson-03", sentence: "Let's look at the sea!", nonsense: [] },
  "sb-u4-01": { lessonId: "lesson-04", sentence: "There's a rainbow.", nonsense: [] },
  "sb-u4-02": { lessonId: "lesson-04", sentence: "There's a river.", nonsense: [] },
  "sb-u4-04": { lessonId: "lesson-04", sentence: "I can see a rainbow.", nonsense: ["I see a rainbow can."] },
  "sb-u4-05": { lessonId: "lesson-04", sentence: "I can see a road.", nonsense: ["I see a road can."] },
};
const REMOVED = ["sb-u1-05", "sb-u2-06", "sb-u4-06", "sb-u4-03", "sb-u3-05"];
const PER_UNIT: Record<string, number> = {
  "lesson-01": 4,
  "lesson-02": 5,
  "lesson-03": 4,
  "lesson-04": 4,
};
const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const SOURCES_MD =
  "/Users/nang/Projects/ioe-grade2/.ai/runs/2026-11-28-sentence-builder/artifacts/sources.md";

const isSb = (q: Question): q is SentenceBuilderQuestion => q.kind === "sentence-builder";
const SB = ALL_QUESTIONS.filter(isSb);
const stripEnd = (s: string) => s.slice(0, -1).split(" ");

function permutations<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs.slice()];
  return xs.flatMap((x, i) =>
    permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])
  );
}

/** Gom mọi chuỗi trong giá trị JSON. */
function strings(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (v && typeof v === "object") return Object.values(v).flatMap(strings);
  return [];
}

describe("T-12 danh sách câu sentence builder", () => {
  it("có đúng 17 câu, đều nằm trong LESSON_QUESTIONS, id khớp danh sách duyệt", () => {
    expect(SB.length).toBe(17);
    expect(LESSON_QUESTIONS.filter(isSb).length).toBe(17);
    expect(SB.map((q) => q.id).sort()).toEqual(Object.keys(APPROVED).sort());
  });

  it("không có câu đã bỏ", () => {
    for (const id of REMOVED) expect(getQuestion(id), id).toBeUndefined();
  });

  it("số câu theo Unit 4/5/4/4 và lessonId đúng", () => {
    for (const q of SB) expect(q.lessonId, q.id).toBe(APPROVED[q.id].lessonId);
    for (const [lessonId, n] of Object.entries(PER_UNIT))
      expect(SB.filter((q) => q.lessonId === lessonId).length, lessonId).toBe(n);
  });

  it("câu đích khớp từng chữ, chữ hoa và dấu câu", () => {
    for (const q of SB) {
      expect(sentenceText(q), q.id).toBe(APPROVED[q.id].sentence);
      expect(q.endPunctuation, q.id).toBe(APPROVED[q.id].sentence.slice(-1));
    }
  });

  it("promptEn và explanationEn đúng; không có trường tiếng Việt", () => {
    for (const q of SB) {
      expect(q.promptEn, q.id).toBe("Put the words in order.");
      expect(q.explanationEn, q.id).toBe(APPROVED[q.id].sentence);
      expect(q.promptVi, q.id).toBeUndefined();
      expect(q.explanationVi, q.id).toBeUndefined();
    }
  });

  it("không có ký tự tiếng Việt trong mọi chuỗi của câu", () => {
    for (const q of SB) for (const s of strings(q)) expect(VI.test(s), `${q.id}: ${s}`).toBe(false);
  });
});

describe("T-12 thẻ từ", () => {
  it("không thẻ nào chứa . ? ! hoặc khoảng trắng", () => {
    for (const q of SB)
      for (const w of q.words) {
        expect(/[.?!]/.test(w), `${q.id}: "${w}"`).toBe(false);
        expect(/\s/.test(w), `${q.id}: "${w}"`).toBe(false);
        expect(w.length, q.id).toBeGreaterThan(0);
      }
  });

  it("dạng rút gọn là một thẻ (He's, She's, Let's, There's), dấu nháy ASCII", () => {
    const contractions = new Set<string>();
    for (const q of SB) {
      for (const w of q.words) {
        expect(/[’‘`]/.test(w), `${q.id}: "${w}"`).toBe(false);
        if (w.includes("'")) {
          expect(w, q.id).toMatch(/^[A-Za-z]+'s$/);
          contractions.add(w);
        }
        // không tách thành "He" + "'s" hay "s"
        expect(["'s", "s", "'"].includes(w), `${q.id}: "${w}"`).toBe(false);
      }
      const target = APPROVED[q.id].sentence;
      for (const c of ["He's", "She's", "Let's", "There's"])
        if (target.startsWith(c)) expect(q.words[0], q.id).toBe(c);
    }
    expect([...contractions].sort()).toEqual(["He's", "Let's", "She's", "There's"]);
  });

  it("tập thẻ = các từ của câu đích (không thẻ nhiễu)", () => {
    for (const q of SB) {
      const cards = buildWordCards(q);
      expect(cards.length, q.id).toBe(q.words.length);
      expect(cards.map((c) => c.text).sort(), q.id).toEqual(
        stripEnd(APPROVED[q.id].sentence).sort()
      );
      expect(new Set(cards.map((c) => c.id)).size, q.id).toBe(cards.length);
    }
  });

  it("thứ tự hiển thị từ buildWordCards khác đáp án", () => {
    for (const q of SB) {
      const shown = buildWordCards(q).map((c) => c.text);
      expect(shown, q.id).not.toEqual(q.words);
    }
  });
});

describe("T-12 chấm điểm trên mọi hoán vị", () => {
  it("nonsenseOrders khớp đúng danh sách đã duyệt (kể cả 2 mục của sb-u2-03)", () => {
    for (const q of SB) {
      const expected = APPROVED[q.id].nonsense.map(stripEnd);
      if (expected.length === 0) {
        expect(q.nonsenseOrders === undefined || q.nonsenseOrders.length === 0, q.id).toBe(true);
      } else {
        expect(q.nonsenseOrders, q.id).toEqual(expected);
      }
    }
    expect(getQuestion("sb-u2-03") as SentenceBuilderQuestion).toMatchObject({
      nonsenseOrders: [
        ["She's", "with", "a", "playing", "kitten"],
        ["She's", "with", "a", "kitten", "playing"],
      ],
    });
  });

  it("mỗi câu: đúng một hoán vị được chấm đúng; isNonsenseOrder đúng với đúng các mục duyệt", () => {
    for (const q of SB) {
      const cards = buildWordCards(q);
      const perms = permutations(cards.map((c) => c.id));
      expect(perms.length, q.id).toBe([1, 2, 3, 4, 5].slice(0, cards.length).reduce((a, b) => a * b, 1));
      const byId = new Map(cards.map((c) => [c.id, c.text]));
      const text = (order: string[]) => order.map((id) => byId.get(id)).join(" ");

      const correct = perms.filter((p) => isSentenceCorrect(q, p, cards));
      expect(correct.length, q.id).toBe(1);
      expect(text(correct[0]) + q.endPunctuation, q.id).toBe(APPROVED[q.id].sentence);
      // Mặc định (không truyền cards) cũng cho cùng kết quả.
      expect(isSentenceCorrect(q, correct[0]), q.id).toBe(true);

      const expectedNonsense = APPROVED[q.id].nonsense.map((s) => s.slice(0, -1)).sort();
      const flagged = perms.filter((p) => isNonsenseOrder(q, p, cards)).map(text).sort();
      expect(flagged, q.id).toEqual(expectedNonsense);
      // Không hoán vị nào vừa đúng vừa bị coi là vô nghĩa.
      for (const p of perms)
        expect(isSentenceCorrect(q, p, cards) && isNonsenseOrder(q, p, cards), q.id).toBe(false);
    }
  });
});

describe("T-12 vòng bài học", () => {
  const SLOT_POSITIONS = [4, 9, 14, 18, 19]; // ô R0..R4 của ROUND_PATTERN (plan D-1)

  for (const [lessonId, n] of Object.entries(PER_UNIT)) {
    it(`${lessonId}: chứa đúng ${n} câu sb của Unit mình, không có sb Unit khác`, () => {
      const round = LESSON_ROUNDS.find((r) => r.id === lessonId);
      expect(round, lessonId).toBeDefined();
      const sbIds = round!.questionIds.filter((id) => getQuestion(id)?.kind === "sentence-builder");
      const own = SB.filter((q) => q.lessonId === lessonId).map((q) => q.id);
      expect(sbIds.sort(), lessonId).toEqual(own.sort());
      // Câu sb chỉ nằm ở ô R (≤ 5 ô), không thay câu bắt buộc của bài.
      round!.questionIds.forEach((id, i) => {
        if (getQuestion(id)?.kind === "sentence-builder")
          expect(SLOT_POSITIONS.includes(i), `${lessonId}[${i}] ${id}`).toBe(true);
      });
      expect(sbIds.length).toBeLessThanOrEqual(SLOT_POSITIONS.length);
    });

    it(`${lessonId}: 20 câu, 4 chặng x 5, đủ 7 dạng, passScore 150, ≥70% câu của bài`, () => {
      const round = LESSON_ROUNDS.find((r) => r.id === lessonId)!;
      expect(round.questionIds.length).toBe(20);
      expect(new Set(round.questionIds).size).toBe(20);
      expect(round.stageSize).toBe(5);
      expect(round.questionIds.length / round.stageSize).toBe(4);
      expect(round.passScore).toBe(150);
      const qs = round.questionIds.map((id) => getQuestion(id));
      expect(qs.every(Boolean), lessonId).toBe(true);
      const kinds = new Set(qs.map((q) => q!.kind));
      for (const k of QUESTION_KINDS) expect(kinds.has(k), `${lessonId} thiếu ${k}`).toBe(true);
      const inLesson = qs.filter((q) => q!.lessonId === lessonId).length;
      expect(inLesson / 20).toBeGreaterThanOrEqual(0.7);
    });
  }

  it("không vòng thi (ROUNDS) nào chứa câu sb", () => {
    for (const r of ROUNDS)
      for (const id of r.questionIds)
        expect(getQuestion(id)?.kind, `${r.id}: ${id}`).not.toBe("sentence-builder");
  });
});

describe("T-12 không có sb trong đề thi thử và luyện nhanh theo bài", () => {
  it("pool đề thi thử (examPool thật trong src/lib/session.ts) không có sb", () => {
    // Câu sb có lessonId nên nếu bỏ điều kiện kind thì chúng sẽ lọt vào pool.
    expect(ALL_QUESTIONS.filter((q) => Boolean(q.lessonId)).some(isSb)).toBe(true);

    const pool = examPool();
    expect(pool.length).toBeGreaterThan(0);
    expect(pool.some(isSb)).toBe(false);
    // Giữ đúng nguồn: mọi câu bài học không phải sb + mọi câu odd-one-out.
    const expectedIds = ALL_QUESTIONS.filter(
      (q) => !isSb(q) && (Boolean(q.lessonId) || q.kind === "odd-one-out")
    ).map((q) => q.id);
    expect(pool.map((q) => q.id).sort()).toEqual([...expectedIds].sort());
    // Mặc định dùng ALL_QUESTIONS.
    expect(examPool(ALL_QUESTIONS).map((q) => q.id)).toEqual(pool.map((q) => q.id));
  });

  it("MockExamClient dùng examPool từ @/lib/session, không còn bộ lọc riêng", () => {
    const src = readFileSync(
      `${process.cwd()}/src/components/MockExamClient.tsx`,
      "utf8"
    );
    expect(src).toMatch(/import\s*\{[^}]*\bexamPool\b[^}]*\}\s*from\s*["']@\/lib\/session["']/);
    expect(src).not.toMatch(/function\s+examPool\s*\(/);
    expect(src).toMatch(/\bexamPool\(/);
  });

  it("resolvePlayParam('quick-lesson-0N') không chọn câu sb (mỗi bài 1–4)", () => {
    for (const lessonId of Object.keys(PER_UNIT)) {
      const r = resolvePlayParam(`quick-${lessonId}`);
      expect(r, lessonId).not.toBeNull();
      expect(r!.questionIds.length, lessonId).toBe(5);
      for (const id of r!.questionIds)
        expect(getQuestion(id)?.kind, `${lessonId}: ${id}`).not.toBe("sentence-builder");
    }
  });
});

describe("T-12 truy nguồn", () => {
  const SRC = /^S-\d{2}(\+S-\d{2})*$/;
  const refs = new Map(SENTENCE_QUESTION_SOURCES.map((s) => [s.question.id, s.sourceRef]));

  it("mọi câu sb có sourceRef dạng S-16…S-25 và proposalRef", () => {
    expect(SENTENCE_QUESTION_SOURCES.length).toBe(17);
    for (const q of SB) {
      const ref = refs.get(q.id);
      expect(ref, q.id).toMatch(SRC);
      for (const sid of ref!.split("+")) {
        const n = Number(sid.slice(2));
        expect(n >= 16 && n <= 25, `${q.id}: ${sid}`).toBe(true);
      }
      const src = SENTENCE_QUESTION_SOURCES.find((s) => s.question.id === q.id)!;
      expect(src.proposalRef, q.id).toBe(`sentence-patterns-proposal.md: ${q.id}`);
      // Câu sinh ra từ nguồn khớp dữ liệu trong src/data.
      expect(src.question, q.id).toEqual(q);
    }
  });

  it.skipIf(!existsSync(SOURCES_MD))("mọi S-id của câu sb có dòng trong artifacts/sources.md", () => {
    const md = readFileSync(SOURCES_MD, "utf8");
    for (const q of SB)
      for (const sid of refs.get(q.id)!.split("+"))
        expect(new RegExp(`^\\|\\s*${sid}\\s*\\|`, "m").test(md), `${q.id}: ${sid}`).toBe(true);
  });
});
