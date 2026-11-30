// Huy hiệu tính thuần từ Progress (R6). Chỉ trên thiết bị, không có bảng toàn quốc.
import type { Lesson, Progress } from "@/types";
import { LESSONS, LESSON_ROUNDS, ROUNDS } from "@/data";
import { MAX_ROUND_SCORE, PASS_SCORE, isLessonRoundId } from "./engine";

/** Số bài học có huy hiệu: mỗi bài trong LESSONS một huy hiệu. */
export const LESSON_BADGE_COUNT = LESSONS.length;

/**
 * Id vòng bài của một bài học: tra LESSON_ROUNDS theo lessonId, mặc định id vòng
 * = id bài. Nguồn duy nhất cho huy hiệu, dấu "đã xong" ở /lessons và bảng /progress
 * (CR-3), để ba nơi không lệch nhau nếu id vòng khác id bài.
 */
export function lessonRoundId(lesson: Pick<Lesson, "id">): string {
  return LESSON_ROUNDS.find((r) => r.lessonId === lesson.id)?.id ?? lesson.id;
}

/** Bài theo thứ tự Unit; mỗi bài gắn với vòng bài của nó. */
const LESSON_BADGE_SOURCES = [...LESSONS]
  .sort((a, b) => a.unit - b.unit)
  .map((lesson) => ({
    unit: lesson.unit,
    roundId: lessonRoundId(lesson),
  }));

export interface Badge {
  id: string;
  titleVi: string;
  descriptionVi: string;
  earned: boolean;
}

export function computeBadges(progress: Progress): Badge[] {
  // Huy hiệu vòng thi chỉ tính vòng thi, không tính vòng bài.
  const bests = Object.entries(progress.bestByRound)
    .filter(([id]) => !isLessonRoundId(id))
    .map(([, best]) => best);
  const passedCount = bests.filter((b) => b.score >= 150).length;
  const perfectCount = bests.filter((b) => b.score >= MAX_ROUND_SCORE).length;
  const unlockedCount = progress.unlockedRoundIds.length;
  const attemptCount = progress.attempts.length;

  const lessonBadges: Badge[] = LESSON_BADGE_SOURCES.map(({ unit, roundId }) => {
    const best = progress.bestByRound[roundId];
    return {
      id: `lesson-${unit}-done`,
      titleVi: `Hoàn thành Bài ${unit}`,
      descriptionVi: `Đạt từ ${PASS_SCORE} điểm ở vòng Bài ${unit}.`,
      earned: !!best && best.score >= PASS_SCORE,
    };
  });

  return [
    {
      id: "first-step",
      titleVi: "Mầm xanh",
      descriptionVi: "Hoàn thành lượt chơi đầu tiên.",
      earned: attemptCount >= 1,
    },
    {
      id: "first-pass",
      titleVi: "Nụ hoa",
      descriptionVi: "Đạt từ 150 điểm ở một vòng.",
      earned: passedCount >= 1,
    },
    {
      id: "three-pass",
      titleVi: "Khóm hoa",
      descriptionVi: "Qua được 3 vòng.",
      earned: passedCount >= 3,
    },
    {
      id: "half-garden",
      titleVi: "Vườn nhỏ",
      descriptionVi: "Mở khóa ít nhất 4 vòng.",
      earned: unlockedCount >= 4,
    },
    {
      id: "perfect",
      titleVi: "Hoa vàng rực rỡ",
      descriptionVi: `Đạt điểm tuyệt đối ${MAX_ROUND_SCORE} ở một vòng.`,
      earned: perfectCount >= 1,
    },
    {
      id: "all-rounds",
      titleVi: "Vườn nở rộ",
      descriptionVi: "Mở khóa toàn bộ các vòng.",
      earned: unlockedCount >= ROUNDS.length,
    },
    ...lessonBadges,
  ];
}

/** Bảng thành tích local: các vòng đã có best, sắp theo điểm giảm dần rồi thời gian. */
export function leaderboardRows(progress: Progress): Array<{
  roundId: string;
  score: number;
  timeMs: number;
}> {
  return Object.entries(progress.bestByRound)
    .map(([roundId, best]) => ({
      roundId,
      score: best.score,
      timeMs: best.timeMs,
    }))
    .sort((a, b) => b.score - a.score || a.timeMs - b.timeMs);
}
