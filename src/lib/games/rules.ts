// Hằng số quy tắc Góc chơi theo P-3 (đã duyệt ở GATE-PLAN 02/12/2026).
// Một chỗ duy nhất để đổi khi người dùng chốt khác; đổi ở đây phải chạy lại test games-*.
import type { GameId } from "@/types/games";

/** Độ dài một lượt chơi (giây). Không cộng giây thưởng. */
export const TURN_SECONDS = 60;
export const TURN_MS = TURN_SECONDS * 1000;

/** Đếm ngược 3-2-1, mỗi nhịp 1 giây, rồi "Go!". */
export const COUNTDOWN_STEPS = 3;
export const COUNTDOWN_STEP_MS = 1000;
export const COUNTDOWN_MS = COUNTDOWN_STEPS * COUNTDOWN_STEP_MS;

/** "Ít giờ": còn ≤ 10 giây thì vòng giờ đổi màu cam và rung nhẹ (CSS). */
export const LOW_TIME_SECONDS = 10;
export const LOW_TIME_MS = LOW_TIME_SECONDS * 1000;

/** Điểm gốc cho một câu/cặp đúng, nhân với hệ số combo. */
export const BASE_POINTS = 10;

/**
 * Bậc combo, xét từ cao xuống: chuỗi đúng liên tiếp (tính cả câu vừa đúng)
 * ≥ minStreak thì áp hệ số. 3 đúng liên tiếp → x2, 5 → x3.
 */
export const COMBO_STEPS: readonly { minStreak: number; multiplier: number }[] = [
  { minStreak: 5, multiplier: 3 },
  { minStreak: 3, multiplier: 2 },
];
export const MAX_MULTIPLIER = 3;

/** Thưởng tốc độ: đúng trong ≤ FAST_MS (không tính lúc dừng) được +SPEED_BONUS điểm. */
export const SPEED_BONUS = 5;
export const FAST_MS = 3000;

/** Sai: combo về x1, không trừ điểm, không trừ giây. */
export const WRONG_PENALTY_POINTS = 0;
export const WRONG_PENALTY_SECONDS = 0;

/** Không cộng giây thưởng (giữ đúng 60 giây). */
export const BONUS_SECONDS_PER_CORRECT = 0;
export const MAX_BONUS_SECONDS_PER_TURN = 0;

/** Ngưỡng sao theo số câu/cặp đúng; dưới ngưỡng 2★ vẫn được 1★ khi xong lượt. */
export const STAR_THRESHOLDS: Readonly<Record<GameId, { two: number; three: number }>> = {
  pairs: { two: 3, three: 6 },
  "listen-find": { two: 5, three: 10 },
  "quick-sentences": { two: 2, three: 4 },
  "missing-word": { two: 4, three: 8 },
};

/** Số nấc trên dải đua = ngưỡng 3★ của trò; xe dừng ở cờ đích khi vượt. */
export const TRACK_NODES: Readonly<Record<GameId, number>> = {
  pairs: STAR_THRESHOLDS.pairs.three,
  "listen-find": STAR_THRESHOLDS["listen-find"].three,
  "quick-sentences": STAR_THRESHOLDS["quick-sentences"].three,
  "missing-word": STAR_THRESHOLDS["missing-word"].three,
};
