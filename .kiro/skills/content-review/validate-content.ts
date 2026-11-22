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

const questions = readJson<any[]>(QUESTIONS_PATH);
const rounds = readJson<any[]>(ROUNDS_PATH);

const KNOWN_TOPICS = new Set([
  "alphabet",
  "colors",
  "animals",
  "family",
  "school-things",
  "numbers",
  "food",
]);
const KNOWN_KINDS = new Set([
  "choice",
  "picture-choice",
  "matching",
  "fill",
  "listening-choice",
  "spell-fill",
  "unscramble",
]);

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
  checkText("promptVi", q.promptVi);
  checkText("explanationVi", q.explanationVi);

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
          if (o.asset) {
            const assetPath = resolve(ROOT, "public", String(o.asset).replace(/^\//, ""));
            if (!existsSync(assetPath)) fail(id, `Asset không tồn tại: ${o.asset}`);
          } else {
            fail(id, `Phương án ${o.id} thiếu asset.`);
          }
        }
      } else {
        for (const o of options) checkText(`option ${o.id}.textEn`, o.textEn);
      }

      if (q.kind === "listening-choice") {
        checkText("speechTextEn", q.speechTextEn);
        if (!q.readingFallback?.promptVi || !q.readingFallback?.questionEn)
          fail(id, "readingFallback thiếu promptVi/questionEn.");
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
      const rightSet = new Set(pairs.map((p) => p.rightVi));
      if (leftSet.size !== pairs.length) fail(id, "leftEn bị trùng trong cặp.");
      if (rightSet.size !== pairs.length) fail(id, "rightVi bị trùng trong cặp.");
      for (const p of pairs) {
        checkText(`pair ${p.id}.leftEn`, p.leftEn);
        checkText(`pair ${p.id}.rightVi`, p.rightVi);
      }
      break;
    }
    case "fill": {
      checkText("questionEn", q.questionEn);
      const blanks = (String(q.questionEn).match(/___/g) ?? []).length;
      if (q.promptImage) {
        // Đề tranh ("What is this?" + tranh): ô nhập là chỗ trống, đề không chứa "___".
        if (blanks !== 0) fail(id, `fill có tranh không nên chứa "___", hiện có ${blanks}.`);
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
      break;
    }
    case "unscramble": {
      checkText("answerEn", q.answerEn);
      const len = String(q.answerEn ?? "").trim().length;
      if (len > 8) warn(id, `Từ dài ${len} ký tự — có thể quá khó để sắp xếp ở lớp 2.`);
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
for (const r of rounds) {
  const id = r?.id ?? "(thiếu id round)";
  if (!r.id) fail(id, "Round thiếu id.");
  if (roundIds.has(id)) fail(id, "id round bị trùng.");
  roundIds.add(id);

  const qids: string[] = r.questionIds ?? [];
  if (new Set(qids).size !== qids.length) fail(id, "Round có questionId trùng.");
  for (const qid of qids)
    if (!idSet.has(qid)) fail(id, `Round tham chiếu câu không tồn tại: ${qid}`);

  if (typeof r.stageSize === "number" && qids.length % r.stageSize !== 0)
    warn(id, `Số câu (${qids.length}) không chia hết cho stageSize (${r.stageSize}).`);
}

// ---- In báo cáo ----
const fails = issues.filter((i) => i.level === "FAIL");
const warns = issues.filter((i) => i.level === "WARN");

console.log(`\nĐã kiểm: ${questions.length} câu hỏi, ${rounds.length} vòng.`);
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
