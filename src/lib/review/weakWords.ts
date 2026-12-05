// Gộp sổ ôn tập theo từ đích cho trang Tiến bộ (REQ-9, P-22).
// Logic thuần: nhận mục sổ, hàm tra câu và danh sách bài qua tham số.
import type { Lesson, Question } from "@/types";
import type { ReviewEntry } from "@/types/review";
import { targetsOf, type ReviewTargetType } from "./targetWord";

export interface WeakWord {
  text: string;
  type: ReviewTargetType;
  /** Tổng số lần sai của các câu cùng từ. */
  wrongCount: number;
  /** Số câu trong sổ có từ này. */
  questionCount: number;
  questionIds: string[];
}

function groupKey(type: ReviewTargetType, text: string): string {
  // Chỉ từ ('word') gộp không phân biệt hoa thường; chữ cái và câu giữ nguyên.
  return `${type}:${type === "word" ? text.toLowerCase() : text}`;
}

/**
 * Danh sách từ yếu: gộp theo (type, text), cộng wrongCount, đếm số câu.
 * Bỏ id không còn trong ngân hàng và câu không suy ra được từ đích.
 * Sắp sai nhiều trước, hòa theo chữ cái.
 */
export function weakWords(
  entries: Readonly<Record<string, ReviewEntry>>,
  getQuestion: (id: string) => Question | undefined,
  lessons: readonly Lesson[],
): WeakWord[] {
  const groups = new Map<string, WeakWord>();
  // Duyệt theo id để chữ hiển thị của nhóm ổn định.
  const ids = Object.keys(entries).sort();
  for (const id of ids) {
    const entry = entries[id];
    const question = getQuestion(id);
    if (!entry || !question) continue;
    const count = Number.isFinite(entry.wrongCount) ? Math.max(0, entry.wrongCount) : 0;
    const seen = new Set<string>();
    for (const target of targetsOf(question, lessons, entry)) {
      const key = groupKey(target.type, target.text);
      if (seen.has(key)) continue; // một câu không cộng hai lần cho cùng từ
      seen.add(key);
      const group = groups.get(key);
      if (group) {
        group.wrongCount += count;
        group.questionCount += 1;
        group.questionIds.push(id);
      } else {
        groups.set(key, {
          text: target.text,
          type: target.type,
          wrongCount: count,
          questionCount: 1,
          questionIds: [id],
        });
      }
    }
  }
  return [...groups.values()].sort(
    (a, b) =>
      b.wrongCount - a.wrongCount ||
      a.text.localeCompare(b.text, "en", { sensitivity: "base" }) ||
      a.type.localeCompare(b.type) ||
      a.text.localeCompare(b.text),
  );
}
