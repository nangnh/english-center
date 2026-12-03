// Chấm điểm thuần cho Góc chơi theo P-3 (REQ-7, REQ-8). Không phụ thuộc React.
// Không ảnh hưởng điểm/tiến bộ học (src/lib/scoring.ts, storage.ts).
import type { GameId, GameRecord, GameResult, GameRunState } from "@/types/games";
import {
  BASE_POINTS,
  BONUS_SECONDS_PER_CORRECT,
  COMBO_STEPS,
  FAST_MS,
  MAX_BONUS_SECONDS_PER_TURN,
  MAX_MULTIPLIER,
  SPEED_BONUS,
  STAR_THRESHOLDS,
  WRONG_PENALTY_POINTS,
} from "./rules";

export interface AnswerInput {
  correct: boolean;
  /** Thời gian trả lời đã loại lúc tạm dừng/chờ âm thanh (ms). */
  responseMs: number;
}

export interface AnswerOutcome {
  state: GameRunState;
  /** Điểm cộng của lần trả lời này (gốc × hệ số + thưởng tốc độ), ≥ 0. */
  points: number;
  multiplier: number; // hệ số đã áp cho lần này (1 khi sai)
  speedBonus: number; // 0 hoặc SPEED_BONUS
  isFast: boolean;
  combo: number; // chuỗi đúng liên tiếp sau lần này
  /** true khi lần này nâng hệ số (để UI hiện "Combo x2/x3"). */
  multiplierUp: boolean;
  /** true khi một chuỗi đang có hệ số > 1 bị mất do sai. */
  comboLost: boolean;
  bonusSeconds: number; // giây thưởng cộng thêm (theo P-3 luôn 0)
}

export function createRunState(): GameRunState {
  return {
    score: 0,
    streak: 0,
    multiplier: 1,
    correctCount: 0,
    wrongCount: 0,
    fastCount: 0,
    bonusSecondsTotal: 0,
  };
}

/** Hệ số combo cho chuỗi đúng liên tiếp `streak` (tính cả câu vừa đúng). */
export function multiplierFor(streak: number): number {
  for (const step of COMBO_STEPS) {
    if (streak >= step.minStreak) return Math.min(MAX_MULTIPLIER, step.multiplier);
  }
  return 1;
}

/** Nhanh khi 0 ≤ responseMs ≤ FAST_MS. Giá trị không hợp lệ (NaN, âm) không được thưởng. */
export function isFastAnswer(responseMs: number): boolean {
  return Number.isFinite(responseMs) && responseMs >= 0 && responseMs <= FAST_MS;
}

/** Áp một lần trả lời vào lượt. Bất biến: trả state mới. */
export function applyAnswer(state: GameRunState, input: AnswerInput): AnswerOutcome {
  if (!input.correct) {
    const next: GameRunState = {
      ...state,
      score: Math.max(0, state.score - WRONG_PENALTY_POINTS),
      streak: 0,
      multiplier: 1,
      wrongCount: state.wrongCount + 1,
    };
    return {
      state: next,
      points: 0,
      multiplier: 1,
      speedBonus: 0,
      isFast: false,
      combo: 0,
      multiplierUp: false,
      comboLost: state.multiplier > 1,
      bonusSeconds: 0,
    };
  }

  const streak = state.streak + 1;
  const multiplier = multiplierFor(streak);
  const isFast = isFastAnswer(input.responseMs);
  const speedBonus = isFast ? SPEED_BONUS : 0;
  const points = Math.max(0, BASE_POINTS * multiplier + speedBonus);
  const bonusSeconds = Math.max(
    0,
    Math.min(BONUS_SECONDS_PER_CORRECT, MAX_BONUS_SECONDS_PER_TURN - state.bonusSecondsTotal)
  );

  const next: GameRunState = {
    ...state,
    score: Math.max(0, state.score + points),
    streak,
    multiplier,
    correctCount: state.correctCount + 1,
    fastCount: state.fastCount + (isFast ? 1 : 0),
    bonusSecondsTotal: state.bonusSecondsTotal + bonusSeconds,
  };
  return {
    state: next,
    points,
    multiplier,
    speedBonus,
    isFast,
    combo: streak,
    multiplierUp: multiplier > state.multiplier,
    comboLost: false,
    bonusSeconds,
  };
}

/** Số sao 1..3 theo số câu/cặp đúng; lượt đã xong luôn ≥ 1 sao. */
export function starsFor(game: GameId, correctCount: number): 1 | 2 | 3 {
  const t = STAR_THRESHOLDS[game];
  const n = Number.isFinite(correctCount) ? correctCount : 0;
  if (n >= t.three) return 3;
  if (n >= t.two) return 2;
  return 1;
}

/**
 * Kỷ lục mới khi chưa có kỷ lục (lượt đầu luôn là kỷ lục), điểm cao hơn,
 * hoặc hòa điểm mà nhiều câu/cặp đúng hơn (S-2).
 */
export function isNewRecord(
  prev: Pick<GameRecord, "score" | "correct"> | null | undefined,
  result: GameResult
): boolean {
  if (!prev) return true;
  if (result.score !== prev.score) return result.score > prev.score;
  return result.correct > prev.correct;
}
