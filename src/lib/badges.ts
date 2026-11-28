// Huy hiệu tính thuần từ Progress (R6). Chỉ trên thiết bị, không có bảng toàn quốc.
import type { Progress } from "@/types";
import { ROUNDS } from "@/data";
import { MAX_ROUND_SCORE, PASS_SCORE, isLessonRoundId } from "./engine";

/** Số bài học có huy hiệu (lesson-01…lesson-04). */
export const LESSON_BADGE_COUNT = 4;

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

  const lessonBadges: Badge[] = Array.from(
    { length: LESSON_BADGE_COUNT },
    (_, i) => {
      const n = i + 1;
      const best = progress.bestByRound[`lesson-${String(n).padStart(2, "0")}`];
      return {
        id: `lesson-${n}-done`,
        titleVi: `Hoàn thành Bài ${n}`,
        descriptionVi: `Đạt từ ${PASS_SCORE} điểm ở vòng Bài ${n}.`,
        earned: !!best && best.score >= PASS_SCORE,
      };
    }
  );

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
