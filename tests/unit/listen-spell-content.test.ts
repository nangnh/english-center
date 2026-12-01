// T-14 (run 2026-12-01-listen-and-spell): kiểm dữ liệu thật của dạng listen-spell
// (REQ-2, REQ-3, REQ-4, REQ-5, REQ-8, REQ-13).
// Bảng APPROVED ghi cố định theo content-decisions.md (Cổng A "duyệt hết", Đợt duyệt B,
// 01/12/2026) = bảng mục 4 của content-decisions-proposal.md. Không sửa bảng để test xanh:
// lệch bảng = lỗi dữ liệu, báo người dùng.
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ALL_QUESTIONS,
  LESSONS,
  LESSON_QUESTIONS,
  LESSON_ROUNDS,
  ROUNDS,
  getQuestionsByLesson,
} from "@/data";
import type { Answer, ListenSpellQuestion, Question } from "@/types";
import { evaluate, CORRECT_SCORE } from "@/lib/scoring";
import { validateBank } from "@/lib/validation";
import { examPool, resolvePlayParam } from "@/lib/session";
import { pickQuickMixed } from "@/lib/quickPick";
import { normalizeText } from "@/lib/audio-key";
import {
  buildListenSpellTiles,
  countWholeWord,
  forbiddenSourceMatch,
} from "@/lib/listenSpell";
import { LISTEN_SPELL_QUESTION_SOURCES } from "../../scripts/content/lessons-source";

type Variant = "word" | "sentence";
interface ApprovedRow {
  id: string;
  lessonId: string;
  variant: Variant;
  word: string;
  speech: string;
  /** Câu nguồn "id.trường" (chỉ nghe-câu). */
  source?: string;
  /** Câu bị thay trong vòng. */
  replaces: string;
  difficulty: number;
}

const W = (id: string, lessonId: string, word: string, replaces: string, difficulty: number): ApprovedRow => ({
  id, lessonId, variant: "word", word, speech: word, replaces, difficulty,
});
const S = (
  id: string, lessonId: string, word: string, speech: string, source: string, replaces: string, difficulty: number,
): ApprovedRow => ({ id, lessonId, variant: "sentence", word, speech, source, replaces, difficulty });

// Trích nguyên văn bảng mục 4 content-decisions-proposal.md (đã duyệt C-1, C-2d, C-4, C-5b).
const APPROVED: ApprovedRow[] = [
  W("ls-u01-01", "lesson-01", "pasta", "g-009", 1),
  S("ls-u01-02", "lesson-01", "popcorn", "The popcorn is yummy.", "sb-u1-03.explanationEn", "g-002", 3),
  W("ls-u02-01", "lesson-02", "kite", "g-030", 1),
  S("ls-u02-02", "lesson-02", "kitten", "She's playing with a kitten.", "sb-u2-03.explanationEn", "g-023", 3),
  W("ls-u03-01", "lesson-03", "sail", "g-051", 2),
  S("ls-u03-02", "lesson-03", "sand", "I can see the sand.", "sb-u3-02.explanationEn", "g-044", 2),
  W("ls-u04-01", "lesson-04", "rainbow", "g-072", 2),
  S("ls-u04-02", "lesson-04", "river", "There's a river.", "sb-u4-02.explanationEn", "g-065", 2),
  W("ls-u05-01", "lesson-05", "question", "g-093", 3),
  S("ls-u05-02", "lesson-05", "square", "This is a square.", "g-086.explanationEn", "g-086", 3),
  W("ls-u06-01", "lesson-06", "box", "g-114", 1),
  S("ls-u06-02", "lesson-06", "fox", "This is a fox.", "g-107.explanationEn", "g-107", 2),
  W("ls-u07-01", "lesson-07", "juice", "g-135", 1),
  S("ls-u07-02", "lesson-07", "jelly", "This is jelly.", "g-128.explanationEn", "g-128", 3),
  W("ls-u08-01", "lesson-08", "village", "g-156", 2),
  S("ls-u08-02", "lesson-08", "van", "This is a van.", "g-149.explanationEn", "g-149", 2),
  W("ls-u09-01", "lesson-09", "yogurt", "g-177", 2),
  S("ls-u09-02", "lesson-09", "yams", "These are yams.", "g-170.explanationEn", "g-170", 3),
  W("ls-u10-01", "lesson-10", "zoo", "g-198", 1),
  S("ls-u10-02", "lesson-10", "zebu", "That's a zebu.", "g-191.explanationEn", "g-191", 3),
  W("ls-u11-01", "lesson-11", "sliding", "g-219", 2),
  S("ls-u11-02", "lesson-11", "driving", "He's driving a car.", "g-213.explanationEn", "g-212", 3),
  W("ls-u12-01", "lesson-12", "grapes", "g-241", 1),
  S("ls-u12-02", "lesson-12", "cake", "This is a cake.", "g-234.explanationEn", "g-234", 2),
  W("ls-u13-01", "lesson-13", "eleven", "g-264", 2),
  S("ls-u13-02", "lesson-13", "thirteen", "It's thirteen.", "g-255.explanationEn", "g-255", 3),
  W("ls-u14-01", "lesson-14", "brother", "g-289", 1),
  S("ls-u14-02", "lesson-14", "sister", "She's my sister.", "g-282.explanationEn", "g-282", 2),
  W("ls-u15-01", "lesson-15", "shirts", "g-310", 2),
  S("ls-u15-02", "lesson-15", "shoes", "These are shoes.", "g-303.explanationEn", "g-303", 2),
  W("ls-u16-01", "lesson-16", "tent", "g-331", 1),
  S("ls-u16-02", "lesson-16", "teapot", "This is a teapot.", "g-324.explanationEn", "g-324", 3),
];

const LESSON_IDS = Array.from({ length: 16 }, (_, i) => `lesson-${String(i + 1).padStart(2, "0")}`);
/** Vị trí trong vòng (0-based): nghe-từ ở ô 1.3, nghe-câu ở ô 2.1 (C-5b). */
const SLOT_INDEX: Record<Variant, number> = { word: 2, sentence: 5 };
const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const manifest = JSON.parse(
  readFileSync(join(process.cwd(), "public/audio/manifest.json"), "utf8"),
) as { byText: Record<string, string> };

const isLs = (q: Question): q is ListenSpellQuestion => q.kind === "listen-spell";
const LS = ALL_QUESTIONS.filter(isLs);
const byId = new Map(ALL_QUESTIONS.map((q) => [q.id, q]));
const lsById = new Map(LS.map((q) => [q.id, q]));
const lessonOf = (id: string) => LESSONS.find((l) => l.id === id);

function strings(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (v && typeof v === "object") return Object.values(v).flatMap(strings);
  return [];
}

/** Mọi hoán vị (khác nhau về chuỗi) của các chữ trong từ. */
function letterPermutations(word: string): string[] {
  const out: string[] = [];
  const letters = word.split("").sort();
  const used = new Array<boolean>(letters.length).fill(false);
  const cur: string[] = [];
  const walk = () => {
    if (cur.length === letters.length) {
      out.push(cur.join(""));
      return;
    }
    for (let i = 0; i < letters.length; i += 1) {
      if (used[i]) continue;
      if (i > 0 && letters[i] === letters[i - 1] && !used[i - 1]) continue;
      used[i] = true;
      cur.push(letters[i]);
      walk();
      cur.pop();
      used[i] = false;
    }
  };
  walk();
  return out;
}

/** Ô trả lời ghép thành chuỗi `target` từ ô chữ của câu; `reverseDup` chọn ô trùng chữ theo thứ tự ngược. */
function slotsFor(q: ListenSpellQuestion, target: string, reverseDup = false): Answer {
  const pool = buildListenSpellTiles(q).slice();
  if (reverseDup) pool.reverse();
  const slots = target.split("").map((ch) => {
    const k = pool.findIndex((t) => t.letter === ch);
    if (k === -1) throw new Error(`${q.id}: thiếu ô chữ "${ch}"`);
    return pool.splice(k, 1)[0].id;
  });
  return { kind: "listen-spell", slots };
}

describe("T-14 danh sách câu listen-spell khớp bảng đã duyệt (REQ-4)", () => {
  it("có đúng 32 câu, id theo P-2 (ls-uNN-MM), duy nhất, đúng tập id của bảng", () => {
    expect(LS).toHaveLength(32);
    expect(LS.map((q) => q.id).sort()).toEqual(APPROVED.map((r) => r.id).sort());
    expect(new Set(ALL_QUESTIONS.map((q) => q.id)).size).toBe(ALL_QUESTIONS.length);
    for (const q of LS) {
      const m = /^ls-u(\d{2})-(\d{2})$/.exec(q.id);
      expect(m, q.id).not.toBeNull();
      expect(q.lessonId, q.id).toBe(`lesson-${m![1]}`);
    }
    // Chỉ nằm trong ngân hàng câu bài học.
    for (const q of LS) expect(LESSON_QUESTIONS.some((x) => x.id === q.id), q.id).toBe(true);
  });

  it.each(APPROVED)("$id: lessonId, biến thể, từ đích, văn bản phát, difficulty, đề, giải thích", (r) => {
    const q = lsById.get(r.id);
    expect(q, r.id).toBeDefined();
    expect(q!.lessonId).toBe(r.lessonId);
    expect(q!.topic).toBe("lessons");
    expect(q!.variant).toBe(r.variant);
    expect(q!.answerEn).toBe(r.word);
    expect(q!.speechTextEn).toBe(r.speech);
    expect(q!.difficulty).toBe(r.difficulty);
    expect(q!.promptEn).toBe("Listen and spell."); // C-3a
    expect(q!.readingFallback).toEqual({ promptEn: "Look and spell." }); // C-3c
    // C-3b
    expect(q!.explanationEn).toBe(r.variant === "word" ? `The word is "${r.word}".` : r.speech);
  });

  it("bảng đếm theo bài = bảng duyệt; mỗi bài lesson-01…16 có ≥ 1 nghe-từ và ≥ 1 nghe-câu", () => {
    const count = (list: { lessonId?: string; variant: Variant }[]) => {
      const out: Record<string, Record<Variant, number>> = {};
      for (const x of list) {
        const k = x.lessonId ?? "?";
        out[k] ??= { word: 0, sentence: 0 };
        out[k][x.variant] += 1;
      }
      return out;
    };
    const actual = count(LS);
    expect(actual).toEqual(count(APPROVED));
    expect(Object.keys(actual).sort()).toEqual(LESSON_IDS);
    for (const id of LESSON_IDS) {
      expect(actual[id].word, id).toBeGreaterThanOrEqual(1);
      expect(actual[id].sentence, id).toBeGreaterThanOrEqual(1);
    }
  });

  it("hai câu của mỗi bài khác từ đích; không dùng yo-yos, ox (C-1)", () => {
    for (const id of LESSON_IDS) {
      const words = LS.filter((q) => q.lessonId === id).map((q) => q.answerEn);
      expect(new Set(words).size, id).toBe(words.length);
    }
    for (const q of LS) {
      expect(q.answerEn).not.toBe("yo-yos");
      expect(q.answerEn).not.toBe("ox");
      expect(q.answerEn).toMatch(/^[a-z]{2,}$/);
    }
  });
});

describe("T-14 đáp án và tranh khớp từ của bài (REQ-2)", () => {
  it.each(LS.map((q) => [q.id, q] as const))("%s: answerEn ∈ words[].en của bài; hintAsset/hintAlt = tranh của từ", (_, q) => {
    const lesson = lessonOf(q.lessonId!);
    expect(lesson, q.lessonId).toBeDefined();
    const w = lesson!.words.find((x) => x.en === q.answerEn);
    expect(w, `${q.id}: "${q.answerEn}" không phải từ của ${q.lessonId}`).toBeDefined();
    expect(q.hintAsset).toBe(w!.asset);
    expect(q.hintAlt).toBe(w!.alt);
    expect(existsSync(join(process.cwd(), "public", q.hintAsset)), q.hintAsset).toBe(true);
  });
});

describe("T-14 văn bản phát (REQ-2, REQ-3)", () => {
  const words = LS.filter((q) => q.variant === "word");
  const sentences = LS.filter((q) => q.variant === "sentence");

  it.each(words.map((q) => [q.id, q] as const))("%s nghe-từ: speechTextEn = answerEn và có mp3", (_, q) => {
    expect(q.speechTextEn).toBe(q.answerEn);
    expect(manifest.byText[normalizeText(q.speechTextEn)], q.speechTextEn).toBeTruthy();
  });

  it.each(sentences.map((q) => [q.id, q] as const))(
    "%s nghe-câu: khớp nguyên văn câu nguồn, có mp3, chứa từ đích đúng 1 lần, không mẫu cấm",
    (_, q) => {
      const src = LISTEN_SPELL_QUESTION_SOURCES.find((x) => x.question.id === q.id);
      expect(src, q.id).toBeDefined();
      const ref = src!.speechRef;
      expect(ref, `${q.id}: thiếu speechRef`).toBeTruthy();
      expect(ref).toBe(APPROVED.find((r) => r.id === q.id)!.source);
      const dot = ref!.lastIndexOf(".");
      const srcId = ref!.slice(0, dot);
      const field = ref!.slice(dot + 1);
      const origin = byId.get(srcId);
      expect(origin, `${q.id}: câu nguồn ${srcId} không tồn tại`).toBeDefined();
      expect(origin!.lessonId).toBe(q.lessonId);
      expect((origin as unknown as Record<string, unknown>)[field]).toBe(q.speechTextEn);

      expect(manifest.byText[normalizeText(q.speechTextEn)], q.speechTextEn).toBeTruthy();
      expect(countWholeWord(q.speechTextEn, q.answerEn)).toBe(1);
      expect(forbiddenSourceMatch(q.speechTextEn)).toBeNull();
      expect(q.speechTextEn).not.toMatch(/["“”]/);
      // C-2c: không chứa từ đích của bài khác.
      for (const l of LESSONS.filter((x) => x.id !== q.lessonId)) {
        for (const w of l.words) {
          if (lessonOf(q.lessonId!)!.words.some((x) => x.en === w.en)) continue;
          expect(countWholeWord(q.speechTextEn, w.en), `${q.id} chứa "${w.en}" của ${l.id}`).toBe(0);
        }
      }
    },
  );

  it("nghe-từ không có speechRef; mọi speechRef trỏ tới câu tồn tại", () => {
    for (const s of LISTEN_SPELL_QUESTION_SOURCES) {
      const q = s.question as ListenSpellQuestion;
      if (q.variant === "word") expect(s.speechRef, q.id).toBeUndefined();
      else expect(byId.has(s.speechRef!.split(".")[0]), s.speechRef).toBe(true);
    }
  });

  it("canh giữ bộ kiểm: mẫu cấm và ngoặc kép bị bắt", () => {
    expect(forbiddenSourceMatch('The word is "pasta".')).not.toBeNull();
    expect(forbiddenSourceMatch("You heard pasta.")).not.toBeNull();
    expect(forbiddenSourceMatch("Find the fox.")).not.toBeNull();
    expect(forbiddenSourceMatch("Which one is a fox?")).not.toBeNull();
    expect(forbiddenSourceMatch("She's ___ a bike.")).not.toBeNull();
    expect(forbiddenSourceMatch('I like "pasta".')).not.toBeNull();
    expect(countWholeWord("This is a box.", "ox")).toBe(0);
  });
});

describe("T-14 chấm điểm: chỉ một chuỗi đúng (REQ-8)", () => {
  it.each(LS.map((q) => [q.id, q] as const))("%s: chuỗi từ đích = 10, mọi hoán vị khác = 0", (_, q) => {
    expect(evaluate(q, slotsFor(q, q.answerEn))).toEqual({ correct: true, score: CORRECT_SCORE });
    // Ô trùng chữ đổi chỗ vẫn đúng.
    expect(evaluate(q, slotsFor(q, q.answerEn, true)).score).toBe(CORRECT_SCORE);
    let correctCount = 0;
    for (const p of letterPermutations(q.answerEn)) {
      const { score } = evaluate(q, slotsFor(q, p));
      if (score === CORRECT_SCORE) {
        correctCount += 1;
        expect(p).toBe(q.answerEn);
      } else {
        expect(score).toBe(0);
      }
    }
    expect(correctCount).toBe(1);
    // Thiếu ô → 0.
    const partial = slotsFor(q, q.answerEn) as { kind: "listen-spell"; slots: Array<string | null> };
    partial.slots[partial.slots.length - 1] = null;
    expect(evaluate(q, partial).score).toBe(0);
  });
});

describe("T-14 vòng bài học (REQ-5)", () => {
  it.each(LESSON_IDS)("%s: vòng chứa đúng câu mới của bài, đúng vị trí câu bị thay", (lessonId) => {
    const round = LESSON_ROUNDS.find((r) => r.id === lessonId);
    expect(round, lessonId).toBeDefined();
    expect(round!.questionIds).toHaveLength(20);
    const lsInRound = round!.questionIds.filter((id) => byId.get(id)?.kind === "listen-spell");
    const expected = APPROVED.filter((r) => r.lessonId === lessonId);
    expect(lsInRound.sort()).toEqual(expected.map((r) => r.id).sort());
    for (const r of expected) {
      expect(round!.questionIds[SLOT_INDEX[r.variant]], r.id).toBe(r.id);
      expect(round!.questionIds, `${r.id}: câu bị thay ${r.replaces} vẫn trong vòng`).not.toContain(r.replaces);
      // Câu bị thay vẫn ở ngân hàng câu, đúng dạng (C-5b).
      expect(byId.get(r.replaces)?.kind, r.replaces).toBe(r.variant === "word" ? "listening-choice" : "choice");
      expect(LESSON_QUESTIONS.some((x) => x.id === r.replaces), r.replaces).toBe(true);
    }
  });

  it("không câu listen-spell nào trong vòng thi (rounds.json)", () => {
    for (const r of ROUNDS) for (const id of r.questionIds) expect(id.startsWith("ls-"), `${r.id}: ${id}`).toBe(false);
  });

  it("validateBank(ALL_QUESTIONS, [...ROUNDS, ...LESSON_ROUNDS]) ok", () => {
    const res = validateBank(ALL_QUESTIONS, [...ROUNDS, ...LESSON_ROUNDS], {
      lessons: LESSONS,
      assetExists: (a) => existsSync(join(process.cwd(), "public", a)),
    });
    expect(res.errors).toEqual([]);
    expect(res.ok).toBe(true);
  });

  it("vẫn 49 spell-fill, 48 unscramble, 17 sentence-builder", () => {
    const count = (k: string) => LESSON_QUESTIONS.filter((q) => q.kind === k).length;
    expect(count("spell-fill")).toBe(49);
    expect(count("unscramble")).toBe(48);
    expect(count("sentence-builder")).toBe(17);
    expect(count("listen-spell")).toBe(32);
  });
});

describe("T-14 luyện nhanh và đề thi thử (REQ-13, C-6)", () => {
  it("examPool() không có listen-spell", () => {
    const pool = examPool();
    expect(pool.length).toBeGreaterThan(0);
    expect(pool.some((q) => q.kind === "listen-spell")).toBe(false);
  });

  it.each(LESSON_IDS)("resolvePlayParam('quick-%s'): pool có câu listen-spell của bài, chọn theo pickQuickMixed", (lessonId) => {
    const param = `quick-${lessonId}`;
    const res = resolvePlayParam(param);
    expect(res, param).not.toBeNull();
    expect(res!.mode).toBe("quick");
    const pool = getQuestionsByLesson(lessonId).filter((q) => q.kind !== "sentence-builder");
    const lsIds = APPROVED.filter((r) => r.lessonId === lessonId).map((r) => r.id);
    for (const id of lsIds) expect(pool.some((q) => q.id === id), id).toBe(true);
    expect(res!.questionIds).toEqual(pickQuickMixed(pool, 5, param));
    expect(res!.questionIds).toHaveLength(5);
    for (const id of res!.questionIds) expect(byId.get(id)?.kind).not.toBe("sentence-builder");
  });

  it("ít nhất một bài có câu listen-spell trong 5 câu luyện nhanh", () => {
    const hit = LESSON_IDS.filter((l) =>
      resolvePlayParam(`quick-${l}`)!.questionIds.some((id) => id.startsWith("ls-")),
    );
    expect(hit.length).toBeGreaterThan(0);
  });
});

describe("T-14 chuỗi hiển thị English-first", () => {
  it.each(LS.map((q) => [q.id, q] as const))("%s: không có chữ tiếng Việt", (_, q) => {
    for (const s of strings(q)) expect(s, `${q.id}: "${s}"`).not.toMatch(VI);
  });
});
