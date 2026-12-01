// Sinh 4 file dữ liệu bài học từ scripts/content/lessons-source.ts:
//   src/data/lessons.json, lesson-questions.json, lesson-rounds.json, odd-questions.json
// Không đụng questions.json / rounds.json.
//
// Chạy: npx tsx scripts/content/generate-lessons.ts [--dry-run]
//   --dry-run : in kết quả ra stdout, không ghi file.
// Dừng (exit 1) nếu: mục thiếu sourceRef; từ thiếu asset hoặc thiếu alt; id trùng;
// tham chiếu lessonId sai. Khi GHI file, còn dừng nếu chưa có câu hỏi đã duyệt
// ("chờ cổng duyệt nội dung"), để không ghi bài rỗng đè dữ liệu.
// Prompt mẫu tiếng Anh ngắn cho phần câu hỏi (khi được duyệt):
//   "Look and choose.", "Listen and choose.", "Match the word to the picture.",
//   "Fill in the missing letter.", "Put the letters in order."

import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { Lesson, Question, Round } from "../../src/types/index.js";
import {
  LESSON_SOURCES,
  LESSON_QUESTION_SOURCES,
  ODD_QUESTION_SOURCES,
  LESSON_ROUND_SOURCES,
  SENTENCE_QUESTION_SOURCES,
  LISTEN_SPELL_QUESTION_SOURCES,
  listenSpellDecisions,
  WORD_SOURCE,
  NEW_LESSON_IDS,
} from "./lessons-source.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..", "..");
const OUT_DIR = join(ROOT, "src", "data");
const PUBLIC_DIR = join(ROOT, "public");

export interface GeneratedLessonData {
  lessons: Lesson[];
  lessonQuestions: Question[];
  lessonRounds: Round[];
  oddQuestions: Question[];
}

/** Trả về danh sách lỗi chặn (rỗng nếu hợp lệ). */
export function checkSources(
  assetExists: (assetPath: string) => boolean,
): string[] {
  const errors: string[] = [];
  const need = (ref: unknown, what: string) => {
    if (typeof ref !== "string" || ref.trim() === "") {
      errors.push(`Thiếu sourceRef: ${what}`);
    }
  };

  const lessonIds = new Set<string>();
  const units = new Set<number>();
  for (const { sourceRef, lesson } of LESSON_SOURCES) {
    need(sourceRef, `bài ${lesson.id}`);
    if (lessonIds.has(lesson.id)) errors.push(`Trùng id bài: ${lesson.id}`);
    if (units.has(lesson.unit)) errors.push(`Trùng unit: ${lesson.unit}`);
    lessonIds.add(lesson.id);
    units.add(lesson.unit);
    for (const w of lesson.words) {
      if (!w.asset || !assetExists(w.asset)) {
        errors.push(`Từ "${w.en}" (${lesson.id}) thiếu asset: ${w.asset}`);
      }
      if (!w.alt || w.alt.trim() === "") {
        errors.push(`Từ "${w.en}" (${lesson.id}) thiếu alt tiếng Anh`);
      }
    }
  }

  const qIds = new Set<string>();
  for (const { sourceRef, proposalRef, question } of [
    ...LESSON_QUESTION_SOURCES,
    ...ODD_QUESTION_SOURCES,
  ]) {
    need(sourceRef, `câu ${question.id}`);
    need(proposalRef, `câu ${question.id} (proposalRef)`);
    if (question.kind === "spell-fill" || question.kind === "unscramble" || question.kind === "listen-spell") {
      if (!question.hintAsset || !assetExists(question.hintAsset)) {
        errors.push(`Câu ${question.id}: thiếu hoặc sai hintAsset: ${question.hintAsset}`);
      }
      if (!question.hintAlt || question.hintAlt.trim() === "") {
        errors.push(`Câu ${question.id}: thiếu hintAlt`);
      }
      const w = LESSON_SOURCES.flatMap((x) => x.lesson.words).find((x) => x.en === question.answerEn);
      if (!w || w.asset !== question.hintAsset || w.alt !== question.hintAlt) {
        errors.push(`Câu ${question.id}: hint không khớp asset/alt của từ đích "${question.answerEn}"`);
      }
    }
    // Câu listen-spell (run 2026-12-01-listen-and-spell): nguồn S-00, đề xuất đúng id.
    if (question.kind === "listen-spell") {
      if (sourceRef !== "S-00") errors.push(`Câu ${question.id}: sourceRef phải là S-00 (hiện ${sourceRef})`);
      if (proposalRef !== `listen-spell-proposals.md: ${question.id}`)
        errors.push(`Câu ${question.id}: proposalRef sai (${proposalRef})`);
    }
    if (qIds.has(question.id)) errors.push(`Trùng id câu: ${question.id}`);
    qIds.add(question.id);
    // Câu của bài bắt buộc có lessonId; câu odd-one-out dùng chung, không gắn bài.
    if (question.kind !== "odd-one-out") {
      if (!question.lessonId || !lessonIds.has(question.lessonId)) {
        errors.push(`Câu ${question.id}: lessonId không hợp lệ`);
      }
    } else if (question.lessonId !== undefined) {
      errors.push(`Câu ${question.id}: odd-one-out không gắn lessonId`);
    }
  }
  for (const r of LESSON_ROUND_SOURCES) {
    need(r.sourceRef, `vòng ${r.id}`);
    if (!lessonIds.has(r.lessonId)) {
      errors.push(`Vòng ${r.id}: lessonId không hợp lệ`);
    }
    for (const id of r.questionIds) {
      if (!qIds.has(id) && !r.reviewIds.includes(id)) {
        errors.push(`Vòng ${r.id}: không có câu ${id}`);
      }
    }
  }
  return errors;
}

/** Dựng dữ liệu (đã bỏ sourceRef) từ lessons-source. */
export function buildLessonData(): GeneratedLessonData {
  return {
    lessons: LESSON_SOURCES.map((s) => s.lesson),
    lessonQuestions: LESSON_QUESTION_SOURCES.map((s) => s.question),
    lessonRounds: LESSON_ROUND_SOURCES.map(
      (r): Round => ({
        id: r.id,
        titleVi: r.titleVi,
        kind: "lesson",
        lessonId: r.lessonId,
        questionIds: r.questionIds,
        stageSize: 5,
        durationSeconds: 1800,
        passScore: 150,
      }),
    ),
    oddQuestions: ODD_QUESTION_SOURCES.map((s) => s.question),
  };
}

/** Markdown truy ngược: id bài/câu/hình/vòng -> nguồn (sources.md) -> mục research-proposals.md. */
export function buildTraceability(): string {
  const L: string[] = [];
  L.push("# Truy ngược nội dung (content-traceability)");
  L.push("");
  L.push("Sinh tự động bởi `scripts/content/generate-lessons.ts --trace=...` từ `scripts/content/lessons-source.ts`. Không sửa tay.");
  L.push("Nguồn S-xx xem `sources.md`; mục §A/§B xem `research-proposals.md`; quyết định người dùng xem `content-decisions.md`.");
  L.push("Mục không truy được thì không sinh (script dừng nếu thiếu sourceRef/proposalRef).");
  L.push("");
  L.push("## Bài học (lessons.json)");
  L.push("| Bài | Unit | Từ | Nguồn | Mục đề xuất |");
  L.push("|---|---|---|---|---|");
  for (const { sourceRef, lesson } of LESSON_SOURCES) {
    const refs = lesson.words.map((w) => `${w.en}=${WORD_SOURCE[w.en]}`).join(", ");
    const prop = NEW_LESSON_IDS.has(lesson.id) ? "lesson-proposals.md §1" : "§A";
    L.push(`| ${lesson.id} | ${lesson.unit} | ${lesson.words.map((w) => w.en).join(", ")} | ${sourceRef} (${refs}) | ${prop} |`);
  }
  L.push("");
  L.push("## Hình minh họa (public/illustrations)");
  L.push("| Hình | Từ đích | Nguồn nghĩa | Mục đề xuất | Ghi chú |");
  L.push("|---|---|---|---|---|");
  for (const { lesson } of LESSON_SOURCES) {
    if (NEW_LESSON_IDS.has(lesson.id)) continue;
    for (const w of lesson.words) {
      const note =
        w.en === "pizza" || w.en === "pasta"
          ? "Chỉ sửa <desc>/alt cho khớp từ đích (content-decisions #7, D7); hình không đổi"
          : w.en === "kitten"
            ? "Giữ nguyên (content-decisions #7); không đặt cùng câu với cat"
            : "Giữ nguyên";
      L.push(`| ${w.asset.replace("/illustrations/", "")} | ${w.en} | S-00, ${WORD_SOURCE[w.en]} | §A | ${note} |`);
    }
  }
  L.push("");
  L.push("## Unit 5–16 (run 2026-11-29-lessons-unit-5-16)");
  L.push("Từ, câu đề, giải thích, nhiễu, chữ khuyết, độ khó: `lesson-proposals.md` §1–§6 của run này. Quyết định: `content-decisions.md` (CỔNG A: D-1…D-13, D-GR, D-BOOK, 12.1, 12.2; mục \"Đợt duyệt B\" B#1…B#8 thắng chỗ khác nhau). Nguồn S-00, S-05…S-16, S-20, S-21: `sources.md` của run này.");
  L.push("");
  L.push("Thay đổi theo Đợt duyệt B đã áp:");
  L.push("- B#1 (CT-01): choice jam dùng nhiễu chữ juice, milk; câu nghe jam giữ juice, jelly.");
  L.push("- B#2 (IR-01/IR-02, Q1): square: choice/fill \"What is this?\", picture-choice \"Find the square.\", giải thích \"This is a square.\", fill nhận square, a square; alt = <desc>.");
  L.push("- B#3 (CT-08/09, IR-05): vòng lesson-05 ô fill2 → fill1 (square); lesson-11 thêm câu fill \"She's ___ a bike.\" (tranh riding, nhận riding) ở ô fill2.");
  L.push("- B#4 (IR-04, Q2): matching chứa đủ tranh của bài; cặp cấm chỉ áp cho picture-choice và nhiễu.");
  L.push("- B#5: alt tranh mới = <desc>, trừ yogurt \"Two small cups of yogurt.\" (IR-08), zebu \"…on its shoulders.\" (IR-10), cake \"A cake with pink cream and a strawberry on top.\" (IR-09); yams \"Five…\" (IR-03, đã khớp <desc>). Unit 14: alt không lộ đáp án theo CR-1 (`scripts/content/source.ts`).");
  L.push("- C-0 (A) / C-2 (b), 30/11/2026: 12 tranh question, quiz, square, table, zoo, zebu, jam, jelly, yams, yogurt, sliding, driving vẽ lại bằng Stitch (phong cách emoji, sheet c1/c2); shoes ghép hai chiếc Noto 1f45f; alt 13 từ = <desc> mới (thay các ngoại lệ yogurt/zebu/yams ở B#5).");
  L.push("- B#6: phonics Unit 16 \"ends with t\" (IR-12); câu nghe box nhiễu t, p (CT-04).");
  L.push("- B#7: ox difficulty 2; unscramble từ ≥ 8 chữ (question, thirteen, fourteen, volleyball, grandmother) difficulty 3; fill yo-yos difficulty 3; Unit 13 matching 3 cặp (eleven, thirteen, fourteen); giữ \"In the clothes shop\" (Q8).");
  L.push("- B#8: câu nghe \"has the letter\" (Unit 11, 12) hỏi \"Which letter is in the word?\" (IR-13); ô unscramble yo-yos (picture-choice \"Find the yo-yos.\") dùng nhiễu tranh kite, bike (IR-16); S-21 trong sources.md cập nhật.");
  L.push("- Không có sentence-builder hay odd-one-out cho Unit 5–16; mock-exam.json giữ nguyên (D-9).");
  L.push("");
  L.push("| Hình | Từ đích | Bài | Nguồn | Ghi chú |");
  L.push("|---|---|---|---|---|");
  for (const { lesson } of LESSON_SOURCES) {
    if (!NEW_LESSON_IDS.has(lesson.id)) continue;
    for (const w of lesson.words) {
      const reuse = w.asset.includes("/family-");
      const src = reuse ? `S-00, ${WORD_SOURCE[w.en]}` : `S-00, ${WORD_SOURCE[w.en]}, S-21`;
      const note = reuse
        ? "Tái dùng, không sửa file (D-8); alt CR-1 không lộ đáp án (B#5)"
        : "Mới, tạo bằng Google Stitch (D-13), không sửa hình";
      L.push(`| ${w.asset.replace("/illustrations/", "")} | ${w.en} | ${lesson.id} | ${src} | ${note} |`);
    }
  }
  L.push("| book.svg, ruler.svg, banana.svg, apple.svg | (nhiễu tranh) | lesson-05, lesson-07 | có sẵn | Chỉ làm nhiễu tranh (lesson-proposals.md §3); alt = <desc> |");
  L.push("");
  L.push("## Câu của bài (lesson-questions.json)");
  L.push("| Id | Dạng | Bài | Nguồn | Mục đề xuất |");
  L.push("|---|---|---|---|---|");
  for (const { sourceRef, proposalRef, question } of LESSON_QUESTION_SOURCES) {
    L.push(`| ${question.id} | ${question.kind} | ${question.lessonId} | ${sourceRef} | ${proposalRef} |`);
  }
  L.push("");
  L.push("## Sentence builder (lesson-questions.json, run 2026-11-28-sentence-builder)");
  L.push("Nguồn S-16…S-25 xem `sources.md` của run 2026-11-28-sentence-builder; câu đề xuất xem `.ai/research/2026-11-28-sentence-builder/sentence-patterns-proposal.md`.");
  L.push("Quyết định: `content-decisions.md` #1–#4 (bỏ sb-u4-03, sb-u3-05; cách xếp vô nghĩa theo `nonsense-orders-proposal.md`), plan D-1, D-6.");
  L.push("");
  L.push("| Id | Bài | Câu | Thẻ | Cách xếp vô nghĩa | Nguồn | Mục đề xuất |");
  L.push("|---|---|---|---|---|---|---|");
  for (const { sourceRef, proposalRef, question } of SENTENCE_QUESTION_SOURCES) {
    if (question.kind !== "sentence-builder") continue;
    const text = question.words.join(" ") + question.endPunctuation;
    const nonsense = (question.nonsenseOrders ?? [])
      .map((o) => o.join(" ") + question.endPunctuation)
      .join("; ");
    L.push(`| ${question.id} | ${question.lessonId} | ${text} | ${question.words.length} | ${nonsense || "none"} | ${sourceRef} | ${proposalRef} |`);
  }
  L.push("");
  L.push("## Nghe rồi ghép chữ (lesson-questions.json, run 2026-12-01-listen-and-spell)");
  L.push("Đề xuất: `listen-spell-proposals.md` (= bảng mục 4 `content-decisions-proposal.md`). Quyết định: `content-decisions.md` (Cổng A \"duyệt hết\" P-2, C-1…C-8; \"Đợt duyệt B\" 01/12/2026). Nguồn S-00 (dữ liệu nội bộ), không câu mới, không từ mới.");
  L.push("Câu nguồn chép nguyên văn từ trường gốc; câu bị thay vẫn ở ngân hàng câu (C-5b). Không vào đề thi thử (C-6).");
  L.push("");
  L.push("| Id | Bài | Biến thể | Từ | Câu nguồn | Văn bản nghe | Câu bị thay (vòng) | Quyết định | Nguồn | Mục đề xuất |");
  L.push("|---|---|---|---|---|---|---|---|---|---|");
  for (const { sourceRef, proposalRef, speechRef, replacesId, question } of LISTEN_SPELL_QUESTION_SOURCES) {
    if (question.kind !== "listen-spell") continue;
    L.push(`| ${question.id} | ${question.lessonId} | ${question.variant} | ${question.answerEn} | ${speechRef ?? "–"} | ${question.speechTextEn} | ${replacesId} | ${listenSpellDecisions(question.id)} | ${sourceRef} | ${proposalRef} |`);
  }
  L.push("");
  L.push("## Câu odd-one-out (odd-questions.json)");
  L.push("| Id | Mục đề xuất | Nguồn | Id câu cũ (questions.json) | Quyết định |");
  L.push("|---|---|---|---|---|");
  for (const { sourceRef, proposalRef, legacyRefs, question } of ODD_QUESTION_SOURCES) {
    const note = proposalRef.endsWith("OO-09") ? "#4: nguồn = câu cũ colors + S-05 (bike)" : "Đợt 1 được duyệt";
    L.push(`| ${question.id} | ${proposalRef} | ${sourceRef} | ${legacyRefs.join(", ") || "-"} | ${note} |`);
  }
  L.push("");
  L.push("## Đề thi thử (mock-exam.json)");
  L.push("| Tệp | Nguồn | Mục đề xuất | Quyết định |");
  L.push("|---|---|---|---|");
  L.push("| src/data/mock-exam.json | S-00 (câu g- và odd-one-out đã truy ở các mục trên) | - | content-decisions.md, mục Đề thi thử: 20 câu, 15 phút, nguồn câu g- + odd-one-out, lưu 5 lần tốt nhất trên thiết bị; thông số thiết kế riêng, không phải quy chế IOE |");
  L.push("");
  L.push("## Vòng bài (lesson-rounds.json)");
  L.push("| Vòng | Bài | Nguồn | Câu của bài | Câu ôn (tham chiếu id) |");
  L.push("|---|---|---|---|---|");
  for (const r of LESSON_ROUND_SOURCES) {
    const own = r.questionIds.filter((id) => !r.reviewIds.includes(id));
    L.push(`| ${r.id} | ${r.lessonId} | ${r.sourceRef} | ${own.length}: ${own.join(", ")} | ${r.reviewIds.join(", ")} |`);
  }
  L.push("");
  return L.join("\n");
}

function main(): void {
  const dryRun = process.argv.includes("--dry-run");
  const traceArg = process.argv.find((a) => a.startsWith("--trace="));
  const errors = checkSources((p) => existsSync(join(PUBLIC_DIR, p)));
  const legacy = new Set<string>(
    (JSON.parse(readFileSync(join(OUT_DIR, "questions.json"), "utf8")) as Question[]).map((q) => q.id),
  );
  for (const r of LESSON_ROUND_SOURCES) {
    for (const id of r.reviewIds) {
      if (!id.startsWith("g-") && !legacy.has(id)) errors.push(`Vòng ${r.id}: câu ôn ${id} không có trong questions.json`);
    }
  }
  for (const o of ODD_QUESTION_SOURCES) {
    for (const id of o.legacyRefs) {
      if (!legacy.has(id)) errors.push(`Câu ${o.question.id}: legacyRef ${id} không có trong questions.json`);
    }
  }
  if (errors.length > 0) {
    console.error("DỪNG: nguồn bài học không hợp lệ:\n- " + errors.join("\n- "));
    process.exit(1);
  }

  const data = buildLessonData();
  if (traceArg) {
    const target = traceArg.slice("--trace=".length);
    writeFileSync(target, buildTraceability(), "utf8");
    console.log(`Đã ghi ${target}`);
  }
  const files: Array<[string, unknown]> = [
    ["lessons.json", data.lessons],
    ["lesson-questions.json", data.lessonQuestions],
    ["lesson-rounds.json", data.lessonRounds],
    ["odd-questions.json", data.oddQuestions],
  ];

  if (dryRun) {
    for (const [name, value] of files) {
      console.log(`--- ${name} (${Array.isArray(value) ? value.length : 0} mục) ---`);
      console.log(JSON.stringify(value, null, 2));
    }
    console.log("[dry-run] Không ghi file.");
    return;
  }

  if (data.lessonQuestions.length === 0 || data.lessonRounds.length === 0) {
    console.error(
      "DỪNG: chưa có câu hỏi/vòng đã duyệt (chờ cổng duyệt nội dung). Không ghi file.",
    );
    process.exit(1);
  }
  for (const [name, value] of files) {
    writeFileSync(join(OUT_DIR, name), JSON.stringify(value, null, 2) + "\n", "utf8");
    console.log(`Đã ghi src/data/${name}`);
  }
}

main();
