// T-17 (run 2026-12-02-game-corner, REQ-3, REQ-4, REQ-14): test trên dữ liệu thật của Góc chơi.
// Bảng duyệt chép cố định từ artifacts/game-sentences-final.md và game-content-decisions.md
// (GATE-CONTENT 02/12/2026: C-1, C-2, C-3, C-5b, C-8, C-9). Không đọc mạng.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeText } from "@/lib/audio-key";
import {
  CONFUSABLE_PICTURE_GROUPS,
  LESSON_IDS_IN_ORDER,
  poolOf,
  wordsOf,
} from "@/lib/games/lessonPool";
import { nextItem } from "@/lib/games/listenFind";
import { buildBoard } from "@/lib/games/pairs";
import { buildMissingWordItem, fill, pictureOf } from "@/lib/games/missingWord";
import {
  buildSentenceSource,
  GAME_SENTENCE_REFS,
  lessonsWithSentences,
  sourcesFor,
  type GameSentenceRef,
} from "@/lib/games/sentenceSources";
import * as strings from "@/lib/games/strings";

const ROOT = join(__dirname, "..", "..");
const readJson = <T>(rel: string): T => JSON.parse(readFileSync(join(ROOT, rel), "utf8")) as T;

interface RawWord {
  en: string;
  asset: string;
  alt: string;
}
interface RawLesson {
  id: string;
  unit: number;
  words: RawWord[];
}
type RawQuestion = Record<string, unknown> & { id: string; lessonId?: string };

const lessons = readJson<RawLesson[]>("src/data/lessons.json");
const lessonQuestions = readJson<RawQuestion[]>("src/data/lesson-questions.json");
const rawRefs = readJson<GameSentenceRef[]>("src/data/game-sentences.json");
const manifest = readJson<{ byText: Record<string, string> }>("public/audio/manifest.json");

const publicFileExists = (p: string) => existsSync(join(ROOT, "public", p.replace(/^\//, "")));
const ws = (s: string) => s.trim().replace(/\s+/g, " ");

const XS = "quick-sentences";
const CT = "missing-word";

// ---- Bảng duyệt (game-sentences-final.md), ghi cố định ----
type Row = [id: string, lesson: string, games: "XS+CT" | "XS" | "CT", blank: string | null, field: string];
const W = "words+endPunctuation";
const E = "explanationEn";
const APPROVED: readonly Row[] = [
  ["sb-u1-01", "lesson-01", "XS+CT", "pizza", W],
  ["sb-u1-02", "lesson-01", "XS+CT", "pasta", W],
  ["sb-u1-03", "lesson-01", "XS+CT", "popcorn", W],
  ["sb-u1-04", "lesson-01", "XS+CT", "pizza", W],
  ["g-001", "lesson-01", "XS+CT", "pasta", E],
  ["g-002", "lesson-01", "XS+CT", "popcorn", E],
  ["g-003", "lesson-01", "XS+CT", "pizza", E],
  ["sb-u2-01", "lesson-02", "XS+CT", "kite", W],
  ["sb-u2-02", "lesson-02", "XS+CT", "bike", W],
  ["sb-u2-03", "lesson-02", "XS+CT", "kitten", W],
  ["sb-u2-04", "lesson-02", "XS+CT", "kite", W],
  ["sb-u2-05", "lesson-02", "XS+CT", "bike", W],
  ["g-022", "lesson-02", "XS+CT", "kite", E],
  ["g-023", "lesson-02", "XS+CT", "bike", E],
  ["g-024", "lesson-02", "XS+CT", "kitten", E],
  ["sb-u3-01", "lesson-03", "XS+CT", "sea", W],
  ["sb-u3-02", "lesson-03", "XS+CT", "sand", W],
  ["sb-u3-03", "lesson-03", "XS", null, W],
  ["sb-u3-04", "lesson-03", "XS+CT", "sea", W],
  ["g-043", "lesson-03", "XS+CT", "sail", E],
  ["g-044", "lesson-03", "XS+CT", "sand", E],
  ["g-045", "lesson-03", "XS+CT", "sea", E],
  ["sb-u4-01", "lesson-04", "XS+CT", "rainbow", W],
  ["sb-u4-02", "lesson-04", "XS+CT", "river", W],
  ["sb-u4-04", "lesson-04", "XS+CT", "rainbow", W],
  ["sb-u4-05", "lesson-04", "XS+CT", "road", W],
  ["g-064", "lesson-04", "XS+CT", "rainbow", E],
  ["g-065", "lesson-04", "XS+CT", "river", E],
  ["g-066", "lesson-04", "XS+CT", "road", E],
  ["g-085", "lesson-05", "XS+CT", "question", E],
  ["g-086", "lesson-05", "XS+CT", "square", E],
  ["g-087", "lesson-05", "XS+CT", "quiz", E],
  ["g-106", "lesson-06", "XS+CT", "box", E],
  ["g-107", "lesson-06", "XS+CT", "fox", E],
  ["g-108", "lesson-06", "XS+CT", "ox", E],
  ["g-127", "lesson-07", "XS+CT", "juice", E],
  ["g-128", "lesson-07", "XS+CT", "jelly", E],
  ["g-129", "lesson-07", "XS+CT", "jam", E],
  ["g-148", "lesson-08", "XS+CT", "village", E],
  ["g-149", "lesson-08", "XS+CT", "van", E],
  ["g-150", "lesson-08", "XS+CT", "volleyball", E],
  ["g-169", "lesson-09", "XS+CT", "yogurt", E],
  ["g-170", "lesson-09", "XS+CT", "yams", E],
  ["g-171", "lesson-09", "XS+CT", "yo-yos", E],
  ["g-190", "lesson-10", "XS+CT", "zoo", E],
  ["g-191", "lesson-10", "XS+CT", "zebu", E],
  ["g-192", "lesson-10", "XS+CT", "zebra", E],
  ["g-211", "lesson-11", "CT", "sliding", E],
  ["g-212", "lesson-11", "CT", "riding", E],
  ["g-213", "lesson-11", "XS+CT", "driving", E],
  ["g-233", "lesson-12", "XS+CT", "grapes", E],
  ["g-234", "lesson-12", "XS+CT", "cake", E],
  ["g-235", "lesson-12", "XS+CT", "table", E],
  ["g-254", "lesson-13", "CT", "eleven", E],
  ["g-255", "lesson-13", "CT", "thirteen", E],
  ["g-256", "lesson-13", "CT", "fourteen", E],
  ["g-257", "lesson-13", "CT", "fifteen", E],
  ["g-281", "lesson-14", "XS+CT", "brother", E],
  ["g-282", "lesson-14", "XS+CT", "sister", E],
  ["g-283", "lesson-14", "XS+CT", "grandmother", E],
  ["g-302", "lesson-15", "XS+CT", "shirts", E],
  ["g-303", "lesson-15", "XS+CT", "shoes", E],
  ["g-304", "lesson-15", "XS+CT", "shorts", E],
  ["g-323", "lesson-16", "XS+CT", "tent", E],
  ["g-324", "lesson-16", "XS+CT", "teapot", E],
  ["g-325", "lesson-16", "XS+CT", "blanket", E],
];

/** Đếm theo bài (bảng "Đếm theo bài"): [tổng, XS, CT]. */
const COUNT_BY_LESSON: Readonly<Record<string, [number, number, number]>> = {
  "lesson-01": [7, 7, 7],
  "lesson-02": [8, 8, 8],
  "lesson-03": [7, 7, 6],
  "lesson-04": [7, 7, 7],
  "lesson-05": [3, 3, 3],
  "lesson-06": [3, 3, 3],
  "lesson-07": [3, 3, 3],
  "lesson-08": [3, 3, 3],
  "lesson-09": [3, 3, 3],
  "lesson-10": [3, 3, 3],
  "lesson-11": [3, 1, 3],
  "lesson-12": [3, 3, 3],
  "lesson-13": [4, 0, 4],
  "lesson-14": [3, 3, 3],
  "lesson-15": [3, 3, 3],
  "lesson-16": [3, 3, 3],
};

const hasGame = (ref: GameSentenceRef, g: string) => (ref.games as readonly string[]).includes(g);
const refOf = (id: string) => rawRefs.find((r) => r.sourceQuestionId === id);
const lessonWords = (lessonId: string) => lessons.find((l) => l.id === lessonId)?.words ?? [];

/** Văn bản mong đợi, tính độc lập từ lesson-questions.json theo trường nguồn. */
function expectedText(ref: GameSentenceRef): string {
  const q = lessonQuestions.find((x) => x.id === ref.sourceQuestionId);
  if (!q) throw new Error(`thiếu ${ref.sourceQuestionId}`);
  if (ref.field === "words+endPunctuation") {
    return `${(q.words as string[]).join(" ")}${String(q.endPunctuation)}`;
  }
  return String(q.explanationEn);
}

function countWord(text: string, word: string): number {
  const esc = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?<![\\p{L}\\p{N}'’-])${esc}(?![\\p{L}\\p{N}'’-])`, "giu");
  return [...text.matchAll(re)].length;
}

const inManifest = (text: string) => {
  const key = normalizeText(text);
  return Object.prototype.hasOwnProperty.call(manifest.byText, key) && publicFileExists(manifest.byText[key]);
};

// =====================================================================
describe("Góc chơi: từ của trò luyện từ (REQ-3)", () => {
  it("mọi bài có từ, mọi tranh có alt và file tồn tại trong public/illustrations", () => {
    expect(lessons.length).toBe(16);
    const bad: string[] = [];
    for (const l of lessons) {
      expect(l.words.length).toBeGreaterThan(0);
      for (const w of l.words) {
        if (!w.asset.startsWith("/illustrations/")) bad.push(`${w.en}: asset ngoài /illustrations (${w.asset})`);
        if (!publicFileExists(w.asset)) bad.push(`${w.en}: thiếu file ${w.asset}`);
        if (w.alt.trim().length === 0) bad.push(`${w.en}: alt rỗng`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("wordsOf trả đúng en/asset/alt của lessons.json cho từng bài", () => {
    for (const l of lessons) {
      expect(wordsOf(l.id)).toEqual(
        l.words.map((w) => ({ lessonId: l.id, en: w.en, asset: w.asset, alt: w.alt })),
      );
    }
    expect(wordsOf("lesson-99")).toEqual([]);
    expect([...LESSON_IDS_IN_ORDER].sort()).toEqual(lessons.map((l) => l.id).sort());
  });

  it("pool Trộn mọi bài chỉ gồm từ ∈ words[].en, tranh khớp asset/alt của từ đó", () => {
    const all = poolOf(LESSON_IDS_IN_ORDER);
    expect(all.length).toBeGreaterThan(0);
    for (const w of all) {
      const src = lessonWords(w.lessonId).find((x) => x.en === w.en);
      expect(src, `${w.lessonId}/${w.en}`).toBeDefined();
      expect(w.asset).toBe(src!.asset);
      expect(w.alt).toBe(src!.alt);
    }
  });

  it("Lật thẻ (một bài và Trộn): mọi thẻ là từ của bài, tranh khớp; không có cặp dễ nhầm cùng bàn", () => {
    const all = poolOf(LESSON_IDS_IN_ORDER);
    const check = (pool: ReturnType<typeof poolOf>, sel: "mix" | `lesson-${string}`, seed: string) => {
      for (let b = 0; b < 4; b++) {
        const state = buildBoard(pool, sel, seed, b);
        const ens = new Set<string>();
        for (const c of state.cards) {
          const src = lessonWords(c.word.lessonId).find((x) => x.en === c.word.en);
          expect(src, c.cardId).toBeDefined();
          expect(c.word.asset).toBe(src!.asset);
          expect(c.word.alt).toBe(src!.alt);
          ens.add(c.word.en);
        }
        for (const g of CONFUSABLE_PICTURE_GROUPS) {
          expect(g.filter((x) => ens.has(x)).length, `${sel} ${seed} ${b}`).toBeLessThanOrEqual(1);
        }
      }
    };
    for (const id of LESSON_IDS_IN_ORDER) check(poolOf([id]), id, "s1");
    for (let i = 0; i < 30; i++) check(all, "mix", `mix-${i}`);
  });

  it("Lật thẻ một bài: mọi từ của bài (lesson-13 = 4 cặp, bài khác = 3 cặp) (C-8)", () => {
    for (const id of LESSON_IDS_IN_ORDER) {
      const state = buildBoard(poolOf([id]), id, "seed", 0);
      const ens = [...new Set(state.cards.map((c) => c.word.en))].sort();
      expect(ens).toEqual(lessonWords(id).map((w) => w.en).sort());
      expect(state.cards.length).toBe(id === "lesson-13" ? 8 : 6);
    }
  });

  it("Nghe và tìm: từ đọc và 3 tranh đều là từ cùng bài, tranh khớp asset/alt (C-7)", () => {
    const all = poolOf(LESSON_IDS_IN_ORDER);
    for (let i = 0; i < 60; i++) {
      const item = nextItem(all, `lf-${i}`);
      expect(item).not.toBeNull();
      expect(item!.options.length).toBe(3);
      expect(item!.options.some((o) => o.en === item!.target.en)).toBe(true);
      for (const o of item!.options) {
        expect(o.lessonId).toBe(item!.target.lessonId);
        const src = lessonWords(o.lessonId).find((x) => x.en === o.en);
        expect(src, o.en).toBeDefined();
        expect(o.asset).toBe(src!.asset);
        expect(o.alt).toBe(src!.alt);
      }
    }
  });

  it("CONFUSABLE_PICTURE_GROUPS gồm bike/riding và ox/zebu, đều là từ thật của bài (C-8)", () => {
    const norm = CONFUSABLE_PICTURE_GROUPS.map((g) => [...g].sort().join("/"));
    expect(norm).toContain("bike/riding");
    expect(norm).toContain("ox/zebu");
    const allEn = new Set(lessons.flatMap((l) => l.words.map((w) => w.en)));
    for (const g of CONFUSABLE_PICTURE_GROUPS) for (const w of g) expect(allEn.has(w), w).toBe(true);
  });
});

// =====================================================================
describe("Góc chơi: câu nguồn game-sentences.json (REQ-4)", () => {
  it("tập id và từng mục = bảng duyệt game-sentences-final.md (66 mục, đúng thứ tự)", () => {
    expect(rawRefs.length).toBe(66);
    expect(rawRefs.map((r) => r.sourceQuestionId)).toEqual(APPROVED.map((r) => r[0]));
    expect(new Set(rawRefs.map((r) => r.sourceQuestionId)).size).toBe(66);
    for (const [id, lesson, games, blank, field] of APPROVED) {
      const ref = refOf(id)!;
      expect(ref.lessonId, id).toBe(lesson);
      expect(ref.field, id).toBe(field);
      expect([...ref.games].sort(), id).toEqual(
        games === "XS+CT" ? [CT, XS] : games === "XS" ? [XS] : [CT],
      );
      if (blank !== null) expect(ref.blankWord, id).toBe(blank);
    }
    expect(GAME_SENTENCE_REFS).toEqual(rawRefs);
  });

  it("mọi sourceQuestionId tồn tại trong lesson-questions.json, cùng lessonId", () => {
    for (const ref of rawRefs) {
      const q = lessonQuestions.find((x) => x.id === ref.sourceQuestionId);
      expect(q, ref.sourceQuestionId).toBeDefined();
      expect(q!.lessonId, ref.sourceQuestionId).toBe(ref.lessonId);
    }
  });

  it("văn bản dựng qua sentenceSources khớp trường nguồn (sau chuẩn hóa khoảng trắng)", () => {
    for (const ref of rawRefs) {
      const built = buildSentenceSource(ref);
      expect(ws(built.text), ref.sourceQuestionId).toBe(ws(expectedText(ref)));
      expect(built.text.trim().length).toBeGreaterThan(0);
      expect(built.lessonId).toBe(ref.lessonId);
    }
  });

  it("blankWord ∈ từ của lessonId và xuất hiện đúng một lần trong câu", () => {
    const bad: string[] = [];
    for (const ref of rawRefs) {
      const words = lessonWords(ref.lessonId).map((w) => w.en);
      if (!words.includes(ref.blankWord)) bad.push(`${ref.sourceQuestionId}: "${ref.blankWord}" ∉ ${ref.lessonId}`);
      const n = countWord(expectedText(ref), ref.blankWord);
      if (n !== 1) bad.push(`${ref.sourceQuestionId}: "${ref.blankWord}" xuất hiện ${n} lần`);
    }
    expect(bad).toEqual([]);
  });

  it("đếm theo trò: Xếp câu 60 mục/15 bài, Câu thiếu từ 65 mục/16 bài", () => {
    const xs = rawRefs.filter((r) => hasGame(r, XS));
    const ct = rawRefs.filter((r) => hasGame(r, CT));
    expect(xs.length).toBe(60);
    expect(new Set(xs.map((r) => r.lessonId)).size).toBe(15);
    expect(ct.length).toBe(65);
    expect(new Set(ct.map((r) => r.lessonId)).size).toBe(16);
    expect(lessonsWithSentences(XS).length).toBe(15);
    expect(lessonsWithSentences(CT).length).toBe(16);
    expect(sourcesFor(XS, LESSON_IDS_IN_ORDER).length).toBe(60);
    expect(sourcesFor(CT, LESSON_IDS_IN_ORDER).length).toBe(65);
  });

  it("đếm theo bài khớp bảng duyệt [tổng, XS, CT]", () => {
    expect(Object.keys(COUNT_BY_LESSON).sort()).toEqual(lessons.map((l) => l.id).sort());
    for (const [lessonId, [total, xs, ct]] of Object.entries(COUNT_BY_LESSON)) {
      const refs = rawRefs.filter((r) => r.lessonId === lessonId);
      expect(refs.length, `${lessonId} tổng`).toBe(total);
      expect(refs.filter((r) => hasGame(r, XS)).length, `${lessonId} XS`).toBe(xs);
      expect(refs.filter((r) => hasGame(r, CT)).length, `${lessonId} CT`).toBe(ct);
      expect(sourcesFor(XS, [lessonId]).length, `${lessonId} sourcesFor XS`).toBe(xs);
      expect(sourcesFor(CT, [lessonId]).length, `${lessonId} sourcesFor CT`).toBe(ct);
    }
  });

  it("lesson-13 và g-211 không có Xếp câu (C-2)", () => {
    expect(rawRefs.filter((r) => r.lessonId === "lesson-13" && hasGame(r, XS))).toEqual([]);
    expect(lessonsWithSentences(XS)).not.toContain("lesson-13");
    expect(sourcesFor(XS, ["lesson-13"])).toEqual([]);
    expect(hasGame(refOf("g-211")!, XS)).toBe(false);
    expect(sourcesFor(XS, ["lesson-11"]).map((s) => s.sourceQuestionId)).not.toContain("g-211");
  });

  it("sb-u3-03 không có Câu thiếu từ, vẫn có Xếp câu (C-5b)", () => {
    const ref = refOf("sb-u3-03")!;
    expect(hasGame(ref, CT)).toBe(false);
    expect(hasGame(ref, XS)).toBe(true);
    expect(sourcesFor(CT, ["lesson-03"]).map((s) => s.sourceQuestionId)).not.toContain("sb-u3-03");
  });

  it('g-212 có Câu thiếu từ che "riding", không có Xếp câu (C-3)', () => {
    const ref = refOf("g-212")!;
    expect(ref.blankWord).toBe("riding");
    expect(hasGame(ref, CT)).toBe(true);
    expect(hasGame(ref, XS)).toBe(false);
    const ct = sourcesFor(CT, ["lesson-11"]).find((s) => s.sourceQuestionId === "g-212");
    expect(ct?.blankWord).toBe("riding");
    // sb-u2-02 giữ cả hai trò, che "bike".
    const sb = refOf("sb-u2-02")!;
    expect(sb.blankWord).toBe("bike");
    expect([...sb.games].sort()).toEqual([CT, XS]);
  });

  it("Câu thiếu từ: tranh đi kèm = tranh của từ che; điền đúng ra lại câu nguồn", () => {
    for (const s of sourcesFor(CT, LESSON_IDS_IN_ORDER)) {
      const item = buildMissingWordItem(s, "seed");
      expect(item, s.sourceQuestionId).not.toBeNull();
      const w = lessonWords(s.lessonId).find((x) => x.en === s.blankWord)!;
      expect(pictureOf(item!)).toEqual({ asset: w.asset, alt: w.alt });
      expect(fill(item!, s.blankWord)).toBe(s.text);
      for (const o of item!.options) {
        expect(lessonWords(s.lessonId).map((x) => x.en), `${s.sourceQuestionId}: ${o}`).toContain(o);
      }
    }
  });
});

// =====================================================================
describe("Góc chơi: âm thanh (REQ-14, MG-01)", () => {
  it("mọi từ của bài (đọc ở Nghe và tìm / Lật thẻ) có khóa manifest.byText và mp3 tồn tại", () => {
    const missing = poolOf(LESSON_IDS_IN_ORDER)
      .map((w) => w.en)
      .filter((t) => !inManifest(t));
    expect(missing).toEqual([]);
  });

  it("mọi câu nguồn (66 mục) có khóa manifest.byText và mp3 tồn tại", () => {
    const missing = rawRefs.map((r) => buildSentenceSource(r).text).filter((t) => !inManifest(t));
    expect(missing).toEqual([]);
  });
});

// =====================================================================
describe("Góc chơi: strings.ts (C-9)", () => {
  const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
  const enValues: string[] = [
    ...Object.values(strings.GAME_NAMES_EN),
    ...Object.values(strings.GAME_PROMPTS_EN),
    ...Object.values(strings.GAME_LINES_EN),
    ...[1, 2, 3, 4, 5].map((n) => strings.comboLabelEn(n)),
    ...strings.ALL_GAME_STRINGS_EN,
  ];

  it("chuỗi tiếng Anh không có chữ tiếng Việt", () => {
    expect(enValues.filter((s) => VI.test(s))).toEqual([]);
  });

  it("giá trị đúng như C-9", () => {
    expect(strings.GAME_NAMES_EN).toEqual({
      pairs: "Find the Pairs",
      "listen-find": "Listen and Find",
      "quick-sentences": "Quick Sentences",
      "missing-word": "Missing Word",
    });
    expect(strings.GAME_PROMPTS_EN).toEqual({
      pairs: "Find the pairs.",
      "listen-find": "Listen and choose.",
      "quick-sentences": "Put the words in order.",
      "missing-word": "Look and choose.",
    });
    expect(Object.values(strings.GAME_LINES_EN).sort()).toEqual(
      ["Ready?", "Go!", "Time's up!", "New record!"].sort(),
    );
    expect(strings.comboLabelEn(2)).toBe("x2");
    expect(strings.comboLabelEn(3)).toBe("x3");
  });

  it('không chuỗi nào (EN lẫn VI) chứa "Combo"', () => {
    const viValues = [
      ...Object.values(strings.GAME_CONTROLS_VI),
      ...Object.values(strings.GAME_KIND_LABELS_VI),
      strings.timerAriaLabelVi(10),
    ];
    expect([...enValues, ...viValues].filter((s) => /combo/i.test(s))).toEqual([]);
    // Mã nguồn: chữ "Combo" chỉ được phép trong chú thích, không trong literal chuỗi.
    const src = readFileSync(join(ROOT, "src/lib/games/strings.ts"), "utf8");
    const literals = src
      .split("\n")
      .filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*") && !l.trim().startsWith("/**"))
      .join("\n")
      .match(/(["'`])(?:\\.|(?!\1).)*\1/g) ?? [];
    expect(literals.filter((s) => /combo/i.test(s))).toEqual([]);
  });
});
