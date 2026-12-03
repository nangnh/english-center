// Pool từ của Góc chơi: chỉ lấy từ LESSONS (src/data/lessons.json), không tự thêm từ.
// Chỉ đọc progress (P-4), không ghi.
import type { Progress } from "@/types";
import type { GameId, GameWord, LessonId, LessonSelection } from "@/types/games";
import { LESSONS } from "@/data";
import { lessonRoundId } from "@/lib/badges";

/** Bài mặc định cho Trộn khi trẻ chưa học bài nào (P-4). */
export const DEFAULT_LESSON_ID: LessonId = "lesson-01";

/** Id các bài theo thứ tự Unit. */
export const LESSON_IDS_IN_ORDER: readonly LessonId[] = [...LESSONS]
  .sort((a, b) => a.unit - b.unit)
  .map((l) => l.id as LessonId);

function isKnownLesson(id: string): id is LessonId {
  return LESSON_IDS_IN_ORDER.includes(id as LessonId);
}

/** Từ của một bài: en/asset/alt lấy nguyên từ LESSONS. Bài không tồn tại → []. */
export function wordsOf(lessonId: string): GameWord[] {
  const lesson = LESSONS.find((l) => l.id === lessonId);
  if (!lesson) return [];
  return lesson.words.map((w) => ({
    lessonId: lesson.id as LessonId,
    en: w.en,
    asset: w.asset,
    alt: w.alt,
  }));
}

/**
 * "Bài đã học" theo P-4: bài có ít nhất một lượt trong progress.bestByRound
 * (khóa = lessonRoundId của bài), không cần đạt 150 điểm. Thứ tự theo Unit.
 */
export function learnedLessonIds(progress: Pick<Progress, "bestByRound">): LessonId[] {
  return LESSON_IDS_IN_ORDER.filter((id) =>
    Object.prototype.hasOwnProperty.call(progress.bestByRound, lessonRoundId({ id })),
  );
}

export interface ResolveOptions {
  /** Bài được phép cho trò này (vd trò câu chỉ bài có câu đã duyệt, C-2). Mặc định: mọi bài. */
  eligible?: (lessonId: LessonId) => boolean;
}

/**
 * Lựa chọn bài → danh sách bài dùng cho lượt chơi.
 * - Một bài: [bài] nếu bài tồn tại và được phép, không thì [].
 * - Trộn: các bài đã học (được phép); chưa có → [lesson-01] (hoặc bài được phép đầu tiên
 *   nếu lesson-01 không được phép cho trò này).
 * Tham số `game` giữ để catalog truyền vào; trò từ không lọc thêm theo trò.
 */
export function resolveSelection(
  selection: LessonSelection,
  progress: Pick<Progress, "bestByRound">,
  _game?: GameId,
  options: ResolveOptions = {},
): LessonId[] {
  const eligible = options.eligible ?? (() => true);
  if (selection !== "mix") {
    return isKnownLesson(selection) && eligible(selection) ? [selection] : [];
  }
  const learned = learnedLessonIds(progress).filter(eligible);
  if (learned.length > 0) return learned;
  if (eligible(DEFAULT_LESSON_ID)) return [DEFAULT_LESSON_ID];
  const first = LESSON_IDS_IN_ORDER.find(eligible);
  return first ? [first] : [];
}

/** Gộp từ của các bài (giữ thứ tự bài, bỏ từ trùng chữ). */
export function poolOf(lessonIds: readonly string[]): GameWord[] {
  const seen = new Set<string>();
  const pool: GameWord[] = [];
  for (const id of lessonIds) {
    for (const w of wordsOf(id)) {
      if (seen.has(w.en)) continue;
      seen.add(w.en);
      pool.push(w);
    }
  }
  return pool;
}

/**
 * Nhóm từ có tranh dễ nhầm, không được cùng một bàn Lật thẻ hay cùng một câu Nghe và tìm
 * (chủ yếu khi Trộn nhiều bài).
 * Đã duyệt ở GATE-CONTENT (C-8):
 * - "bike" (lesson-02) và "riding" (lesson-11): cả hai tranh đều là xe đạp.
 * - "ox" (lesson-06) và "zebu" (lesson-10): hai tranh bò dễ nhầm.
 */
export const CONFUSABLE_PICTURE_GROUPS: readonly (readonly string[])[] = [
  ["bike", "riding"],
  ["ox", "zebu"],
];

/** Hai từ có tranh dễ nhầm (cùng nhóm ở CONFUSABLE_PICTURE_GROUPS hoặc cùng file tranh). */
export function areConfusable(a: GameWord, b: GameWord): boolean {
  if (a.en === b.en) return false;
  if (a.asset === b.asset) return true;
  return CONFUSABLE_PICTURE_GROUPS.some((g) => g.includes(a.en) && g.includes(b.en));
}

/** Chọn lần lượt theo thứ tự `candidates`, bỏ từ trùng chữ hoặc dễ nhầm với từ đã chọn. */
export function pickDistinct(
  candidates: readonly GameWord[],
  max: number,
  taken: readonly GameWord[] = [],
): GameWord[] {
  const chosen: GameWord[] = [];
  for (const w of candidates) {
    if (chosen.length >= max) break;
    const all = [...taken, ...chosen];
    if (all.some((c) => c.en === w.en || areConfusable(c, w))) continue;
    chosen.push(w);
  }
  return chosen;
}
