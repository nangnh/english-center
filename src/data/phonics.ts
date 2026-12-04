// Nạp bộ Luyện âm từ JSON cục bộ (sinh bởi scripts/content/generate-phonics.ts,
// không sửa tay). Tách khỏi src/data/index.ts: câu phonics không vào ALL_QUESTIONS.
import type { PhonicsSet } from "@/types/phonics";
import phonicsJson from "./phonics.json";

export const PHONICS_SETS: readonly PhonicsSet[] = phonicsJson as unknown as PhonicsSet[];

const BY_LESSON = new Map(PHONICS_SETS.map((s) => [s.lessonId, s]));
const BY_UNIT = new Map(PHONICS_SETS.map((s) => [s.unit, s]));

/** Bộ âm theo lessonId ("lesson-02") hoặc số Unit (2). Không có thì undefined. */
export function getPhonicsSet(key: string | number): PhonicsSet | undefined {
  return typeof key === "number" ? BY_UNIT.get(key) : BY_LESSON.get(key);
}
