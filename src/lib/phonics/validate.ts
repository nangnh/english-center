// Kiểm dữ liệu Luyện âm (REQ-3, REQ-8). Logic thuần, không import src/data:
// bộ âm, bài học, quy tắc Unit và hàm kiểm asset đều là tham số.
// Các con số còn chờ GATE-CONTENT (số tranh C-6, số câu C-5, phạm vi từ C-7)
// là tùy chọn; khi chưa truyền thì không ép.

import type { Lesson } from "@/types";
import type { PhonicsSet, PhonicsUnitRule } from "@/types/phonics";
import type { ValidationResult } from "../validation";
import { isSafeDistractor } from "./distractors";
import { marksMatchPosition, validateMarks } from "./marks";
import { isBareSound, spokenTextsOf } from "./spoken";

export interface PhonicsValidateOptions {
  /**
   * Phạm vi từ được dùng (C-7, CHỜ GATE-CONTENT). Mặc định: mọi từ của
   * `lessons` (49 từ bài học có tranh và mp3).
   */
  allowedWords?: readonly string[];
  /** Số tranh mỗi câu (C-6, CHỜ GATE-CONTENT; đề xuất 3). Không truyền thì chỉ cần ≥ 2. */
  optionsPerItem?: number;
  /** Số câu Find/Odd mỗi bộ (C-5, CHỜ GATE-CONTENT). Không truyền thì không ép. */
  expectedCounts?: (set: PhonicsSet) => { find: number; odd: number } | undefined;
  /** Đọc to đề bài (C-10, CHỜ GATE-CONTENT); dùng khi kiểm văn bản phát. */
  readPrompts?: boolean;
  /**
   * C-4 (Q-1): từ khác bài vừa có chữ đích vừa có âm đích, theo lessonId. Tranh
   * `hasSound` không thuộc bài chỉ hợp lệ khi từ nằm trong danh sách của bài, chứa
   * một chữ trong `rule.graphemes`. Không truyền thì
   * mọi tranh có âm phải là từ của bài (hành vi cũ).
   */
  crossLessonWords?: Readonly<Record<string, readonly string[]>>;
}

/** Chỉ ký tự ASCII in được: chặn tiếng Việt, ngoặc cong, ký tự lỗi. */
const ASCII_PRINTABLE = /^[\x20-\x7E]+$/;
const ITEM_ID_RE = /^ph-u(\d{2})-([fo])(\d+)$/;
const STARTS_WITH_RE = /\b(?:starts?|begins?) with\b/i;
const ENDS_WITH_RE = /\bends? with\b/i;

/** English-first: không trường nào kết thúc bằng `Vi` (promptVi, explanationVi, titleVi…). */
function viKeysOf(value: unknown): string[] {
  if (value === null || typeof value !== "object") return [];
  return Object.keys(value).filter((k) => k.endsWith("Vi"));
}

function englishText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && ASCII_PRINTABLE.test(value);
}

/**
 * Kiểm toàn bộ bộ âm. Trả { ok, errors } như validateBank.
 * `assetExists(path)` do nơi gọi cung cấp (test đọc public/, generator kiểm file).
 */
export function validatePhonicsSets(
  sets: readonly PhonicsSet[],
  lessons: readonly Lesson[],
  rules: readonly PhonicsUnitRule[],
  assetExists: (assetPath: string) => boolean,
  options: PhonicsValidateOptions = {}
): ValidationResult {
  const errors: string[] = [];
  const lessonById = new Map(lessons.map((l) => [l.id, l]));
  const ruleByLesson = new Map(rules.map((r) => [r.lessonId, r]));
  const lessonWord = new Map(
    lessons.flatMap((l) => l.words.map((w) => [w.en.toLowerCase(), w] as const))
  );
  const allowed = new Set(
    (options.allowedWords ?? lessons.flatMap((l) => l.words.map((w) => w.en))).map((w) =>
      w.toLowerCase()
    )
  );
  const vocabulary = new Set(lessonWord.keys());
  const seenLessons = new Set<string>();
  const seenItemIds = new Set<string>();

  const checkPicture = (where: string, en: string, asset: string, alt: string) => {
    const key = en.toLowerCase();
    if (!englishText(en)) errors.push(`${where}: en phải là chữ tiếng Anh ASCII`);
    if (!allowed.has(key)) errors.push(`${where}: "${en}" ngoài phạm vi từ đã duyệt`);
    if (!englishText(alt)) errors.push(`${where}: alt tiếng Anh rỗng hoặc không phải ASCII`);
    if (typeof asset !== "string" || !asset.startsWith("/illustrations/")) {
      errors.push(`${where}: asset phải nằm trong /illustrations/`);
    } else if (!assetExists(asset)) {
      errors.push(`${where}: asset không tồn tại (${asset})`);
    }
    const src = lessonWord.get(key);
    if (src && (src.asset !== asset || src.alt !== alt)) {
      errors.push(`${where}: asset/alt của "${en}" khác lessons.json`);
    }
  };

  for (const set of sets) {
    const where = `phonics ${set.lessonId}`;
    if (seenLessons.has(set.lessonId)) errors.push(`${where}: lessonId trùng`);
    seenLessons.add(set.lessonId);

    const lesson = lessonById.get(set.lessonId);
    if (!lesson) {
      errors.push(`${where}: lessonId không có trong lessons.json`);
      continue;
    }
    if (set.unit !== lesson.unit) errors.push(`${where}: unit ${set.unit} khác bài (${lesson.unit})`);
    if (set.sound !== lesson.phonics) {
      errors.push(`${where}: sound "${set.sound}" khác Lesson.phonics "${lesson.phonics}"`);
    }
    if (!englishText(set.titleEn)) errors.push(`${where}: titleEn rỗng hoặc không phải ASCII`);
    for (const k of viKeysOf(set)) errors.push(`${where}: có trường tiếng Việt "${k}" (English-first)`);

    const rule = ruleByLesson.get(set.lessonId);
    if (!rule) {
      errors.push(`${where}: thiếu quy tắc âm của Unit`);
      continue;
    }
    if (rule.unit !== lesson.unit || rule.sound !== lesson.phonics) {
      errors.push(`${where}: quy tắc âm lệch unit/sound của bài`);
    }

    const unitWords = new Set(lesson.words.map((w) => w.en.toLowerCase()));
    const crossWords = new Set(
      (options.crossLessonWords?.[set.lessonId] ?? []).map((w) => w.toLowerCase())
    );
    // Không so với rule.excludedWords: bảng này gộp cả cột "chứa chữ đích" (T-1 cột 1),
    // nơi mọi từ khác bài đều có mặt, nên danh sách Q-1 đã duyệt là căn cứ.
    const isAllowedCrossWord = (key: string) =>
      crossWords.has(key) &&
      rule.graphemes.some((g) => g.length > 0 && key.includes(g.toLowerCase()));
    const positionByWord = new Map<string, string>();

    if (set.meet.length === 0) errors.push(`${where}: Meet không có từ`);
    const meetSeen = new Set<string>();
    set.meet.forEach((w, i) => {
      const at = `${where} meet[${i}]`;
      const key = w.en.toLowerCase();
      if (meetSeen.has(key)) errors.push(`${at}: từ "${w.en}" trùng`);
      meetSeen.add(key);
      if (!unitWords.has(key)) errors.push(`${at}: "${w.en}" không phải từ của bài`);
      checkPicture(at, w.en, w.asset, w.alt);
      validateMarks(w.en, w.marks, rule.graphemes).forEach((e) => errors.push(`${at}: ${e}`));
      if (!marksMatchPosition(w.en, w.marks, w.position)) {
        errors.push(`${at}: marks không khớp vị trí "${w.position}"`);
      }
      positionByWord.set(key, w.position);
    });

    let findCount = 0;
    let oddCount = 0;
    set.items.forEach((item, i) => {
      const at = `${where} item[${i}] ${item.id}`;
      if (seenItemIds.has(item.id)) errors.push(`${at}: id trùng`);
      for (const k of viKeysOf(item)) errors.push(`${at}: có trường tiếng Việt "${k}" (English-first)`);
      seenItemIds.add(item.id);

      const m = ITEM_ID_RE.exec(item.id);
      if (!m) {
        errors.push(`${at}: id phải dạng ph-uNN-f1 / ph-uNN-o1`);
      } else {
        if (Number(m[1]) !== lesson.unit) errors.push(`${at}: số Unit trong id khác bài`);
        const expectedLetter = item.step === "find" ? "f" : "o";
        if (m[2] !== expectedLetter) errors.push(`${at}: tiền tố id không khớp step`);
      }
      if (item.step === "find") findCount += 1;
      else if (item.step === "odd") oddCount += 1;
      else errors.push(`${at}: step phải là find hoặc odd`);

      if (!englishText(item.promptEn)) errors.push(`${at}: promptEn rỗng hoặc không phải ASCII`);
      if (!englishText(item.explanationEn)) {
        errors.push(`${at}: explanationEn rỗng hoặc không phải ASCII`);
      }
      if (![1, 2, 3].includes(item.difficulty)) errors.push(`${at}: difficulty phải 1–3`);

      const opts = item.options;
      if (options.optionsPerItem !== undefined && opts.length !== options.optionsPerItem) {
        errors.push(`${at}: cần ${options.optionsPerItem} tranh, có ${opts.length}`);
      } else if (opts.length < 2) {
        errors.push(`${at}: cần ít nhất 2 tranh`);
      }
      const ids = new Set<string>();
      const words = new Set<string>();
      opts.forEach((o, j) => {
        const oat = `${at} option[${j}]`;
        for (const k of viKeysOf(o)) errors.push(`${oat}: có trường tiếng Việt "${k}" (English-first)`);
        if (ids.has(o.id)) errors.push(`${oat}: id phương án trùng`);
        ids.add(o.id);
        const key = o.en.toLowerCase();
        if (words.has(key)) errors.push(`${oat}: từ "${o.en}" trùng trong câu`);
        words.add(key);
        checkPicture(oat, o.en, o.asset, o.alt);
        if (o.hasSound) {
          if (!unitWords.has(key) && !isAllowedCrossWord(key)) {
            errors.push(`${oat}: "${o.en}" có âm nhưng không phải từ của bài`);
          }
        } else {
          if (unitWords.has(key)) errors.push(`${oat}: "${o.en}" là từ của bài nhưng ghi không có âm`);
          if (!isSafeDistractor(o.en, rule)) {
            errors.push(`${oat}: nhiễu "${o.en}" không an toàn (chữ đích hoặc bảng loại trừ)`);
          }
        }
      });

      const correct = opts.filter((o) => o.id === item.correctOptionId);
      if (correct.length !== 1) {
        errors.push(`${at}: correctOptionId phải khớp đúng một phương án`);
      }
      const withSound = opts.filter((o) => o.hasSound);
      const withoutSound = opts.filter((o) => !o.hasSound);
      if (item.step === "find") {
        if (withSound.length !== 1) errors.push(`${at}: Find cần đúng 1 tranh có âm`);
        else if (withSound[0].id !== item.correctOptionId) {
          errors.push(`${at}: đáp án Find phải là tranh có âm`);
        }
      } else if (item.step === "odd") {
        if (withoutSound.length !== 1) errors.push(`${at}: Odd one out cần đúng 1 tranh không có âm`);
        else if (withoutSound[0].id !== item.correctOptionId) {
          errors.push(`${at}: đáp án Odd one out phải là tranh không có âm`);
        }
      }

      // Câu "starts/ends with" (C-4 đề xuất không dùng) không được trái bảng vị trí.
      const texts = `${item.promptEn} ${item.explanationEn}`;
      const claimsStart = STARTS_WITH_RE.test(texts);
      const claimsEnd = ENDS_WITH_RE.test(texts);
      if (claimsStart || claimsEnd) {
        for (const o of withSound) {
          const pos = positionByWord.get(o.en.toLowerCase());
          const okStart = pos === "start" || pos === "start-end";
          const okEnd = pos === "end" || pos === "start-end";
          if ((claimsStart && !okStart) || (claimsEnd && !okEnd)) {
            errors.push(`${at}: câu "starts/ends with" trái vị trí âm của "${o.en}"`);
          }
        }
      }
    });

    const expected = options.expectedCounts?.(set);
    if (expected) {
      if (findCount !== expected.find) {
        errors.push(`${where}: cần ${expected.find} câu Find, có ${findCount}`);
      }
      if (oddCount !== expected.odd) {
        errors.push(`${where}: cần ${expected.odd} câu Odd one out, có ${oddCount}`);
      }
    }

    // MG-01 / C-1 = C: không văn bản phát nào là chữ/âm đứng riêng.
    for (const text of spokenTextsOf(set, { readPrompts: options.readPrompts })) {
      if (isBareSound(text, vocabulary)) {
        errors.push(`${where}: văn bản phát "${text}" là âm/chữ đứng riêng`);
      }
    }
  }

  return { ok: errors.length === 0, errors };
}
