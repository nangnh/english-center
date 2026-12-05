// T-13 (run 2026-12-04-phonics-practice): kiểm dữ liệu THẬT của Luyện âm.
// Nguồn đối chiếu: artifacts/phonics-content-decisions.md (C-1…C-14) và bảng cuối
// artifacts/phonics-final.md (T-11). Các con số và bảng câu dưới đây ghi cố định
// theo bảng đã duyệt; dữ liệu lệch thì test phải đỏ, không sửa test cho khớp.
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import phonicsJson from "@/data/phonics.json";
import { PHONICS_SETS, getPhonicsSet } from "@/data/phonics";
import { ALL_QUESTIONS, LESSONS, LESSON_QUESTIONS, LESSON_ROUNDS, ROUNDS } from "@/data";
import { validatePhonicsSets } from "@/lib/phonics/validate";
import { isBareSound, spokenTextsOf, vocabularyOf } from "@/lib/phonics/spoken";
import { normalizeText } from "@/lib/audio-key";
import type { AudioManifest } from "@/lib/audio";
import { validateBank } from "@/lib/validation";
import { examPool } from "@/lib/session";
import { LESSON_IDS_IN_ORDER, wordsOf } from "@/lib/games/lessonPool";
import { GAME_SENTENCE_REFS, buildSentenceSource } from "@/lib/games/sentenceSources";
import type { Lesson } from "@/types";
import type { PhonicsItem, PhonicsSet } from "@/types/phonics";
import {
  FIND_PROMPT_EN,
  ODD_PROMPT_EN,
  PHONICS_SOURCES,
} from "../../scripts/content/phonics-source";
import { buildPhonicsSets } from "../../scripts/content/generate-phonics";

const ROOT = join(__dirname, "..", "..");
const PUBLIC_DIR = join(ROOT, "public");
const readText = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const assetExists = (asset: string) => existsSync(join(PUBLIC_DIR, asset.replace(/^\//, "")));

const lessonsJson = JSON.parse(readText("src/data/lessons.json")) as Lesson[];
const manifest = JSON.parse(readText("public/audio/manifest.json")) as AudioManifest;

const SETS: readonly PhonicsSet[] = PHONICS_SETS;
const ALL_ITEMS: PhonicsItem[] = SETS.flatMap((s) => s.items);
const RULES = PHONICS_SOURCES.map((s) => s.rule);
const CROSS = Object.fromEntries(PHONICS_SOURCES.map((s) => [s.rule.lessonId, s.crossLessonWords]));
const LESSON_WORD = new Map(
  lessonsJson.flatMap((l) => l.words.map((w) => [w.en.toLowerCase(), w] as const))
);

/** C-2: chữ hiển thị (tiêu đề, giải thích) theo Unit. U5 là "qu". */
const DISPLAY: Record<number, string> = {
  1: "p", 2: "k", 3: "s", 4: "r", 5: "qu", 6: "x", 7: "j", 8: "v",
  9: "y", 10: "z", 11: "i", 12: "a", 13: "n", 14: "er", 15: "sh", 16: "t",
};

/** phonics-final.md "Đếm theo Unit": [Find, Odd]. Tổng 60 + 32 = 92. */
const COUNTS: Record<number, [number, number]> = {
  1: [4, 2], 2: [4, 2], 3: [4, 2], 4: [4, 2], 5: [3, 2], 6: [3, 2], 7: [3, 2], 8: [4, 2],
  9: [3, 2], 10: [4, 2], 11: [4, 2], 12: [4, 2], 13: [5, 2], 14: [4, 2], 15: [3, 2], 16: [4, 2],
};

/** phonics-final.md "Bảng từng câu": id → [đáp án, tranh khác 1, tranh khác 2, độ khó]. */
const TABLE: Record<string, [string, string, string, number]> = {
  "ph-u01-f1": ["pasta", "kite", "sand", 1],
  "ph-u01-f2": ["popcorn", "road", "van", 1],
  "ph-u01-f3": ["pizza", "fox", "sea", 1],
  "ph-u01-f4": ["grapes", "van", "kite", 2],
  "ph-u01-o1": ["jam", "pasta", "teapot", 2],
  "ph-u01-o2": ["cake", "popcorn", "grapes", 2],
  "ph-u02-f1": ["kite", "sand", "pasta", 1],
  "ph-u02-f2": ["bike", "road", "pizza", 2],
  "ph-u02-f3": ["kitten", "jam", "sea", 1],
  "ph-u02-f4": ["cake", "pizza", "jam", 2],
  "ph-u02-o1": ["volleyball", "cake", "kite", 2],
  "ph-u02-o2": ["yo-yos", "blanket", "kite", 2],
  "ph-u03-f1": ["sail", "popcorn", "kitten", 1],
  "ph-u03-f2": ["sand", "van", "jam", 1],
  "ph-u03-f3": ["sea", "rainbow", "tent", 1],
  "ph-u03-f4": ["pasta", "popcorn", "jam", 2],
  "ph-u03-o1": ["river", "sister", "sail", 2],
  "ph-u03-o2": ["road", "sliding", "sand", 2],
  "ph-u04-f1": ["rainbow", "kite", "pasta", 1],
  "ph-u04-f2": ["river", "pizza", "bike", 1],
  "ph-u04-f3": ["road", "kitten", "sand", 1],
  "ph-u04-f4": ["zebra", "pizza", "kitten", 2],
  "ph-u04-o1": ["sand", "rainbow", "grapes", 2],
  "ph-u04-o2": ["sail", "rainbow", "brother", 2],
  "ph-u05-f1": ["question", "pasta", "sand", 1],
  "ph-u05-f2": ["square", "road", "pizza", 2],
  "ph-u05-f3": ["quiz", "sea", "sail", 1],
  "ph-u05-o1": ["river", "question", "quiz", 2],
  "ph-u05-o2": ["rainbow", "question", "square", 2],
  "ph-u06-f1": ["box", "road", "jam", 2],
  "ph-u06-f2": ["fox", "van", "road", 2],
  "ph-u06-f3": ["ox", "river", "rainbow", 2],
  "ph-u06-o1": ["kitten", "fox", "ox", 2],
  "ph-u06-o2": ["kite", "ox", "box", 2],
  "ph-u07-f1": ["juice", "kite", "sand", 1],
  "ph-u07-f2": ["jelly", "fox", "road", 1],
  "ph-u07-f3": ["jam", "box", "rainbow", 1],
  "ph-u07-o1": ["pasta", "jelly", "juice", 2],
  "ph-u07-o2": ["popcorn", "jam", "jelly", 2],
  "ph-u08-f1": ["village", "sand", "pasta", 1],
  "ph-u08-f2": ["van", "sea", "jam", 1],
  "ph-u08-f3": ["volleyball", "kitten", "pizza", 1],
  "ph-u08-f4": ["river", "sea", "sand", 2],
  "ph-u08-o1": ["road", "village", "driving", 2],
  "ph-u08-o2": ["kite", "eleven", "van", 2],
  "ph-u09-f1": ["yogurt", "sand", "popcorn", 1],
  "ph-u09-f2": ["yams", "pizza", "fox", 1],
  "ph-u09-f3": ["yo-yos", "road", "van", 1],
  "ph-u09-o1": ["pasta", "yogurt", "yams", 2],
  "ph-u09-o2": ["kite", "yams", "yo-yos", 2],
  "ph-u10-f1": ["zoo", "popcorn", "river", 1],
  "ph-u10-f2": ["zebu", "van", "road", 1],
  "ph-u10-f3": ["zebra", "rainbow", "bike", 1],
  "ph-u10-f4": ["quiz", "kite", "van", 2],
  "ph-u10-o1": ["kitten", "zebra", "zebu", 2],
  "ph-u10-o2": ["kite", "zebra", "zoo", 2],
  "ph-u11-f1": ["sliding", "zoo", "pasta", 2],
  "ph-u11-f2": ["riding", "jam", "sand", 2],
  "ph-u11-f3": ["driving", "yo-yos", "sea", 2],
  "ph-u11-f4": ["kite", "box", "yo-yos", 2],
  "ph-u11-o1": ["box", "bike", "sliding", 2],
  "ph-u11-o2": ["jelly", "riding", "kite", 2],
  "ph-u12-f1": ["grapes", "kite", "popcorn", 2],
  "ph-u12-f2": ["cake", "zoo", "box", 2],
  "ph-u12-f3": ["table", "yo-yos", "river", 2],
  "ph-u12-f4": ["rainbow", "kite", "river", 2],
  "ph-u12-o1": ["jelly", "sail", "grapes", 2],
  "ph-u12-o2": ["juice", "rainbow", "cake", 2],
  "ph-u13-f1": ["eleven", "pasta", "sea", 2],
  "ph-u13-f2": ["thirteen", "jelly", "road", 2],
  "ph-u13-f3": ["fourteen", "bike", "zoo", 2],
  "ph-u13-f4": ["fifteen", "table", "grapes", 2],
  "ph-u13-f5": ["van", "road", "bike", 2],
  "ph-u13-o1": ["bike", "sand", "eleven", 2],
  "ph-u13-o2": ["kite", "fourteen", "rainbow", 2],
  "ph-u14-f1": ["brother", "sand", "box", 2],
  "ph-u14-f2": ["sister", "zoo", "kitten", 2],
  "ph-u14-f3": ["grandmother", "bike", "jelly", 2],
  "ph-u14-f4": ["river", "sand", "kite", 2],
  "ph-u14-o1": ["kite", "brother", "sister", 2],
  "ph-u14-o2": ["box", "sister", "grandmother", 2],
  "ph-u15-f1": ["shirts", "popcorn", "road", 1],
  "ph-u15-f2": ["shoes", "kitten", "van", 1],
  "ph-u15-f3": ["shorts", "van", "rainbow", 1],
  "ph-u15-o1": ["kite", "shoes", "shirts", 2],
  "ph-u15-o2": ["road", "shorts", "shoes", 2],
  "ph-u16-f1": ["tent", "river", "bike", 1],
  "ph-u16-f2": ["teapot", "zoo", "cake", 1],
  "ph-u16-f3": ["blanket", "zoo", "fox", 2],
  "ph-u16-f4": ["table", "fox", "cake", 1],
  "ph-u16-o1": ["box", "tent", "kite", 2],
  "ph-u16-o2": ["river", "teapot", "yogurt", 2],
};

const set = (unit: number): PhonicsSet => {
  const s = SETS.find((x) => x.unit === unit);
  if (!s) throw new Error(`thiếu bộ Unit ${unit}`);
  return s;
};
const item = (id: string): PhonicsItem => {
  const it = ALL_ITEMS.find((x) => x.id === id);
  if (!it) throw new Error(`thiếu câu ${id}`);
  return it;
};
const wordsIn = (it: PhonicsItem) => it.options.map((o) => o.en.toLowerCase());
const distractorsOf = (it: PhonicsItem) =>
  it.options.filter((o) => o.id !== it.correctOptionId).map((o) => o.en.toLowerCase());
const answerOf = (it: PhonicsItem) => {
  const c = it.options.find((o) => o.id === it.correctOptionId);
  if (!c) throw new Error(`${it.id}: không có đáp án`);
  return c;
};
const marksOf = (unit: number, en: string) => {
  const w = set(unit).meet.find((m) => m.en === en);
  if (!w) throw new Error(`U${unit}: Meet thiếu "${en}"`);
  return w.marks.map((m) => [m.start, m.end]);
};

describe("Luyện âm: 16 bộ khớp lessons.json (REQ-1)", () => {
  it("phonics.ts nạp đúng phonics.json", () => {
    expect(PHONICS_SETS).toEqual(phonicsJson);
  });

  it("16 bộ, mỗi bài một bộ, lessonId/unit/sound khớp bài", () => {
    expect(SETS).toHaveLength(16);
    expect(lessonsJson).toHaveLength(16);
    expect(new Set(SETS.map((s) => s.lessonId))).toEqual(new Set(lessonsJson.map((l) => l.id)));
    expect(new Set(SETS.map((s) => s.sound))).toEqual(new Set(lessonsJson.map((l) => l.phonics)));
    for (const l of lessonsJson) {
      const s = getPhonicsSet(l.id);
      expect(s, l.id).toBeDefined();
      expect(s?.unit, l.id).toBe(l.unit);
      expect(s?.sound, l.id).toBe(l.phonics);
      expect(getPhonicsSet(l.unit)).toBe(s);
    }
  });

  it("tiêu đề 'Sound {x}' theo C-2, Meet = đúng các từ của bài", () => {
    for (const s of SETS) {
      expect(s.titleEn, s.lessonId).toBe(`Sound ${DISPLAY[s.unit]}`);
      const lesson = lessonsJson.find((l) => l.id === s.lessonId)!;
      expect(s.meet.map((m) => m.en), s.lessonId).toEqual(lesson.words.map((w) => w.en));
    }
  });

  it("buildPhonicsSets() ra đúng phonics.json đã sinh", () => {
    expect(buildPhonicsSets(lessonsJson)).toEqual(phonicsJson);
  });
});

describe("Luyện âm: validatePhonicsSets trên dữ liệu thật (REQ-3, REQ-8)", () => {
  it("không lỗi với bảng âm và crossLessonWords của phonics-source.ts", () => {
    const res = validatePhonicsSets(SETS, lessonsJson, RULES, assetExists, {
      allowedWords: lessonsJson.flatMap((l) => l.words.map((w) => w.en)),
      optionsPerItem: 3,
      crossLessonWords: CROSS,
      expectedCounts: (s) => ({ find: COUNTS[s.unit][0], odd: COUNTS[s.unit][1] }),
    });
    expect(res.errors).toEqual([]);
    expect(res.ok).toBe(true);
  });

  it("bảng âm có đủ 16 Unit, khớp lessons.json", () => {
    expect(RULES.map((r) => r.lessonId)).toEqual(lessonsJson.map((l) => l.id));
    for (const r of RULES) {
      const l = lessonsJson.find((x) => x.id === r.lessonId)!;
      expect(r.unit).toBe(l.unit);
      expect(r.sound).toBe(l.phonics);
    }
  });
});

describe("Luyện âm: số câu và tập id cố định (C-5, phonics-final)", () => {
  it("số câu Find/Odd từng Unit đúng bảng; tổng 60 + 32 = 92", () => {
    for (const s of SETS) {
      const find = s.items.filter((i) => i.step === "find").length;
      const odd = s.items.filter((i) => i.step === "odd").length;
      expect([find, odd], `Unit ${s.unit}`).toEqual(COUNTS[s.unit]);
      expect(s.items.length).toBeGreaterThanOrEqual(1);
    }
    expect(ALL_ITEMS.filter((i) => i.step === "find")).toHaveLength(60);
    expect(ALL_ITEMS.filter((i) => i.step === "odd")).toHaveLength(32);
    expect(ALL_ITEMS).toHaveLength(92);
  });

  it("tập id đúng bảng phonics-final, không trùng", () => {
    const ids = ALL_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(Object.keys(TABLE).sort());
  });

  it("mỗi câu: đáp án, 2 tranh còn lại, độ khó đúng bảng", () => {
    for (const [id, [answer, o1, o2, difficulty]] of Object.entries(TABLE)) {
      const it = item(id);
      expect(answerOf(it).en, id).toBe(answer);
      expect(new Set(distractorsOf(it)), id).toEqual(new Set([o1, o2]));
      expect(it.difficulty, id).toBe(difficulty);
      expect(it.step, id).toBe(id.includes("-f") ? "find" : "odd");
    }
  });
});

describe("Luyện âm: từng câu (C-6, REQ-2)", () => {
  it("mỗi câu 3 tranh khác nhau, đúng 1 đáp án", () => {
    for (const it of ALL_ITEMS) {
      expect(it.options, it.id).toHaveLength(3);
      expect(new Set(wordsIn(it)).size, it.id).toBe(3);
      expect(new Set(it.options.map((o) => o.id)).size, it.id).toBe(3);
      expect(it.options.filter((o) => o.id === it.correctOptionId), it.id).toHaveLength(1);
    }
  });

  it("Find: đúng 1 tranh có âm và là đáp án (từ của bài hoặc từ khác bài C-4); Odd: đúng 1 tranh không có âm và là đáp án", () => {
    for (const s of SETS) {
      const own = new Set(lessonsJson.find((l) => l.id === s.lessonId)!.words.map((w) => w.en));
      const cross = new Set(CROSS[s.lessonId]);
      for (const it of s.items) {
        const withSound = it.options.filter((o) => o.hasSound);
        const without = it.options.filter((o) => !o.hasSound);
        for (const o of withSound) expect(own.has(o.en) || cross.has(o.en), `${it.id} ${o.en}`).toBe(true);
        for (const o of without) {
          expect(own.has(o.en), `${it.id} ${o.en}`).toBe(false);
          expect(cross.has(o.en), `${it.id} ${o.en}`).toBe(false);
        }
        if (it.step === "find") {
          expect(withSound.map((o) => o.id), it.id).toEqual([it.correctOptionId]);
        } else {
          expect(without.map((o) => o.id), it.id).toEqual([it.correctOptionId]);
        }
      }
    }
  });

  it("nhiễu (tranh không có âm) không chứa chữ đích của Unit", () => {
    for (const src of PHONICS_SOURCES) {
      const s = getPhonicsSet(src.rule.lessonId)!;
      for (const it of s.items) {
        for (const o of it.options.filter((x) => !x.hasSound)) {
          for (const t of src.rule.targetLetters) {
            expect(o.en.toLowerCase().includes(t.toLowerCase()), `${it.id}: "${o.en}" chứa "${t}"`).toBe(false);
          }
        }
      }
    }
  });

  it("tranh/alt của Meet và mọi phương án khớp lessons.json; file SVG tồn tại", () => {
    const pictures = SETS.flatMap((s) => [...s.meet, ...s.items.flatMap((i) => i.options)]);
    for (const p of pictures) {
      const w = LESSON_WORD.get(p.en.toLowerCase());
      expect(w, `"${p.en}" không thuộc lessons.json`).toBeDefined();
      expect(p.asset, p.en).toBe(w!.asset);
      expect(p.alt, p.en).toBe(w!.alt);
      expect(p.alt.trim().length, p.en).toBeGreaterThan(0);
      expect(p.asset.startsWith("/illustrations/"), p.asset).toBe(true);
      expect(p.asset.endsWith(".svg"), p.asset).toBe(true);
      expect(assetExists(p.asset), p.asset).toBe(true);
    }
  });
});

describe("Luyện âm: văn bản, âm thanh, English-first (C-1, C-8, C-9, C-10, MG-01)", () => {
  it("mọi từ phát có mp3 trong manifest (normalizeText) và file mp3 tồn tại", () => {
    const missing: string[] = [];
    for (const s of SETS) {
      for (const text of spokenTextsOf(s)) {
        const key = normalizeText(text);
        const mp3 = manifest.byText[key];
        if (!mp3 || !existsSync(join(PUBLIC_DIR, mp3.replace(/^\//, "")))) missing.push(key);
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });

  it("văn bản phát chỉ là từ bài học, không âm/chữ đứng riêng; đề và giải thích không phát", () => {
    for (const s of SETS) {
      const texts = spokenTextsOf(s);
      const vocab = vocabularyOf(s);
      for (const t of texts) {
        expect(isBareSound(t, vocab), `${s.lessonId}: "${t}"`).toBe(false);
        expect(LESSON_WORD.has(t.toLowerCase()), `${s.lessonId}: "${t}"`).toBe(true);
      }
      for (const forbidden of [s.sound, DISPLAY[s.unit], `/${DISPLAY[s.unit]}/`, FIND_PROMPT_EN, ODD_PROMPT_EN]) {
        expect(texts, `${s.lessonId}: "${forbidden}"`).not.toContain(forbidden);
      }
    }
  });

  it("không có khóa *Vi ở bất kỳ mức nào của phonics.json", () => {
    const viKeys: string[] = [];
    const walk = (v: unknown, path: string) => {
      if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
      else if (v && typeof v === "object") {
        for (const [k, x] of Object.entries(v)) {
          if (/Vi$/.test(k)) viKeys.push(`${path}.${k}`);
          walk(x, `${path}.${k}`);
        }
      }
    };
    walk(phonicsJson, "phonics");
    expect(viKeys).toEqual([]);
  });

  it("đề Find/Odd đúng mẫu C-8", () => {
    expect(FIND_PROMPT_EN).toBe("Which picture has this sound?");
    expect(ODD_PROMPT_EN).toBe("Find the odd one out.");
    for (const it of ALL_ITEMS) {
      expect(it.promptEn, it.id).toBe(it.step === "find" ? FIND_PROMPT_EN : ODD_PROMPT_EN);
    }
    // C-8: đề Odd dùng câu đã có mp3.
    expect(manifest.byText[normalizeText(ODD_PROMPT_EN)]).toBeTruthy();
  });

  it("giải thích đúng mẫu C-9 với từ đáp án và chữ hiển thị của Unit", () => {
    for (const s of SETS) {
      const x = DISPLAY[s.unit];
      for (const it of s.items) {
        const w = answerOf(it).en;
        const expected =
          it.step === "find" ? `"${w}" has the "${x}" sound.` : `"${w}" does not have the "${x}" sound.`;
        expect(it.explanationEn, it.id).toBe(expected);
        expect(/^[\x20-\x7E]+$/.test(it.explanationEn), it.id).toBe(true);
      }
    }
  });
});

describe("Luyện âm: sửa nhiễu C-7 có hiệu lực", () => {
  // Từ có âm /k/ hoặc /s/ trong 49 từ bài học (U6 x = /ks/ không được dùng làm nhiễu Find).
  const K_OR_S = [
    "popcorn", "kite", "bike", "kitten", "sail", "sand", "sea", "question", "square", "quiz",
    "juice", "sliding", "cake", "grapes", "sister", "shirts", "shorts", "blanket", "pasta",
    "box", "fox", "ox",
  ];

  it("U6 Find: nhiễu đúng bảng Q-2, không có từ chứa /k/ hay /s/", () => {
    expect(new Set(distractorsOf(item("ph-u06-f1")))).toEqual(new Set(["road", "jam"]));
    expect(new Set(distractorsOf(item("ph-u06-f2")))).toEqual(new Set(["van", "road"]));
    expect(new Set(distractorsOf(item("ph-u06-f3")))).toEqual(new Set(["river", "rainbow"]));
    for (const it of set(6).items.filter((i) => i.step === "find")) {
      for (const w of distractorsOf(it)) {
        expect(K_OR_S, `${it.id}: "${w}"`).not.toContain(w);
        expect(/[cksxq]/.test(w), `${it.id}: "${w}"`).toBe(false);
      }
    }
  });

  it("U6 Odd giữ kitten, kite (không có lựa chọn sạch)", () => {
    expect(answerOf(item("ph-u06-o1")).en).toBe("kitten");
    expect(answerOf(item("ph-u06-o2")).en).toBe("kite");
  });

  it("ph-u14-f1 không có pasta (đổi thành box)", () => {
    expect(wordsIn(item("ph-u14-f1"))).not.toContain("pasta");
    expect(wordsIn(item("ph-u14-f1"))).toContain("box");
  });

  it("ph-u13-o1 không có box (đổi thành bike)", () => {
    expect(wordsIn(item("ph-u13-o1"))).not.toContain("box");
    expect(answerOf(item("ph-u13-o1")).en).toBe("bike");
  });

  it("U15 và U16 không dùng jam, jelly, juice ở bất kỳ tranh nào", () => {
    for (const unit of [15, 16]) {
      for (const it of set(unit).items) {
        for (const w of ["jam", "jelly", "juice"]) expect(wordsIn(it), `${it.id}: ${w}`).not.toContain(w);
      }
    }
  });
});

describe("Luyện âm: marks C-3 và U5 'qu' (C-2)", () => {
  it("popcorn tô 2 p, yo-yos tô 2 y, tent tô 2 t", () => {
    expect(marksOf(1, "popcorn")).toEqual([[0, 1], [2, 3]]);
    expect(marksOf(9, "yo-yos")).toEqual([[0, 1], [3, 4]]);
    expect(marksOf(16, "tent")).toEqual([[0, 1], [3, 4]]);
  });

  it("sliding/riding/driving chỉ tô i đầu (-ing không tô)", () => {
    expect(marksOf(11, "sliding")).toEqual([[2, 3]]);
    expect(marksOf(11, "riding")).toEqual([[1, 2]]);
    expect(marksOf(11, "driving")).toEqual([[2, 3]]);
  });

  it("mọi đoạn tô là chữ trong graphemes của Unit", () => {
    for (const src of PHONICS_SOURCES) {
      const s = getPhonicsSet(src.rule.lessonId)!;
      for (const m of s.meet) {
        expect(m.marks.length, `${s.lessonId} ${m.en}`).toBeGreaterThan(0);
        for (const { start, end } of m.marks) {
          expect(src.rule.graphemes, `${m.en}[${start},${end})`).toContain(m.en.slice(start, end).toLowerCase());
        }
      }
    }
  });

  it("U5: hiển thị và tô 'qu' (Lesson.phonics vẫn là 'q')", () => {
    const u5 = set(5);
    expect(u5.sound).toBe(lessonsJson.find((l) => l.unit === 5)!.phonics);
    expect(u5.titleEn).toBe("Sound qu");
    const rule = RULES.find((r) => r.unit === 5)!;
    expect(rule.graphemes).toEqual(["qu"]);
    expect(PHONICS_SOURCES.find((s) => s.rule.unit === 5)!.display).toBe("qu");
    for (const m of u5.meet) {
      for (const { start, end } of m.marks) expect(m.en.slice(start, end), m.en).toBe("qu");
    }
    for (const it of u5.items) expect(it.explanationEn, it.id).toContain('"qu" sound');
  });
});

describe("Luyện âm: tách khỏi dữ liệu cũ (REQ-6, REQ-9)", () => {
  it("ALL_QUESTIONS, LESSON_QUESTIONS không có id 'ph-'", () => {
    expect(ALL_QUESTIONS.filter((q) => q.id.startsWith("ph-")).map((q) => q.id)).toEqual([]);
    expect(LESSON_QUESTIONS.filter((q) => q.id.startsWith("ph-")).map((q) => q.id)).toEqual([]);
  });

  it("examPool() và nguồn Góc chơi không có câu phonics", () => {
    expect(examPool().filter((q) => q.id.startsWith("ph-"))).toEqual([]);
    const phIds = new Set(ALL_ITEMS.map((i) => i.id));
    for (const ref of GAME_SENTENCE_REFS) {
      expect(ref.sourceQuestionId.startsWith("ph-"), ref.sourceQuestionId).toBe(false);
      expect(phIds.has(buildSentenceSource(ref).sourceQuestionId)).toBe(false);
    }
    // Pool từ Góc chơi vẫn chỉ là từ của lessons.json (không thêm tranh phonics).
    const pool = LESSON_IDS_IN_ORDER.flatMap((id) => wordsOf(id).map((w) => w.en));
    expect(pool).toEqual(lessonsJson.flatMap((l) => l.words.map((w) => w.en)));
    for (const r of [...ROUNDS, ...LESSON_ROUNDS]) {
      for (const id of r.questionIds) expect(id.startsWith("ph-"), `${r.id}: ${id}`).toBe(false);
    }
  });

  it("validateBank(ALL_QUESTIONS, [...ROUNDS, ...LESSON_ROUNDS]) vẫn hợp lệ", () => {
    const res = validateBank(ALL_QUESTIONS, [...ROUNDS, ...LESSON_ROUNDS], {
      lessons: LESSONS,
      assetExists: (a) => existsSync(join(PUBLIC_DIR, a)),
    });
    expect(res.errors).toEqual([]);
    expect(res.ok).toBe(true);
  });

  // CR-01: ghim commit gốc của run (baseSha trong workspace.json), không dùng ref `main`
  // (CI checkout depth 1 không có nhánh main; sau merge sẽ chỉ so với chính nó).
  // Không đọc được commit (clone nông) thì bỏ qua có lý do, như legacy-questions-unchanged.
  const BASE = "d6134e0";
  const gitShowBase = (rel: string): string | null => {
    try {
      return execFileSync("git", ["show", `${BASE}:${rel}`], {
        cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"],
      });
    } catch {
      return null;
    }
  };
  const baseReadable = gitShowBase("src/data/questions.json") !== null;
  it.skipIf(!baseReadable)(`dữ liệu bài học cũ giống hệt commit ${BASE} (bỏ qua nếu không đọc được commit)`, () => {
    const files = [
      "questions", "rounds", "lessons", "lesson-questions", "lesson-rounds",
      "odd-questions", "mock-exam", "game-sentences",
    ];
    for (const f of files) {
      const rel = `src/data/${f}.json`;
      const onBase = gitShowBase(rel);
      expect(onBase, `${rel} không có ở ${BASE}`).not.toBeNull();
      expect(readText(rel) === onBase, `${rel} khác ${BASE}`).toBe(true);
    }
  });
});
