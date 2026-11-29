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
  WORD_SOURCE,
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
    if (question.kind === "spell-fill" || question.kind === "unscramble") {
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
    L.push(`| ${lesson.id} | ${lesson.unit} | ${lesson.words.map((w) => w.en).join(", ")} | ${sourceRef} (${refs}) | §A |`);
  }
  L.push("");
  L.push("## Hình minh họa (public/illustrations)");
  L.push("| Hình | Từ đích | Nguồn nghĩa | Mục đề xuất | Ghi chú |");
  L.push("|---|---|---|---|---|");
  for (const { lesson } of LESSON_SOURCES) {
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
