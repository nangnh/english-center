// T-6 (REQ-7, REQ-8): chấm điểm, combo, thưởng nhanh, sao, kỷ lục theo P-3.
import { describe, expect, it } from "vitest";
import {
  applyAnswer,
  createRunState,
  isFastAnswer,
  isNewRecord,
  multiplierFor,
  starsFor,
  type AnswerOutcome,
} from "@/lib/games/scoring";
import {
  BASE_POINTS,
  BONUS_SECONDS_PER_CORRECT,
  FAST_MS,
  MAX_BONUS_SECONDS_PER_TURN,
  SPEED_BONUS,
  STAR_THRESHOLDS,
  TRACK_NODES,
} from "@/lib/games/rules";
import type { GameId, GameRunState } from "@/types/games";

const SLOW = 10_000;

function play(answers: { correct: boolean; responseMs?: number }[]) {
  let state: GameRunState = createRunState();
  const outcomes: AnswerOutcome[] = [];
  for (const a of answers) {
    const o = applyAnswer(state, { correct: a.correct, responseMs: a.responseMs ?? SLOW });
    outcomes.push(o);
    state = o.state;
  }
  return { state, outcomes };
}

const right = (n: number, responseMs = SLOW) =>
  Array.from({ length: n }, () => ({ correct: true, responseMs }));

describe("hằng số theo P-3", () => {
  it("10 điểm gốc, +5 khi ≤ 3 giây, không cộng giây", () => {
    expect(BASE_POINTS).toBe(10);
    expect(SPEED_BONUS).toBe(5);
    expect(FAST_MS).toBe(3000);
    expect(BONUS_SECONDS_PER_CORRECT).toBe(0);
    expect(MAX_BONUS_SECONDS_PER_TURN).toBe(0);
  });
});

describe("combo", () => {
  it("multiplierFor: 1,2 → x1; 3,4 → x2; 5+ → x3 (tối đa x3)", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 10, 100].map(multiplierFor)).toEqual([1, 1, 1, 2, 2, 3, 3, 3, 3]);
  });

  it("x2 đúng ở câu đúng thứ 3, x3 đúng ở câu thứ 5", () => {
    const { outcomes, state } = play(right(7));
    expect(outcomes.map((o) => o.multiplier)).toEqual([1, 1, 2, 2, 3, 3, 3]);
    expect(outcomes.map((o) => o.points)).toEqual([10, 10, 20, 20, 30, 30, 30]);
    expect(outcomes.map((o) => o.multiplierUp)).toEqual([false, false, true, false, true, false, false]);
    expect(outcomes.map((o) => o.combo)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(state.score).toBe(150);
    expect(state.correctCount).toBe(7);
  });

  it("sai → combo về x1, không trừ điểm; phải đúng lại 3 câu mới x2", () => {
    const { outcomes, state } = play([...right(5), { correct: false }, ...right(3)]);
    const wrong = outcomes[5];
    expect(wrong.multiplier).toBe(1);
    expect(wrong.points).toBe(0);
    expect(wrong.combo).toBe(0);
    expect(wrong.comboLost).toBe(true);
    expect(wrong.state.score).toBe(outcomes[4].state.score); // không trừ điểm
    expect(wrong.state.multiplier).toBe(1);
    expect(wrong.state.streak).toBe(0);
    expect(outcomes.slice(6).map((o) => o.multiplier)).toEqual([1, 1, 2]);
    expect(state.score).toBe(10 + 10 + 20 + 20 + 30 + 0 + 10 + 10 + 20);
    expect(state.wrongCount).toBe(1);
  });

  it("sai khi chưa có combo thì không báo mất combo", () => {
    const { outcomes } = play([{ correct: true }, { correct: false }]);
    expect(outcomes[1].comboLost).toBe(false);
  });
});

describe("thưởng nhanh", () => {
  it("isFastAnswer: 0..3000 ms là nhanh; > 3000, âm, NaN không", () => {
    expect(isFastAnswer(0)).toBe(true);
    expect(isFastAnswer(1500)).toBe(true);
    expect(isFastAnswer(FAST_MS)).toBe(true);
    expect(isFastAnswer(FAST_MS + 1)).toBe(false);
    expect(isFastAnswer(-1)).toBe(false);
    expect(isFastAnswer(Number.NaN)).toBe(false);
    expect(isFastAnswer(Number.POSITIVE_INFINITY)).toBe(false);
  });

  it("đúng nhanh được +5, đúng chậm không", () => {
    const fast = applyAnswer(createRunState(), { correct: true, responseMs: 2000 });
    expect(fast).toMatchObject({ isFast: true, speedBonus: 5, points: 15 });
    expect(fast.state.fastCount).toBe(1);
    const slow = applyAnswer(createRunState(), { correct: true, responseMs: 3001 });
    expect(slow).toMatchObject({ isFast: false, speedBonus: 0, points: 10 });
    expect(slow.state.fastCount).toBe(0);
  });

  it("thưởng nhanh cộng sau khi nhân hệ số (10 × x2 + 5)", () => {
    const { outcomes } = play([...right(2), { correct: true, responseMs: 1000 }]);
    expect(outcomes[2]).toMatchObject({ multiplier: 2, speedBonus: 5, points: 25 });
  });

  it("sai dù nhanh cũng không được thưởng", () => {
    const o = applyAnswer(createRunState(), { correct: false, responseMs: 500 });
    expect(o).toMatchObject({ isFast: false, speedBonus: 0, points: 0 });
    expect(o.state.fastCount).toBe(0);
  });
});

describe("điểm không âm, không cộng giây", () => {
  it("toàn sai → điểm 0", () => {
    const { state, outcomes } = play(Array.from({ length: 12 }, () => ({ correct: false, responseMs: 500 })));
    expect(state.score).toBe(0);
    expect(state.wrongCount).toBe(12);
    expect(state.correctCount).toBe(0);
    for (const o of outcomes) {
      expect(o.points).toBe(0);
      expect(o.state.score).toBeGreaterThanOrEqual(0);
    }
  });

  it("chuỗi đúng/sai lẫn lộn: điểm luôn ≥ 0 và không giảm", () => {
    const seq = [true, false, false, true, true, true, false, true, false, false].map((c, i) => ({
      correct: c,
      responseMs: i % 2 === 0 ? 1000 : 5000,
    }));
    const { outcomes } = play(seq);
    let prev = 0;
    for (const o of outcomes) {
      expect(o.state.score).toBeGreaterThanOrEqual(prev);
      expect(o.points).toBeGreaterThanOrEqual(0);
      prev = o.state.score;
    }
  });

  it("không bao giờ cộng giây thưởng", () => {
    const { state, outcomes } = play(right(20, 500));
    expect(outcomes.every((o) => o.bonusSeconds === 0)).toBe(true);
    expect(state.bonusSecondsTotal).toBe(0);
    expect(applyAnswer(createRunState(), { correct: false, responseMs: 0 }).bonusSeconds).toBe(0);
  });

  it("applyAnswer bất biến: không sửa state cũ", () => {
    const s0 = createRunState();
    const snapshot = { ...s0 };
    applyAnswer(s0, { correct: true, responseMs: 100 });
    applyAnswer(s0, { correct: false, responseMs: 100 });
    expect(s0).toEqual(snapshot);
  });
});

describe("sao 1..3", () => {
  const expected: Record<GameId, { two: number; three: number }> = {
    pairs: { two: 3, three: 6 },
    "listen-find": { two: 5, three: 10 },
    "quick-sentences": { two: 2, three: 4 },
    "missing-word": { two: 4, three: 8 },
  };

  it("ngưỡng khớp P-3", () => {
    expect(STAR_THRESHOLDS).toEqual(expected);
  });

  for (const game of Object.keys(expected) as GameId[]) {
    const t = expected[game];
    it(`${game}: 1★ dưới ${t.two}, 2★ từ ${t.two}, 3★ từ ${t.three}`, () => {
      expect(starsFor(game, 0)).toBe(1);
      expect(starsFor(game, t.two - 1)).toBe(1);
      expect(starsFor(game, t.two)).toBe(2);
      expect(starsFor(game, t.three - 1)).toBe(2);
      expect(starsFor(game, t.three)).toBe(3);
      expect(starsFor(game, t.three + 50)).toBe(3);
    });

    it(`${game}: không bao giờ 0 sao, kể cả giá trị lạ`, () => {
      for (const n of [-5, 0, Number.NaN, Number.NEGATIVE_INFINITY, 1, 2, 3, 7, 11, 999]) {
        const s = starsFor(game, n);
        expect(s).toBeGreaterThanOrEqual(1);
        expect(s).toBeLessThanOrEqual(3);
      }
    });

    it(`${game}: số nấc dải đua = ngưỡng 3★`, () => {
      expect(TRACK_NODES[game]).toBe(t.three);
    });
  }
});

describe("kỷ lục", () => {
  it("lượt đầu (chưa có kỷ lục) luôn là kỷ lục, kể cả 0 điểm", () => {
    expect(isNewRecord(null, { score: 0, correct: 0 })).toBe(true);
    expect(isNewRecord(undefined, { score: 40, correct: 3 })).toBe(true);
  });

  it("cao hơn → true; thấp hơn → false", () => {
    const prev = { score: 100, correct: 6 };
    expect(isNewRecord(prev, { score: 101, correct: 1 })).toBe(true);
    expect(isNewRecord(prev, { score: 99, correct: 20 })).toBe(false);
  });

  it("hòa điểm: nhiều câu đúng hơn mới là kỷ lục; bằng nhau thì không", () => {
    const prev = { score: 100, correct: 6 };
    expect(isNewRecord(prev, { score: 100, correct: 7 })).toBe(true);
    expect(isNewRecord(prev, { score: 100, correct: 6 })).toBe(false);
    expect(isNewRecord(prev, { score: 100, correct: 5 })).toBe(false);
  });
});
