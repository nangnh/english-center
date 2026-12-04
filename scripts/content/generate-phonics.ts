// Sinh src/data/phonics.json từ scripts/content/phonics-source.ts (bảng đã duyệt ở
// GATE-CONTENT, run 2026-12-04-phonics-practice, T-11). Không đụng JSON dữ liệu khác.
//
// Chạy: npx tsx scripts/content/generate-phonics.ts [--dry-run]
//   --dry-run : in JSON ra stdout, không ghi file.
// Dừng (exit 1) nếu: thiếu sourceRef; từ ngoài 49 từ bài học; asset không tồn tại;
// validatePhonicsSets báo lỗi; hoặc kiểm riêng của C-4/C-5 sai.
// asset/alt chép từ src/data/lessons.json. Thứ tự tranh xáo ổn định theo id câu
// (UI hiển thị theo thứ tự dữ liệu), nên chạy lại luôn ra cùng một file.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Lesson } from "../../src/types/index.js";
import type {
  PhonicsItem,
  PhonicsMeetWord,
  PhonicsOption,
  PhonicsSet,
  PhonicsUnitRule,
} from "../../src/types/phonics.js";
import { validatePhonicsSets } from "../../src/lib/phonics/validate.js";
import { stableShuffle } from "../../src/lib/shuffle.js";
import {
  FIND_PROMPT_EN,
  ODD_PROMPT_EN,
  PHONICS_SOURCES,
  findExplanationEn,
  oddExplanationEn,
  titleEn,
} from "./phonics-source.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..", "..");
const OUT_FILE = join(ROOT, "src", "data", "phonics.json");
const LESSONS_FILE = join(ROOT, "src", "data", "lessons.json");
const PUBLIC_DIR = join(ROOT, "public");

export function loadLessons(): Lesson[] {
  return JSON.parse(readFileSync(LESSONS_FILE, "utf8")) as Lesson[];
}

export function assetExists(assetPath: string): boolean {
  return existsSync(join(PUBLIC_DIR, assetPath.replace(/^\//, "")));
}

export const PHONICS_RULES: PhonicsUnitRule[] = PHONICS_SOURCES.map((s) => s.rule);

function slug(word: string): string {
  return word.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

/** Dựng 16 bộ âm từ bảng nguồn. Ném lỗi khi từ không thuộc 49 từ bài học. */
export function buildPhonicsSets(lessons: readonly Lesson[] = loadLessons()): PhonicsSet[] {
  const lessonById = new Map(lessons.map((l) => [l.id, l]));
  const wordByEn = new Map(lessons.flatMap((l) => l.words.map((w) => [w.en.toLowerCase(), w] as const)));
  const picture = (en: string) => {
    const w = wordByEn.get(en.toLowerCase());
    if (!w) throw new Error(`"${en}" không thuộc 49 từ của lessons.json`);
    return { en: w.en, asset: w.asset, alt: w.alt };
  };

  return PHONICS_SOURCES.map((src) => {
    const lesson = lessonById.get(src.rule.lessonId);
    if (!lesson) throw new Error(`${src.rule.lessonId} không có trong lessons.json`);
    const unitWords = new Set(lesson.words.map((w) => w.en.toLowerCase()));
    const cross = new Set(src.crossLessonWords.map((w) => w.toLowerCase()));
    const hasSound = (en: string) => unitWords.has(en.toLowerCase()) || cross.has(en.toLowerCase());

    const meet: PhonicsMeetWord[] = src.meet.map((m) => ({
      ...picture(m.en),
      marks: m.marks.map(([start, end]) => ({ start, end })),
      position: m.position,
    }));

    const items: PhonicsItem[] = src.items.map((it) => {
      const words = [it.answer, ...it.others];
      const options: PhonicsOption[] = words.map((en) => ({
        id: `${it.id}-${slug(en)}`,
        ...picture(en),
        hasSound: hasSound(en),
      }));
      return {
        id: it.id,
        step: it.step,
        promptEn: it.step === "find" ? FIND_PROMPT_EN : ODD_PROMPT_EN,
        explanationEn:
          it.step === "find"
            ? findExplanationEn(it.answer, src.display)
            : oddExplanationEn(it.answer, src.display),
        options: stableShuffle(options, it.id),
        correctOptionId: `${it.id}-${slug(it.answer)}`,
        difficulty: it.difficulty,
      };
    });

    return {
      lessonId: lesson.id,
      unit: lesson.unit,
      sound: lesson.phonics,
      titleEn: titleEn(src.display),
      meet,
      items,
    };
  });
}

/**
 * Kiểm riêng các quyết định C-4/C-5 mà validatePhonicsSets không biết:
 * từ khác bài phải có chữ đích và nằm trong danh sách Q-1; mỗi từ của bài là đáp án
 * Find đúng một lần; số câu Find = số từ (+1 khi có từ khác bài), Odd = 2.
 */
export function checkDecisions(lessons: readonly Lesson[]): string[] {
  const errors: string[] = [];
  const lessonById = new Map(lessons.map((l) => [l.id, l]));
  for (const src of PHONICS_SOURCES) {
    const where = `phonics-source ${src.rule.lessonId}`;
    if (!src.sourceRef.trim()) errors.push(`${where}: thiếu sourceRef`);
    const lesson = lessonById.get(src.rule.lessonId);
    if (!lesson) continue;
    const unitWords = lesson.words.map((w) => w.en.toLowerCase());
    for (const c of src.crossLessonWords) {
      const w = c.toLowerCase();
      if (unitWords.includes(w)) errors.push(`${where}: "${c}" là từ của bài, không phải từ khác bài`);
      if (!src.rule.graphemes.some((g) => w.includes(g.toLowerCase()))) {
        errors.push(`${where}: từ khác bài "${c}" không có chữ đích`);
      }
    }
    const cross = new Set(src.crossLessonWords.map((w) => w.toLowerCase()));
    const finds = src.items.filter((i) => i.step === "find");
    const odds = src.items.filter((i) => i.step === "odd");
    const expectFind = unitWords.length + (cross.size > 0 ? 1 : 0);
    if (finds.length !== expectFind) errors.push(`${where}: cần ${expectFind} câu Find, có ${finds.length}`);
    if (odds.length !== 2) errors.push(`${where}: cần 2 câu Odd one out, có ${odds.length}`);
    for (const w of unitWords) {
      const n = finds.filter((f) => f.answer.toLowerCase() === w).length;
      if (n !== 1) errors.push(`${where}: "${w}" phải là đáp án Find đúng một lần (có ${n})`);
    }
    if (cross.size > 0) {
      const crossFinds = finds.filter((f) => cross.has(f.answer.toLowerCase()));
      if (crossFinds.length !== 1) errors.push(`${where}: cần đúng 1 câu Find có đáp án là từ khác bài (C-4)`);
    }
    // C-4: Odd trộn (1 từ của bài + 1 từ khác bài + 1 không có âm) khi bài có ≥ 2 từ khác bài.
    if (cross.size >= 2) {
      for (const o of odds) {
        const own = o.others.filter((w) => unitWords.includes(w.toLowerCase())).length;
        const other = o.others.filter((w) => cross.has(w.toLowerCase())).length;
        if (own !== 1 || other !== 1) errors.push(`${where} ${o.id}: Odd phải trộn 1 từ của bài + 1 từ khác bài`);
      }
    }
  }
  return errors;
}

export function validateGenerated(sets: readonly PhonicsSet[], lessons: readonly Lesson[]): string[] {
  const result = validatePhonicsSets(sets, lessons, PHONICS_RULES, assetExists, {
    allowedWords: lessons.flatMap((l) => l.words.map((w) => w.en)),
    optionsPerItem: 3,
    crossLessonWords: Object.fromEntries(
      PHONICS_SOURCES.map((s) => [s.rule.lessonId, s.crossLessonWords])
    ),
  });
  return [...checkDecisions(lessons), ...result.errors];
}

function main(): void {
  const dryRun = process.argv.includes("--dry-run");
  const lessons = loadLessons();
  const sets = buildPhonicsSets(lessons);
  const errors = validateGenerated(sets, lessons);
  if (errors.length > 0) {
    console.error(`generate-phonics: ${errors.length} lỗi, không ghi file.`);
    errors.forEach((e) => console.error(`  - ${e}`));
    process.exit(1);
  }
  const json = `${JSON.stringify(sets, null, 2)}\n`;
  const count = sets.reduce((n, s) => n + s.items.length, 0);
  if (dryRun) {
    process.stdout.write(json);
    return;
  }
  writeFileSync(OUT_FILE, json);
  console.log(`generate-phonics: ghi ${sets.length} bộ, ${count} câu vào src/data/phonics.json`);
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) main();
