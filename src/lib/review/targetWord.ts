// Suy ra "từ đích" của một câu để hiển thị trong sổ ôn tập (REQ-2, C-11).
// Logic thuần: chỉ đọc dữ liệu câu sẵn có, không thêm từ mới, không đọc localStorage.
// Danh sách bài (lessons) nhận qua tham số để test được.
import type { Lesson, MatchingQuestion, PictureChoiceQuestion, Question } from "@/types";
import type { ReviewEntry } from "@/types/review";

export type ReviewTargetType = "word" | "letter" | "sentence";

export interface ReviewTarget {
  text: string;
  type: ReviewTargetType;
}

/** Phần của mục sổ cần cho việc suy ra từ đích (câu nối cặp). */
export type TargetEntry = Pick<ReviewEntry, "focusPairIds">;

const SINGLE_LETTER = /^[A-Za-z]$/;
// Tên file tranh câu p-: tiền tố nhóm (vd colour-green.svg → green).
const FILE_PREFIXES = ["colour-", "color-"];
const FILE_WORD = /^[a-z]+(?:-[a-z]+)*$/;

function classify(raw: string | undefined, type: "word" | "sentence"): ReviewTarget | null {
  const text = raw?.trim() ?? "";
  if (text === "") return null;
  if (type === "word" && SINGLE_LETTER.test(text)) return { text, type: "letter" };
  return { text, type };
}

function correctTextEn(options: { id: string; textEn: string }[], correctId: string) {
  return options.find((o) => o.id === correctId)?.textEn;
}

/** Từ của file tranh: khớp asset với lessons words[].asset, không có thì theo tên file. */
function wordOfAsset(asset: string, lessons: readonly Lesson[]): string | undefined {
  for (const lesson of lessons) {
    const word = lesson.words.find((w) => w.asset === asset);
    if (word) return word.en;
  }
  const file = asset.split("/").pop() ?? "";
  if (!file.toLowerCase().endsWith(".svg")) return undefined;
  let name = file.slice(0, -4).toLowerCase();
  for (const prefix of FILE_PREFIXES) {
    if (name.startsWith(prefix)) name = name.slice(prefix.length);
  }
  return FILE_WORD.test(name) ? name : undefined;
}

function pictureTarget(q: PictureChoiceQuestion, lessons: readonly Lesson[]): ReviewTarget | null {
  const option = q.options.find((o) => o.id === q.correctOptionId);
  if (!option) return null;
  return classify(wordOfAsset(option.asset, lessons), "word");
}

/** Câu nối cặp: chỉ các cặp trong focusPairIds; thiếu hoặc không khớp thì mọi cặp. */
function matchingTargets(q: MatchingQuestion, entry?: TargetEntry): ReviewTarget[] {
  const focus = new Set(entry?.focusPairIds ?? []);
  const focused = q.pairs.filter((p) => focus.has(p.id));
  const pairs = focused.length > 0 ? focused : q.pairs;
  return pairs
    .map((p) => classify(p.leftEn, "word"))
    .filter((t): t is ReviewTarget => t !== null);
}

/**
 * Mọi từ đích của câu (nối cặp có thể nhiều từ). Mảng rỗng khi không suy ra được.
 */
export function targetsOf(
  question: Question,
  lessons: readonly Lesson[],
  entry?: TargetEntry,
): ReviewTarget[] {
  if (question.kind === "matching") return matchingTargets(question, entry);
  const single = singleTarget(question, lessons);
  return single ? [single] : [];
}

function singleTarget(question: Question, lessons: readonly Lesson[]): ReviewTarget | null {
  switch (question.kind) {
    case "spell-fill":
    case "unscramble":
    case "listen-spell":
      return classify(question.answerEn, "word");
    case "fill":
      return classify(question.acceptedAnswers[0], "word");
    case "choice":
    case "odd-one-out":
      return classify(correctTextEn(question.options, question.correctOptionId), "word");
    case "listening-choice":
      // Câu cũ l- có phương án đúng là nghĩa tiếng Việt, nên lấy chữ được đọc.
      return classify(question.speechTextEn, "word");
    case "picture-choice":
      return pictureTarget(question, lessons);
    case "sentence-builder": {
      const words = question.words.map((w) => w.trim()).filter((w) => w !== "");
      if (words.length === 0) return null;
      return { text: words.join(" ") + question.endPunctuation, type: "sentence" };
    }
    case "matching":
      return null; // xử lý ở targetsOf
  }
}

/**
 * Từ đích để hiển thị cho một câu. Nối cặp nhiều từ thì nối bằng ", ".
 * Trả null khi không suy ra được.
 */
export function targetOf(
  question: Question,
  lessons: readonly Lesson[],
  entry?: TargetEntry,
): ReviewTarget | null {
  const targets = targetsOf(question, lessons, entry);
  if (targets.length === 0) return null;
  if (targets.length === 1) return targets[0];
  return { text: targets.map((t) => t.text).join(", "), type: "word" };
}

/**
 * Mục hiển thị trong sổ (CT-1, C-9/C-11): mỗi từ đích một mục riêng. Câu nối chữ cái
 * m-209..m-213 cho mỗi cặp nối sai một mục loại "letter" (hiển thị "chữ X"); không gộp
 * bằng ", " như targetOf. targetOf/targetsOf giữ nguyên.
 */
export function displayTargetsOf(
  question: Question,
  lessons: readonly Lesson[],
  entry?: TargetEntry,
): ReviewTarget[] {
  return targetsOf(question, lessons, entry);
}
