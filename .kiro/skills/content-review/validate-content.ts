/**
 * Kiểm tra tự động chất lượng nội dung (lớp 2).
 * Bắt các lỗi máy phát hiện được về CẤU TRÚC và tính nhất quán.
 * KHÔNG thay thế rà soát thủ công về ngôn ngữ/ngữ cảnh (xem SKILL.md).
 *
 * Chạy:  npx tsx .kiro/skills/content-review/validate-content.ts
 *
 * Thoát mã 0 nếu không có lỗi FAIL, 1 nếu có. WARN không làm fail.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
// listen-spell: dùng lại logic thuần của app (không phụ thuộc React/DOM) để kiểm khớp
// đúng như runtime/validation: ranh giới từ, mẫu câu nguồn bị cấm, khóa tra manifest.
import {
  LISTEN_SPELL_ANSWER_RE,
  countWholeWord,
  forbiddenSourceMatch,
} from "../../../src/lib/listenSpell";
import { normalizeText } from "../../../src/lib/audio-key";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const QUESTIONS_PATH = resolve(ROOT, "src/data/questions.json");
const ROUNDS_PATH = resolve(ROOT, "src/data/rounds.json");
const ILLUSTRATIONS_DIR = resolve(ROOT, "public/illustrations");

type Issue = { level: "FAIL" | "WARN"; id: string; message: string };
const issues: Issue[] = [];
const fail = (id: string, message: string) => issues.push({ level: "FAIL", id, message });
const warn = (id: string, message: string) => issues.push({ level: "WARN", id, message });

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

// File dữ liệu bài học mới: tùy chọn (có thể chưa tồn tại hoặc rỗng).
const optionalArray = (rel: string): any[] => {
  const path = resolve(ROOT, rel);
  return existsSync(path) ? readJson<any[]>(path) : [];
};
const lessons = optionalArray("src/data/lessons.json");
const lessonQuestions = optionalArray("src/data/lesson-questions.json");
const lessonRounds = optionalArray("src/data/lesson-rounds.json");
const oddQuestions = optionalArray("src/data/odd-questions.json");
// Manifest audio (tùy chọn): chỉ dùng để CẢNH BÁO khi văn bản phát chưa có mp3.
const AUDIO_MANIFEST_PATH = resolve(ROOT, "public/audio/manifest.json");
const audioByText: Record<string, string> | null = existsSync(AUDIO_MANIFEST_PATH)
  ? (readJson<{ byText?: Record<string, string> }>(AUDIO_MANIFEST_PATH).byText ?? {})
  : null;

const questions = [
  ...readJson<any[]>(QUESTIONS_PATH),
  ...lessonQuestions,
  ...oddQuestions,
];
const rounds = [...readJson<any[]>(ROUNDS_PATH), ...lessonRounds];

// Ký tự tiếng Việt (chữ có dấu đặc trưng và đ). Nội dung bài mới là English-first.
const VIET_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const hasVietnamese = (v: unknown) => typeof v === "string" && VIET_RE.test(v);
// Ngoại lệ hẹp (D-7a, run lessons-unit-5-16): chỉ đúng từ "café" trong titleEn của bài
// (tên bài "At the café") được bỏ qua; mọi ký tự có dấu khác vẫn bị bắt.
const titleHasVietnamese = (v: unknown) =>
  typeof v === "string" && VIET_RE.test(v.replace(/(?<![\p{L}])café(?![\p{L}])/gu, ""));

// Câu thuộc nội dung bài mới (English-first).
const isNewContent = (q: any) =>
  String(q?.id ?? "").startsWith("g-") ||
  q?.topic === "lessons" ||
  q?.kind === "odd-one-out" ||
  q?.kind === "sentence-builder" ||
  q?.kind === "listen-spell" ||
  typeof q?.lessonId === "string";

// sentence-builder: chỉ các trường này được phép (không có thẻ nhiễu như distractors/extraWords).
// promptVi/explanationVi bị chặn riêng ở kiểm English-first.
const SENTENCE_BUILDER_FIELDS = new Set([
  "id",
  "topic",
  "difficulty",
  "kind",
  "lessonId",
  "promptEn",
  "explanationEn",
  "promptVi",
  "explanationVi",
  "words",
  "endPunctuation",
  "nonsenseOrders",
]);
const END_PUNCTUATION = new Set([".", "?", "!"]);

// listen-spell: chỉ các trường này được phép. promptVi/explanationVi bị chặn ở kiểm English-first.
const LISTEN_SPELL_FIELDS = new Set([
  "id",
  "topic",
  "difficulty",
  "kind",
  "lessonId",
  "promptEn",
  "explanationEn",
  "promptVi",
  "explanationVi",
  "variant",
  "answerEn",
  "speechTextEn",
  "hintAsset",
  "hintAlt",
  "readingFallback",
]);

const lessonIds = new Set<string>(lessons.map((l) => l?.id));
const lessonById = new Map<string, any>(lessons.map((l) => [l?.id, l]));

const KNOWN_TOPICS = new Set([
  "alphabet",
  "colors",
  "animals",
  "family",
  "school-things",
  "numbers",
  "food",
  "lessons",
]);
const KNOWN_KINDS = new Set([
  "choice",
  "picture-choice",
  "matching",
  "fill",
  "listening-choice",
  "spell-fill",
  "unscramble",
  "odd-one-out",
  "sentence-builder",
  "listen-spell",
]);

// ---- Kiểm bài học (lessons.json) ----
{
  const seenLessons = new Set<string>();
  for (const l of lessons) {
    const id = l?.id ?? "(thiếu id bài)";
    if (!l?.id) fail(id, "Bài thiếu id.");
    if (seenLessons.has(id)) fail(id, "id bài bị trùng.");
    seenLessons.add(id);
    if (typeof l.titleEn !== "string" || l.titleEn.trim() === "") fail(id, "titleEn trống.");
    else if (titleHasVietnamese(l.titleEn)) fail(id, "titleEn chứa ký tự tiếng Việt.");
    if (!Array.isArray(l.words) || l.words.length === 0) fail(id, "Bài không có từ vựng.");
    for (const w of l.words ?? []) {
      if (!w.en || String(w.en).trim() === "") fail(id, "Từ thiếu en.");
      if (hasVietnamese(w.en)) fail(id, `word.en chứa ký tự tiếng Việt: ${w.en}`);
      if (!w.alt || String(w.alt).trim() === "") fail(id, `Từ ${w.en} thiếu alt.`);
      else if (hasVietnamese(w.alt)) fail(id, `alt của ${w.en} chứa ký tự tiếng Việt.`);
      if (!w.asset) fail(id, `Từ ${w.en} thiếu asset.`);
      else if (!existsSync(resolve(ROOT, "public", String(w.asset).replace(/^\//, ""))))
        fail(id, `Asset không tồn tại: ${w.asset}`);
    }
  }
}

// ---- Kiểm từng câu ----
const seenIds = new Set<string>();
const idSet = new Set<string>();

for (const q of questions) {
  const id = q?.id ?? "(thiếu id)";
  idSet.add(id);

  if (!q.id) fail(id, "Thiếu trường id.");
  if (seenIds.has(id)) fail(id, "id bị trùng.");
  seenIds.add(id);

  if (!KNOWN_TOPICS.has(q.topic)) fail(id, `topic không hợp lệ: ${q.topic}`);
  if (!KNOWN_KINDS.has(q.kind)) fail(id, `kind không hợp lệ: ${q.kind}`);
  if (![1, 2, 3].includes(q.difficulty)) fail(id, `difficulty phải là 1–3, nhận: ${q.difficulty}`);

  const checkText = (field: string, v: unknown) => {
    if (typeof v !== "string" || v.trim() === "") fail(id, `${field} trống hoặc không phải chuỗi.`);
    else if (typeof v === "string" && v !== v.trim()) warn(id, `${field} có khoảng trắng thừa ở đầu/cuối.`);
  };
  const newContent = isNewContent(q);
  if (newContent) {
    // English-first: bắt buộc promptEn/explanationEn, không có tiếng Việt.
    checkText("promptEn", q.promptEn);
    checkText("explanationEn", q.explanationEn);
    for (const f of ["promptEn", "explanationEn", "promptVi", "explanationVi"])
      if (hasVietnamese(q[f]) || (f.endsWith("Vi") && q[f] != null))
        fail(id, `${f} không được dùng tiếng Việt trong nội dung bài mới (English-first).`);
    if (q.lessonId != null && !lessonIds.has(q.lessonId))
      fail(id, `lessonId '${q.lessonId}' không có trong lessons.json.`);
  } else {
    // Nội dung cũ: Vi, hoặc En nếu không có Vi.
    if (q.promptVi == null && q.promptEn != null) checkText("promptEn", q.promptEn);
    else checkText("promptVi", q.promptVi);
    if (q.explanationVi == null && q.explanationEn != null) checkText("explanationEn", q.explanationEn);
    else checkText("explanationVi", q.explanationVi);
  }

  switch (q.kind) {
    case "choice":
    case "picture-choice":
    case "listening-choice": {
      const options: any[] = q.options ?? [];
      if (options.length < 2) fail(id, "Cần ít nhất 2 phương án.");
      const optIds = options.map((o) => o.id);
      if (new Set(optIds).size !== optIds.length) fail(id, "id phương án bị trùng.");
      if (!optIds.includes(q.correctOptionId))
        fail(id, `correctOptionId '${q.correctOptionId}' không tồn tại trong options.`);

      if (q.kind === "picture-choice") {
        for (const o of options) {
          if (!o.alt || String(o.alt).trim() === "") fail(id, `Phương án ${o.id} thiếu alt.`);
          else if (newContent && hasVietnamese(o.alt)) fail(id, `alt của ${o.id} chứa tiếng Việt.`);
          if (o.asset) {
            const assetPath = resolve(ROOT, "public", String(o.asset).replace(/^\//, ""));
            if (!existsSync(assetPath)) fail(id, `Asset không tồn tại: ${o.asset}`);
          } else {
            fail(id, `Phương án ${o.id} thiếu asset.`);
          }
        }
      } else {
        for (const o of options) {
          checkText(`option ${o.id}.textEn`, o.textEn);
          if (newContent && hasVietnamese(o.textEn)) fail(id, `option ${o.id}.textEn chứa tiếng Việt.`);
        }
      }

      if (q.kind === "listening-choice") {
        checkText("speechTextEn", q.speechTextEn);
        const fbPrompt = newContent
          ? q.readingFallback?.promptEn
          : q.readingFallback?.promptVi ?? q.readingFallback?.promptEn;
        if (!fbPrompt || !q.readingFallback?.questionEn)
          fail(id, "readingFallback thiếu prompt/questionEn.");
        else if (newContent && (hasVietnamese(fbPrompt) || q.readingFallback?.promptVi != null))
          fail(id, "readingFallback của bài mới phải dùng promptEn tiếng Anh.");
      } else {
        checkText("questionEn", q.questionEn);
      }
      if (q.kind === "choice" && q.promptImage) {
        if (!q.promptImage.asset || !q.promptImage.alt)
          fail(id, "promptImage thiếu asset hoặc alt.");
        else if (!existsSync(resolve(ROOT, "public", String(q.promptImage.asset).replace(/^\//, ""))))
          fail(id, `promptImage.asset không tồn tại: ${q.promptImage.asset}`);
      }
      break;
    }
    case "matching": {
      const pairs: any[] = q.pairs ?? [];
      if (pairs.length !== 3) warn(id, `matching nên có đúng 3 cặp, hiện có ${pairs.length}.`);
      const leftSet = new Set(pairs.map((p) => p.leftEn));
      const rightKey = (p: any) => (p.rightAsset != null ? `asset:${p.rightAsset}` : p.rightVi);
      const rightSet = new Set(pairs.map(rightKey));
      if (leftSet.size !== pairs.length) fail(id, "leftEn bị trùng trong cặp.");
      if (rightSet.size !== pairs.length)
        fail(id, pairs.some((p) => p.rightAsset != null) ? "rightAsset bị trùng trong cặp." : "rightVi bị trùng trong cặp.");
      for (const p of pairs) {
        checkText(`pair ${p.id}.leftEn`, p.leftEn);
        if (p.rightAsset != null) {
          if (!p.rightAlt || String(p.rightAlt).trim() === "") fail(id, `pair ${p.id} thiếu rightAlt.`);
          else if (hasVietnamese(p.rightAlt)) fail(id, `pair ${p.id}.rightAlt chứa tiếng Việt.`);
          if (!existsSync(resolve(ROOT, "public", String(p.rightAsset).replace(/^\//, ""))))
            fail(id, `rightAsset không tồn tại: ${p.rightAsset}`);
          if (newContent && p.rightVi != null) fail(id, `pair ${p.id} bài mới không được có rightVi.`);
        } else {
          if (newContent) fail(id, `pair ${p.id} bài mới cần rightAsset/rightAlt (không dùng rightVi).`);
          checkText(`pair ${p.id}.rightVi`, p.rightVi);
        }
        if (newContent && hasVietnamese(p.leftEn)) fail(id, `pair ${p.id}.leftEn chứa tiếng Việt.`);
      }
      break;
    }
    case "odd-one-out": {
      checkText("questionEn", q.questionEn);
      if (hasVietnamese(q.questionEn)) fail(id, "questionEn chứa tiếng Việt.");
      const options: any[] = q.options ?? [];
      if (options.length < 3) fail(id, "odd-one-out cần ít nhất 3 phương án.");
      const optIds = options.map((o) => o.id);
      if (new Set(optIds).size !== optIds.length) fail(id, "id phương án bị trùng.");
      for (const o of options) {
        checkText(`option ${o.id}.textEn`, o.textEn);
        if (hasVietnamese(o.textEn)) fail(id, `option ${o.id}.textEn chứa tiếng Việt.`);
        if (typeof o.group !== "string" || o.group.trim() === "") fail(id, `option ${o.id} thiếu group.`);
        if (o.asset != null || o.alt != null) {
          if (!o.asset || !o.alt || String(o.alt).trim() === "") fail(id, `option ${o.id}: asset phải đi kèm alt.`);
          else {
            if (hasVietnamese(o.alt)) fail(id, `option ${o.id}.alt chứa tiếng Việt.`);
            if (!existsSync(resolve(ROOT, "public", String(o.asset).replace(/^\//, ""))))
              fail(id, `option ${o.id}: asset không tồn tại: ${o.asset}`);
          }
        }
      }
      const correct = options.find((o) => o.id === q.correctOptionId);
      if (!correct) fail(id, `correctOptionId '${q.correctOptionId}' không tồn tại trong options.`);
      else {
        // Đúng một đáp án khác nhóm; mọi nhiễu cùng một nhóm.
        const others = options.filter((o) => o.id !== q.correctOptionId);
        const groups = new Set(others.map((o) => o.group));
        if (groups.size > 1) fail(id, "Các phương án nhiễu phải cùng một nhóm.");
        if (groups.has(correct.group)) fail(id, "Đáp án đúng phải khác nhóm với các nhiễu.");
      }
      break;
    }
    case "sentence-builder": {
      // Chỉ dùng trong bài học: bắt buộc lessonId.
      if (typeof q.lessonId !== "string" || q.lessonId.trim() === "")
        fail(id, "sentence-builder phải có lessonId (chỉ dùng trong bài học).");
      // Không có thẻ nhiễu / trường lạ.
      for (const key of Object.keys(q))
        if (!SENTENCE_BUILDER_FIELDS.has(key))
          fail(id, `sentence-builder có trường không hợp lệ '${key}' (không dùng thẻ nhiễu hay trường thêm).`);
      if (!END_PUNCTUATION.has(q.endPunctuation))
        fail(id, `endPunctuation phải là '.', '?' hoặc '!', nhận: ${JSON.stringify(q.endPunctuation)}`);
      const words: unknown[] = Array.isArray(q.words) ? q.words : [];
      if (!Array.isArray(q.words)) fail(id, "words phải là mảng thẻ từ.");
      else if (words.length < 2) fail(id, `sentence-builder cần ít nhất 2 thẻ từ, hiện có ${words.length}.`);
      words.forEach((w, i) => {
        const label = `words[${i}]`;
        if (typeof w !== "string" || w.trim() === "") {
          fail(id, `${label} trống hoặc không phải chuỗi.`);
          return;
        }
        if (w !== w.trim()) warn(id, `${label} có khoảng trắng thừa ở đầu/cuối.`);
        const card = w.trim();
        if (/[.?!]/.test(card))
          fail(id, `${label} "${card}" chứa dấu câu . ? ! (dấu câu cuối nằm ở endPunctuation).`);
        // Dạng rút gọn (He's, Let's, I'm, don't...) phải là MỘT thẻ: không thẻ bắt đầu/kết thúc bằng dấu nháy.
        if (/^['’]/.test(card) || /['’]$/.test(card) || /^n['’]t$/i.test(card))
          fail(id, `${label} "${card}" là mảnh của dạng rút gọn — gộp vào thẻ trước (vd "He's").`);
        if (hasVietnamese(card)) fail(id, `${label} "${card}" chứa tiếng Việt.`);
        if (i === 0) {
          if (!/^[A-Z]/.test(card)) fail(id, `Thẻ đầu "${card}" phải viết hoa chữ cái đầu.`);
        } else if (/[A-Z]/.test(card) && !/^I(['’][a-z]+)?$/.test(card)) {
          fail(id, `${label} "${card}" phải viết thường (chỉ cho phép "I").`);
        }
      });
      // Cách xếp "đúng ngữ pháp nhưng vô nghĩa" (tùy chọn): hoán vị của words, khác đáp án, không lặp.
      if (q.nonsenseOrders !== undefined) {
        if (!Array.isArray(q.nonsenseOrders)) fail(id, "nonsenseOrders phải là mảng.");
        else {
          const sortedWords = JSON.stringify([...words].map(String).sort());
          const seenOrders = new Set<string>();
          q.nonsenseOrders.forEach((entry: unknown, i: number) => {
            const label = `nonsenseOrders[${i}]`;
            if (!Array.isArray(entry) || !entry.every((w) => typeof w === "string")) {
              fail(id, `${label} phải là mảng chuỗi.`);
              return;
            }
            const key = JSON.stringify(entry);
            if (JSON.stringify([...entry].sort()) !== sortedWords)
              fail(id, `${label} phải là hoán vị của words (cùng bộ thẻ).`);
            if (key === JSON.stringify(words)) fail(id, `${label} trùng đáp án đúng.`);
            if (seenOrders.has(key)) fail(id, `${label} bị lặp.`);
            seenOrders.add(key);
          });
        }
      }
      break;
    }
    case "listen-spell": {
      // Chỉ dùng trong bài học: bắt buộc lessonId (promptEn/explanationEn kiểm ở English-first).
      if (typeof q.lessonId !== "string" || q.lessonId.trim() === "")
        fail(id, "listen-spell phải có lessonId (chỉ dùng trong bài học).");
      for (const key of Object.keys(q))
        if (!LISTEN_SPELL_FIELDS.has(key)) fail(id, `listen-spell có trường không hợp lệ '${key}'.`);
      if (q.variant !== "word" && q.variant !== "sentence")
        fail(id, `variant phải là "word" hoặc "sentence", nhận: ${JSON.stringify(q.variant)}`);

      // Đáp án: chữ thường a–z, ≥ 2 chữ, và là từ của đúng bài lessonId.
      const answer = typeof q.answerEn === "string" ? q.answerEn : "";
      if (!LISTEN_SPELL_ANSWER_RE.test(answer))
        fail(id, `answerEn phải gồm chữ thường a–z, ít nhất 2 chữ (hiện "${answer}").`);
      const lesson = lessonById.get(q.lessonId);
      const lessonWord = lesson?.words?.find((w: any) => w?.en === answer);
      if (lesson && !lessonWord) fail(id, `answerEn "${answer}" không phải từ của bài ${q.lessonId}.`);

      // Tranh gợi ý: bắt buộc, tồn tại, alt tiếng Anh; nên khớp tranh của từ trong bài.
      if (typeof q.hintAsset !== "string" || q.hintAsset.trim() === "") fail(id, "listen-spell thiếu hintAsset.");
      else {
        if (!existsSync(resolve(ROOT, "public", q.hintAsset.replace(/^\//, ""))))
          fail(id, `hintAsset không tồn tại: ${q.hintAsset}`);
        if (lessonWord && lessonWord.asset !== q.hintAsset)
          fail(id, `hintAsset "${q.hintAsset}" không khớp tranh của từ "${answer}" (${lessonWord.asset}).`);
      }
      if (typeof q.hintAlt !== "string" || q.hintAlt.trim() === "") fail(id, "listen-spell thiếu hintAlt.");
      else if (hasVietnamese(q.hintAlt)) fail(id, "hintAlt chứa tiếng Việt.");

      // Đề thay thế khi không phát được âm thanh (chỉ hiển thị).
      const fbPrompt = q.readingFallback?.promptEn;
      if (typeof fbPrompt !== "string" || fbPrompt.trim() === "")
        fail(id, "readingFallback.promptEn trống.");
      else if (hasVietnamese(fbPrompt) || q.readingFallback?.promptVi != null)
        fail(id, "readingFallback phải dùng promptEn tiếng Anh.");

      // Văn bản phát.
      const speech = q.speechTextEn;
      checkText("speechTextEn", speech);
      if (typeof speech === "string" && speech.trim() !== "") {
        if (hasVietnamese(speech)) fail(id, "speechTextEn chứa tiếng Việt.");
        if (q.variant === "word") {
          if (speech !== answer) fail(id, `Nghe-từ: speechTextEn "${speech}" phải bằng đúng answerEn "${answer}".`);
        } else if (q.variant === "sentence") {
          const n = answer ? countWholeWord(speech, answer) : 0;
          if (n !== 1)
            fail(id, `Nghe-câu: speechTextEn phải chứa từ "${answer}" nguyên vẹn đúng 1 lần (hiện ${n}).`);
          const bad = forbiddenSourceMatch(speech);
          if (bad) fail(id, `Nghe-câu: speechTextEn khớp mẫu câu nguồn bị cấm (${bad}).`);
        }
        if (audioByText && !(normalizeText(speech) in audioByText))
          warn(id, `speechTextEn "${speech}" chưa có mp3 trong public/audio/manifest.json.`);
      }
      break;
    }
    case "fill": {
      checkText("questionEn", q.questionEn);
      if (newContent && hasVietnamese(q.questionEn)) fail(id, "questionEn chứa tiếng Việt.");
      const blanks = (String(q.questionEn).match(/___/g) ?? []).length;
      if (q.promptImage) {
        // Đề tranh: thường "What is this?" (0 chỗ trống); cho phép 1 chỗ trống khi đề là câu
        // theo sách, vd "She's ___ a bike." (g-226, người dùng duyệt ở cổng C 30/11/2026).
        if (blanks > 1) fail(id, `fill có tranh chỉ được tối đa 1 chỗ trống "___", hiện có ${blanks}.`);
        if (!q.promptImage.asset || !q.promptImage.alt)
          fail(id, "promptImage thiếu asset hoặc alt.");
        else if (!existsSync(resolve(ROOT, "public", String(q.promptImage.asset).replace(/^\//, ""))))
          fail(id, `promptImage.asset không tồn tại: ${q.promptImage.asset}`);
      } else if (blanks !== 1) {
        fail(id, `fill phải có đúng 1 chỗ trống "___", hiện có ${blanks}.`);
      }
      const accepted: string[] = q.acceptedAnswers ?? [];
      if (accepted.length === 0) fail(id, "acceptedAnswers trống.");
      if (new Set(accepted.map((a) => a.toLowerCase())).size !== accepted.length)
        warn(id, "acceptedAnswers có mục trùng (không phân biệt hoa/thường).");
      break;
    }
    case "spell-fill": {
      checkText("answerEn", q.answerEn);
      const len = String(q.answerEn ?? "").length;
      const blanks: number[] = q.blankIndexes ?? [];
      if (blanks.length === 0) fail(id, "blankIndexes trống.");
      for (const i of blanks)
        if (i < 0 || i >= len) fail(id, `blankIndex ${i} nằm ngoài độ dài answerEn (${len}).`);
      if (new Set(blanks).size !== blanks.length) fail(id, "blankIndexes có vị trí trùng.");
      if (blanks.length >= len) warn(id, "Khuyết hết hoặc gần hết chữ — quá khó cho lớp 2.");
      if (q.hintAsset != null || q.hintAlt != null) {
        if (typeof q.hintAsset !== "string" || q.hintAsset.trim() === "") fail(id, "hintAlt cần đi kèm hintAsset.");
        else if (!existsSync(resolve(ROOT, "public", q.hintAsset.replace(/^\//, "")))) fail(id, `hintAsset không tồn tại: ${q.hintAsset}`);
        if (typeof q.hintAlt !== "string" || q.hintAlt.trim() === "") fail(id, "hintAsset thiếu hintAlt.");
        else if (hasVietnamese(q.hintAlt)) fail(id, "hintAlt chứa tiếng Việt.");
      } else if (newContent) {
        fail(id, "Câu mới thiếu hintAsset/hintAlt (CT-01).");
      }
      break;
    }
    case "unscramble": {
      checkText("answerEn", q.answerEn);
      const len = String(q.answerEn ?? "").trim().length;
      if (len > 8) warn(id, `Từ dài ${len} ký tự — có thể quá khó để sắp xếp ở lớp 2.`);
      if (q.hintAsset != null || q.hintAlt != null) {
        if (typeof q.hintAsset !== "string" || q.hintAsset.trim() === "") fail(id, "hintAlt cần đi kèm hintAsset.");
        else if (!existsSync(resolve(ROOT, "public", q.hintAsset.replace(/^\//, "")))) fail(id, `hintAsset không tồn tại: ${q.hintAsset}`);
        if (typeof q.hintAlt !== "string" || q.hintAlt.trim() === "") fail(id, "hintAsset thiếu hintAlt.");
        else if (hasVietnamese(q.hintAlt)) fail(id, "hintAlt chứa tiếng Việt.");
      } else if (newContent) {
        fail(id, "Câu mới thiếu hintAsset/hintAlt (CT-01).");
      }
      break;
    }
  }
}

// ---- Kiểm biến thể British lẫn vào nội dung tiếng Anh (ưu tiên Anh-Mỹ) ----
// Chỉ WARN để rà soát thủ công; không fail. Khớp theo ranh giới từ, không phân biệt hoa/thường.
const BRITISH_TO_US: Record<string, string> = {
  colour: "color",
  colours: "colors",
  grey: "gray",
  centre: "center",
  rubber: "eraser",
  trousers: "pants",
  jumper: "sweater",
  lorry: "truck",
  autumn: "fall",
  mum: "mom",
  mummy: "mommy",
  nappy: "diaper",
  biscuit: "cookie",
  sweets: "candy",
  football: "soccer (nếu nói về môn bóng đá)",
};
// Các trường tiếng Anh cần soi (bỏ qua promptVi/explanationVi là tiếng Việt, trừ khi chứa từ Anh trong ngoặc kép).
function collectEnglishStrings(q: any): string[] {
  const out: string[] = [];
  const push = (v: unknown) => typeof v === "string" && out.push(v);
  push(q.questionEn);
  push(q.speechTextEn);
  push(q.answerEn);
  push(q.readingFallback?.questionEn);
  for (const o of q.options ?? []) push(o.textEn);
  for (const o of q.options ?? []) push(o.alt);
  for (const p of q.pairs ?? []) push(p.leftEn);
  for (const a of q.acceptedAnswers ?? []) push(a);
  if (q.kind === "sentence-builder" && Array.isArray(q.words)) for (const w of q.words) push(w);
  if (q.kind === "listen-spell") push(q.hintAlt);
  return out;
}
for (const q of questions) {
  const id = q?.id ?? "(thiếu id)";
  const text = collectEnglishStrings(q).join(" ").toLowerCase();
  for (const [brit, us] of Object.entries(BRITISH_TO_US)) {
    const re = new RegExp(`\\b${brit}\\b`, "i");
    if (re.test(text)) warn(id, `Có thể là chính tả/từ vựng British "${brit}" — ưu tiên Anh-Mỹ "${us}".`);
  }
}

// ---- Kiểm rounds ----
const roundIds = new Set<string>();
const questionById = new Map<string, any>(questions.map((q) => [q?.id, q]));
for (const r of rounds) {
  const id = r?.id ?? "(thiếu id round)";
  if (!r.id) fail(id, "Round thiếu id.");
  if (roundIds.has(id)) fail(id, "id round bị trùng.");
  roundIds.add(id);

  if (r.kind === "lesson" && !lessonIds.has(r.lessonId))
    fail(id, `Round bài học có lessonId '${r.lessonId}' không có trong lessons.json.`);
  const qids: string[] = r.questionIds ?? [];
  if (new Set(qids).size !== qids.length) fail(id, "Round có questionId trùng.");
  // listen-spell chỉ dùng trong vòng bài học; vòng không ghi kind là vòng thi.
  if (r.kind !== "lesson")
    for (const qid of qids)
      if (questionById.get(qid)?.kind === "listen-spell")
        fail(id, `Vòng thi chứa câu listen-spell ${qid} (chỉ dùng trong bài học).`);
  for (const qid of qids)
    if (!idSet.has(qid)) fail(id, `Round tham chiếu câu không tồn tại: ${qid}`);

  if (typeof r.stageSize === "number" && qids.length % r.stageSize !== 0)
    warn(id, `Số câu (${qids.length}) không chia hết cho stageSize (${r.stageSize}).`);
}

// ---- In báo cáo ----
const fails = issues.filter((i) => i.level === "FAIL");
const warns = issues.filter((i) => i.level === "WARN");

console.log(`\nĐã kiểm: ${questions.length} câu hỏi, ${rounds.length} vòng, ${lessons.length} bài.`);
console.log(`Thư mục tranh: ${existsSync(ILLUSTRATIONS_DIR) ? "có" : "KHÔNG THẤY"}.`);

if (issues.length === 0) {
  console.log("\n✅ Không phát hiện lỗi cấu trúc tự động. Vẫn cần rà soát thủ công ngôn ngữ/ngữ cảnh theo SKILL.md.\n");
  process.exit(0);
}

if (fails.length) {
  console.log(`\n❌ FAIL (${fails.length}):`);
  for (const i of fails) console.log(`  [${i.id}] ${i.message}`);
}
if (warns.length) {
  console.log(`\n⚠️  WARN (${warns.length}):`);
  for (const i of warns) console.log(`  [${i.id}] ${i.message}`);
}
console.log("\nLưu ý: kiểm tự động chỉ bắt lỗi cấu trúc. Vẫn cần rà soát thủ công theo SKILL.md.\n");

process.exit(fails.length > 0 ? 1 : 0);
