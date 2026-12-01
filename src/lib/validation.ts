// Kiểm tra tính hợp lệ của ngân hàng câu hỏi và các vòng (R2).
// Logic thuần, không phụ thuộc React.

import type {
  Difficulty,
  Lesson,
  Question,
  QuestionKind,
  Round,
  Topic,
} from "@/types";
import { ALL_QUESTION_KINDS, QUESTION_KINDS, TOPICS } from "@/types";
import {
  LISTEN_SPELL_ANSWER_RE,
  countWholeWord,
  findTargetIndex,
  forbiddenSourceMatch,
  splitSentence,
} from "./listenSpell";

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

function isTopic(value: unknown): value is Topic {
  return typeof value === "string" && ((TOPICS as string[]).includes(value) || value === "lessons");
}

function isKind(value: unknown): value is QuestionKind {
  return (
    typeof value === "string" && (ALL_QUESTION_KINDS as string[]).includes(value)
  );
}

function isDifficulty(value: unknown): value is Difficulty {
  return value === 1 || value === 2 || value === 3;
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

const VIET_CHARS =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

/** hintAsset (tùy chọn) phải đi kèm hintAlt tiếng Anh; ngược lại cũng vậy. */
function validateHint(
  q: { hintAsset?: string; hintAlt?: string },
  where: string
): string[] {
  const errors: string[] = [];
  if (q.hintAsset === undefined && q.hintAlt === undefined) return errors;
  if (!nonEmptyString(q.hintAsset))
    errors.push(`${where}: hintAlt cần đi kèm hintAsset hợp lệ.`);
  if (!nonEmptyString(q.hintAlt))
    errors.push(`${where}: hintAsset thiếu hintAlt truy cập.`);
  else if (VIET_CHARS.test(q.hintAlt))
    errors.push(`${where}: hintAlt phải là tiếng Anh, không chứa tiếng Việt.`);
  return errors;
}

/** Kiểm tra một câu hỏi đơn lẻ. Trả về danh sách lỗi (rỗng = hợp lệ). */
export function validateQuestion(q: Question): string[] {
  const errors: string[] = [];
  const where = `Câu "${q?.id ?? "(thiếu id)"}"`;

  if (!nonEmptyString(q.id)) errors.push(`${where}: thiếu id.`);
  if (!isTopic(q.topic)) errors.push(`${where}: topic không hợp lệ.`);
  if (!isKind(q.kind)) errors.push(`${where}: kind không hợp lệ.`);
  if (!isDifficulty(q.difficulty))
    errors.push(`${where}: difficulty phải 1–3.`);
  if (!nonEmptyString(q.promptVi) && !nonEmptyString(q.promptEn))
    errors.push(`${where}: thiếu promptVi hoặc promptEn.`);
  if (!nonEmptyString(q.explanationVi) && !nonEmptyString(q.explanationEn))
    errors.push(`${where}: thiếu explanationVi hoặc explanationEn.`);
  if (q.lessonId !== undefined && !nonEmptyString(q.lessonId))
    errors.push(`${where}: lessonId rỗng.`);
  if ((q.kind === "choice" || q.kind === "fill") && q.promptImage !== undefined) {
    if (!nonEmptyString(q.promptImage.asset))
      errors.push(`${where}: tranh đề bài thiếu asset SVG.`);
    if (!nonEmptyString(q.promptImage.alt))
      errors.push(`${where}: tranh đề bài thiếu alt truy cập.`);
  }

  switch (q.kind) {
    case "choice":
    case "listening-choice": {
      if (q.kind === "choice" && !nonEmptyString(q.questionEn))
        errors.push(`${where}: thiếu questionEn.`);
      if (q.kind === "listening-choice") {
        if (!nonEmptyString(q.speechTextEn))
          errors.push(`${where}: thiếu speechTextEn.`);
        if (
          !q.readingFallback ||
          (!nonEmptyString(q.readingFallback.promptVi) &&
            !nonEmptyString(q.readingFallback.promptEn)) ||
          !nonEmptyString(q.readingFallback.questionEn)
        )
          errors.push(`${where}: thiếu readingFallback đầy đủ.`);
      }
      const opts = q.options ?? [];
      if (opts.length < 2)
        errors.push(`${where}: cần ít nhất 2 lựa chọn.`);
      const optIds = new Set<string>();
      for (const o of opts) {
        if (!nonEmptyString(o.id)) errors.push(`${where}: option thiếu id.`);
        if (!nonEmptyString(o.textEn))
          errors.push(`${where}: option "${o.id}" thiếu textEn.`);
        if (optIds.has(o.id))
          errors.push(`${where}: trùng option id "${o.id}".`);
        optIds.add(o.id);
      }
      if (!optIds.has(q.correctOptionId))
        errors.push(`${where}: correctOptionId không nằm trong options.`);
      break;
    }
    case "picture-choice": {
      const opts = q.options ?? [];
      if (opts.length < 2)
        errors.push(`${where}: cần ít nhất 2 lựa chọn tranh.`);
      const optIds = new Set<string>();
      for (const o of opts) {
        if (!nonEmptyString(o.id)) errors.push(`${where}: tranh thiếu id.`);
        if (!nonEmptyString(o.asset))
          errors.push(`${where}: tranh "${o.id}" thiếu asset SVG.`);
        if (!nonEmptyString(o.alt))
          errors.push(`${where}: tranh "${o.id}" thiếu alt truy cập.`);
        if (optIds.has(o.id))
          errors.push(`${where}: trùng id tranh "${o.id}".`);
        optIds.add(o.id);
      }
      if (!optIds.has(q.correctOptionId))
        errors.push(`${where}: correctOptionId không nằm trong tranh.`);
      break;
    }
    case "matching": {
      const pairs = q.pairs ?? [];
      if (pairs.length !== 3)
        errors.push(`${where}: nối cặp phải có đúng 3 cặp.`);
      const pairIds = new Set<string>();
      for (const p of pairs) {
        if (!nonEmptyString(p.id)) errors.push(`${where}: cặp thiếu id.`);
        if (!nonEmptyString(p.leftEn))
          errors.push(`${where}: cặp "${p.id}" thiếu leftEn.`);
        const hasVi = nonEmptyString(p.rightVi);
        const hasAsset = nonEmptyString(p.rightAsset);
        if (!hasVi && !hasAsset)
          errors.push(`${where}: cặp "${p.id}" thiếu rightVi hoặc rightAsset.`);
        if (hasAsset && !nonEmptyString(p.rightAlt))
          errors.push(`${where}: cặp "${p.id}" thiếu rightAlt truy cập.`);
        if (pairIds.has(p.id))
          errors.push(`${where}: trùng id cặp "${p.id}".`);
        pairIds.add(p.id);
      }
      break;
    }
    case "fill": {
      if (!nonEmptyString(q.questionEn))
        errors.push(`${where}: thiếu questionEn.`);
      const answers = q.acceptedAnswers ?? [];
      if (answers.length < 1)
        errors.push(`${where}: cần ít nhất 1 đáp án chấp nhận.`);
      for (const a of answers) {
        if (!nonEmptyString(a))
          errors.push(`${where}: acceptedAnswers có mục rỗng.`);
      }
      break;
    }
    case "spell-fill": {
      if (!nonEmptyString(q.answerEn))
        errors.push(`${where}: thiếu answerEn.`);
      const blanks = q.blankIndexes ?? [];
      if (blanks.length < 1)
        errors.push(`${where}: cần ít nhất 1 vị trí khuyết.`);
      for (const idx of blanks) {
        if (
          !Number.isInteger(idx) ||
          idx < 0 ||
          idx >= (q.answerEn?.length ?? 0)
        )
          errors.push(`${where}: blankIndex ${idx} ngoài phạm vi answerEn.`);
      }
      if (new Set(blanks).size !== blanks.length)
        errors.push(`${where}: blankIndexes bị lặp.`);
      // Không khuyết toàn bộ chữ (còn gợi ý tối thiểu 1 chữ) khi từ > 1 ký tự.
      if ((q.answerEn?.length ?? 0) > 1 && blanks.length >= q.answerEn.length)
        errors.push(`${where}: không nên khuyết toàn bộ chữ cái.`);
      errors.push(...validateHint(q, where));
      break;
    }
    case "unscramble": {
      if (!nonEmptyString(q.answerEn))
        errors.push(`${where}: thiếu answerEn.`);
      if ((q.answerEn?.length ?? 0) < 2)
        errors.push(`${where}: answerEn cần ít nhất 2 chữ cái để xáo trộn.`);
      errors.push(...validateHint(q, where));
      break;
    }
    case "odd-one-out": {
      if (!nonEmptyString(q.questionEn))
        errors.push(`${where}: thiếu questionEn.`);
      const opts = q.options ?? [];
      if (opts.length < 3)
        errors.push(`${where}: tìm từ khác loại cần ít nhất 3 lựa chọn.`);
      const optIds = new Set<string>();
      const texts = new Set<string>();
      for (const o of opts) {
        if (!nonEmptyString(o.id)) errors.push(`${where}: option thiếu id.`);
        if (!nonEmptyString(o.textEn))
          errors.push(`${where}: option "${o.id}" thiếu textEn.`);
        if (!nonEmptyString(o.group))
          errors.push(`${where}: option "${o.id}" thiếu group.`);
        if (optIds.has(o.id))
          errors.push(`${where}: trùng option id "${o.id}".`);
        if (o.asset !== undefined || o.alt !== undefined) {
          if (!nonEmptyString(o.asset) || !nonEmptyString(o.alt))
            errors.push(`${where}: option "${o.id}" có asset thì phải có alt (và ngược lại).`);
          else if (VIET_CHARS.test(o.alt))
            errors.push(`${where}: option "${o.id}" alt phải là tiếng Anh.`);
        }
        const t = (o.textEn ?? "").trim().toLowerCase();
        if (texts.has(t)) errors.push(`${where}: trùng từ "${o.textEn}".`);
        optIds.add(o.id);
        texts.add(t);
      }
      const correct = opts.filter((o) => o.id === q.correctOptionId);
      if (correct.length !== 1) {
        errors.push(
          `${where}: phải có đúng 1 đáp án đúng (hiện ${correct.length}).`
        );
      } else {
        const others = opts.filter((o) => o.id !== q.correctOptionId);
        const groups = new Set(others.map((o) => o.group));
        if (groups.size > 1)
          errors.push(`${where}: các từ nhiễu không cùng một nhóm.`);
        if (others.some((o) => o.group === correct[0].group))
          errors.push(
            `${where}: có từ nhiễu cùng nhóm với đáp án, có thể có nhiều hơn 1 đáp án đúng.`
          );
      }
      break;
    }
    case "sentence-builder": {
      if (!nonEmptyString(q.promptEn))
        errors.push(`${where}: sắp xếp từ thành câu cần promptEn.`);
      if (!nonEmptyString(q.explanationEn))
        errors.push(`${where}: sắp xếp từ thành câu cần explanationEn.`);
      if (q.promptVi !== undefined)
        errors.push(`${where}: sắp xếp từ thành câu không dùng promptVi.`);
      if (q.explanationVi !== undefined)
        errors.push(`${where}: sắp xếp từ thành câu không dùng explanationVi.`);
      if (!nonEmptyString(q.lessonId))
        errors.push(`${where}: sắp xếp từ thành câu cần lessonId.`);
      if (
        q.endPunctuation !== "." &&
        q.endPunctuation !== "?" &&
        q.endPunctuation !== "!"
      )
        errors.push(`${where}: endPunctuation phải là ".", "?" hoặc "!".`);
      const words: unknown[] = Array.isArray(q.words) ? q.words : [];
      if (words.length < 2)
        errors.push(`${where}: cần ít nhất 2 thẻ từ.`);
      words.forEach((w, i) => {
        if (!nonEmptyString(w)) {
          errors.push(`${where}: thẻ từ ${i} rỗng.`);
          return;
        }
        if (/\s/.test(w))
          errors.push(`${where}: thẻ từ "${w}" chứa khoảng trắng.`);
        if (/[.?!]/.test(w))
          errors.push(`${where}: thẻ từ "${w}" chứa dấu câu cuối (. ? !).`);
        if (VIET_CHARS.test(w))
          errors.push(`${where}: thẻ từ "${w}" chứa chữ tiếng Việt.`);
      });
      if (q.nonsenseOrders !== undefined) {
        if (!Array.isArray(q.nonsenseOrders)) {
          errors.push(`${where}: nonsenseOrders phải là mảng.`);
        } else {
          const sortedWords = JSON.stringify([...words].map(String).sort());
          const seen = new Set<string>();
          q.nonsenseOrders.forEach((entry: unknown, i) => {
            if (
              !Array.isArray(entry) ||
              !entry.every((w) => typeof w === "string")
            ) {
              errors.push(`${where}: nonsenseOrders[${i}] phải là mảng chuỗi.`);
              return;
            }
            const key = JSON.stringify(entry);
            if (JSON.stringify([...entry].sort()) !== sortedWords)
              errors.push(
                `${where}: nonsenseOrders[${i}] phải dùng đúng bộ thẻ từ của câu.`
              );
            if (key === JSON.stringify(words))
              errors.push(
                `${where}: nonsenseOrders[${i}] trùng đáp án đúng.`
              );
            if (seen.has(key))
              errors.push(`${where}: nonsenseOrders[${i}] bị lặp.`);
            seen.add(key);
          });
        }
      }
      break;
    }
    case "listen-spell": {
      if (!nonEmptyString(q.lessonId))
        errors.push(`${where}: nghe rồi ghép chữ cần lessonId.`);
      for (const [field, value] of [
        ["promptEn", q.promptEn],
        ["explanationEn", q.explanationEn],
        ["readingFallback.promptEn", q.readingFallback?.promptEn],
      ] as const) {
        if (!nonEmptyString(value))
          errors.push(`${where}: nghe rồi ghép chữ cần ${field}.`);
        else if (VIET_CHARS.test(value))
          errors.push(`${where}: ${field} phải là tiếng Anh.`);
      }
      if (q.promptVi !== undefined)
        errors.push(`${where}: nghe rồi ghép chữ không dùng promptVi.`);
      if (q.explanationVi !== undefined)
        errors.push(`${where}: nghe rồi ghép chữ không dùng explanationVi.`);
      const answer = typeof q.answerEn === "string" ? q.answerEn : "";
      const answerOk = LISTEN_SPELL_ANSWER_RE.test(answer);
      if (!answerOk)
        errors.push(
          `${where}: answerEn phải gồm chữ thường a–z, ít nhất 2 chữ (hiện "${answer}").`
        );
      const speech = q.speechTextEn;
      if (!nonEmptyString(speech)) {
        errors.push(`${where}: thiếu speechTextEn.`);
      } else if (VIET_CHARS.test(speech)) {
        errors.push(`${where}: speechTextEn phải là tiếng Anh.`);
      } else if (q.variant === "word") {
        if (speech !== answer)
          errors.push(`${where}: nghe từ: speechTextEn phải bằng đúng answerEn.`);
      } else if (q.variant === "sentence") {
        if (answerOk) {
          const n = countWholeWord(speech, answer);
          if (n !== 1)
            errors.push(
              `${where}: nghe câu: speechTextEn phải chứa từ "${answer}" đúng 1 lần (hiện ${n}).`
            );
          else if (findTargetIndex(splitSentence(speech).words, answer) === -1)
            errors.push(
              `${where}: nghe câu: không xác định được viên chứa từ "${answer}".`
            );
        }
        const bad = forbiddenSourceMatch(speech);
        if (bad !== null)
          errors.push(`${where}: nghe câu: câu nguồn khớp mẫu bị cấm (${bad}).`);
      } else {
        errors.push(`${where}: variant phải là "word" hoặc "sentence".`);
      }
      if (!nonEmptyString(q.hintAsset) || !nonEmptyString(q.hintAlt))
        errors.push(`${where}: nghe rồi ghép chữ cần hintAsset và hintAlt.`);
      errors.push(...validateHint(q, where));
      break;
    }
    default: {
      // Bảo đảm xử lý đủ mọi kind.
      const _exhaustive: never = q;
      errors.push(`Câu không rõ dạng: ${JSON.stringify(_exhaustive)}`);
    }
  }

  return errors;
}

export interface ValidateBankOptions {
  /** Danh sách bài (kiểm unit duy nhất, asset, lessonId). */
  lessons?: Lesson[];
  /** Kiểm tra file SVG tồn tại (vd đường dẫn tương đối "/illustrations/x.svg"). */
  assetExists?: (asset: string) => boolean;
  /** Ngưỡng tỉ lệ câu thuộc bài trong vòng bài. Mặc định 0.7. */
  lessonShare?: number;
  /** Tập từ được phép dùng trong odd-one-out (chữ thường). Bỏ qua nếu không đưa. */
  allowedWords?: Set<string>;
}

function collectAssets(q: Question): string[] {
  const out: string[] = [];
  if ((q.kind === "choice" || q.kind === "fill") && q.promptImage)
    out.push(q.promptImage.asset);
  if (q.kind === "picture-choice") out.push(...q.options.map((o) => o.asset));
  if (q.kind === "odd-one-out")
    for (const o of q.options ?? []) if (o.asset) out.push(o.asset);
  if (
    (q.kind === "spell-fill" || q.kind === "unscramble" || q.kind === "listen-spell") &&
    q.hintAsset
  )
    out.push(q.hintAsset);
  if (q.kind === "matching")
    for (const p of q.pairs) if (p.rightAsset) out.push(p.rightAsset);
  return out.filter((a) => typeof a === "string" && a.length > 0);
}

/**
 * Kiểm tra toàn bộ ngân hàng + các vòng (R2):
 * - ID câu hỏi duy nhất; mỗi câu hợp lệ
 * - vòng (exam và lesson): 20 câu, 4 chặng x 5, đủ 7 dạng, không lặp
 * - vòng lesson: lessonId hợp lệ, >= 70% câu thuộc bài
 * - câu sentence-builder và listen-spell chỉ được nằm trong vòng lesson, không vào vòng exam
 * - câu listen-spell (khi có lessons): answerEn là từ của bài, hint khớp tranh của từ
 * - bài: id/unit duy nhất, asset tồn tại (khi có assetExists)
 */
export function validateBank(
  questions: Question[],
  rounds: Round[],
  options: ValidateBankOptions = {}
): ValidationResult {
  const errors: string[] = [];
  const { lessons, assetExists, allowedWords } = options;
  const share = options.lessonShare ?? 0.7;

  // ID câu hỏi duy nhất
  const seen = new Set<string>();
  for (const q of questions) {
    if (seen.has(q.id)) errors.push(`Trùng ID câu hỏi "${q.id}".`);
    seen.add(q.id);
    errors.push(...validateQuestion(q));
    if (assetExists) {
      for (const a of collectAssets(q))
        if (!assetExists(a))
          errors.push(`Câu "${q.id}": asset không tồn tại "${a}".`);
    }
    if (q.kind === "odd-one-out" && allowedWords) {
      for (const o of q.options ?? [])
        if (!allowedWords.has((o.textEn ?? "").trim().toLowerCase()))
          errors.push(
            `Câu "${q.id}": từ "${o.textEn}" không có trong bài hoặc chủ đề cũ.`
          );
    }
  }

  const byId = new Map(questions.map((q) => [q.id, q]));

  // Bài học
  const lessonIds = new Set<string>();
  if (lessons) {
    const units = new Set<number>();
    for (const l of lessons) {
      const lw = `Bài "${l?.id}"`;
      if (!nonEmptyString(l.id)) errors.push(`${lw}: thiếu id.`);
      if (lessonIds.has(l.id)) errors.push(`${lw}: trùng id.`);
      lessonIds.add(l.id);
      if (!Number.isInteger(l.unit) || l.unit < 1)
        errors.push(`${lw}: unit không hợp lệ.`);
      if (units.has(l.unit)) errors.push(`${lw}: trùng unit ${l.unit}.`);
      units.add(l.unit);
      if (!nonEmptyString(l.titleEn)) errors.push(`${lw}: thiếu titleEn.`);
      if (!nonEmptyString(l.phonics)) errors.push(`${lw}: thiếu phonics.`);
      if (!l.words || l.words.length < 1) errors.push(`${lw}: chưa có từ.`);
      for (const w of l.words ?? []) {
        if (!nonEmptyString(w.en)) errors.push(`${lw}: từ thiếu en.`);
        if (!nonEmptyString(w.asset))
          errors.push(`${lw}: từ "${w.en}" thiếu asset.`);
        else if (assetExists && !assetExists(w.asset))
          errors.push(`${lw}: asset không tồn tại "${w.asset}".`);
        if (!nonEmptyString(w.alt))
          errors.push(`${lw}: từ "${w.en}" thiếu alt.`);
      }
    }
    const lessonById = new Map(lessons.map((l) => [l.id, l]));
    for (const q of questions) {
      if (q.lessonId !== undefined && !lessonIds.has(q.lessonId))
        errors.push(`Câu "${q.id}": lessonId "${q.lessonId}" không tồn tại.`);
      if (q.kind === "listen-spell" && q.lessonId !== undefined) {
        const lesson = lessonById.get(q.lessonId);
        if (lesson) {
          const word = (lesson.words ?? []).find((w) => w.en === q.answerEn);
          if (!word)
            errors.push(
              `Câu "${q.id}": answerEn "${q.answerEn}" không có trong từ của bài "${q.lessonId}".`
            );
          else if (word.asset !== q.hintAsset || word.alt !== q.hintAlt)
            errors.push(
              `Câu "${q.id}": hintAsset/hintAlt phải khớp tranh của từ "${q.answerEn}" trong bài.`
            );
        }
      }
    }
  }

  for (const r of rounds) {
    const rw = `Vòng "${r.id}"`;
    if (!nonEmptyString(r.id)) errors.push(`${rw}: thiếu id.`);
    if (!nonEmptyString(r.titleVi)) errors.push(`${rw}: thiếu titleVi.`);
    if (r.kind !== undefined && r.kind !== "exam" && r.kind !== "lesson")
      errors.push(`${rw}: kind phải là "exam" hoặc "lesson".`);
    if (r.questionIds.length !== 20)
      errors.push(`${rw}: phải có đúng 20 câu (hiện ${r.questionIds.length}).`);
    if (r.stageSize !== 5) errors.push(`${rw}: stageSize phải là 5 (4 chặng).`);
    if (r.durationSeconds !== 1800)
      errors.push(`${rw}: durationSeconds phải là 1800.`);
    if (r.passScore !== 150) errors.push(`${rw}: passScore phải là 150.`);

    const inRound = new Set<string>();
    const kindsInRound = new Set<QuestionKind>();
    let inLesson = 0;
    for (const qid of r.questionIds) {
      if (inRound.has(qid))
        errors.push(`${rw}: lặp câu "${qid}" trong cùng vòng.`);
      inRound.add(qid);
      const q = byId.get(qid);
      if (!q) {
        errors.push(`${rw}: tham chiếu câu không tồn tại "${qid}".`);
      } else {
        kindsInRound.add(q.kind);
        if (r.lessonId && q.lessonId === r.lessonId) inLesson++;
        if (q.kind === "sentence-builder" && r.kind !== "lesson")
          errors.push(
            `${rw}: câu sắp xếp từ thành câu "${qid}" không được nằm trong vòng thi.`
          );
        if (q.kind === "listen-spell" && r.kind !== "lesson")
          errors.push(
            `${rw}: câu nghe rồi ghép chữ "${qid}" không được nằm trong vòng thi.`
          );
      }
    }
    // Mỗi vòng (exam và lesson) phải đủ 7 dạng bắt buộc
    for (const k of QUESTION_KINDS) {
      if (!kindsInRound.has(k))
        errors.push(`${rw}: thiếu dạng "${k}".`);
    }

    if (r.kind === "lesson") {
      if (!nonEmptyString(r.lessonId)) {
        errors.push(`${rw}: vòng bài thiếu lessonId.`);
      } else {
        if (lessons && !lessonIds.has(r.lessonId))
          errors.push(`${rw}: lessonId "${r.lessonId}" không tồn tại.`);
        const need = Math.ceil(r.questionIds.length * share);
        if (inLesson < need)
          errors.push(
            `${rw}: chỉ ${inLesson}/${r.questionIds.length} câu thuộc bài, cần ít nhất ${need}.`
          );
      }
    } else if (r.lessonId !== undefined) {
      errors.push(`${rw}: vòng thi không được có lessonId.`);
    }
  }

  return { ok: errors.length === 0, errors };
}

/** Thống kê phủ chủ đề và dạng để kiểm tra ngưỡng tối thiểu (R2). */
export function bankCoverage(questions: Question[]) {
  const byTopic: Record<string, number> = {};
  const byKind: Record<string, number> = {};
  for (const q of questions) {
    byTopic[q.topic] = (byTopic[q.topic] ?? 0) + 1;
    byKind[q.kind] = (byKind[q.kind] ?? 0) + 1;
  }
  return { total: questions.length, byTopic, byKind };
}
