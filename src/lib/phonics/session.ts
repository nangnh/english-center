// Máy trạng thái thuần cho một lượt Luyện âm (REQ-2, REQ-5, REQ-6; P-3, S-4).
// meet (không chấm) -> find -> odd -> done. Không phụ thuộc React, không đồng hồ.
// Lượt dở không lưu (S-4): rời trang là hủy, lượt mới luôn bắt đầu từ Meet.

import type { PhonicsItemStep, PhonicsSet, PhonicsStep } from "@/types/phonics";

/** Điểm mỗi câu đúng (P-3, đã duyệt). */
export const PHONICS_POINTS_PER_ITEM = 10;
/** Số lần kiểm tra tối đa mỗi câu: sai lần 1 được thử lại, lần 2 thì chấm (P-3). */
export const PHONICS_MAX_TRIES = 2;
/** Ngưỡng 2 sao: đúng ≥ 60% số câu; 3 sao khi đúng hết (P-3). */
export const PHONICS_TWO_STAR_RATIO = 0.6;

export type PhonicsStars = 1 | 2 | 3;

/** choosing: đang chọn; retry: sai lần 1, chọn lại (chưa lộ đáp án); graded: đã chấm. */
export type PhonicsPhase = "choosing" | "retry" | "graded";

export interface PhonicsQueueItem {
  id: string;
  step: PhonicsItemStep;
  correctOptionId: string;
}

export interface PhonicsItemResult {
  correct: boolean;
  score: number;
  chosenOptionId: string;
  tries: number;
}

export interface PhonicsSessionState {
  lessonId: string;
  step: PhonicsStep;
  /** Câu chấm điểm theo thứ tự: mọi câu Find rồi mọi câu Odd one out. */
  queue: PhonicsQueueItem[];
  /** Chỉ số câu hiện tại trong queue (ý nghĩa khi step là find/odd). */
  index: number;
  phase: PhonicsPhase;
  selectedOptionId: string | null;
  /** Lựa chọn sai ở lần 1 (để UI rung/đánh dấu), không phải đáp án đúng. */
  lastWrongOptionId: string | null;
  tries: number;
  resultsById: Record<string, PhonicsItemResult>;
  /** Câu đã chuyển sang chế độ thay thế (không phát được âm); không ảnh hưởng điểm. */
  audioFallbackIds: string[];
}

export function createSession(set: PhonicsSet): PhonicsSessionState {
  const toQueue = (step: PhonicsItemStep): PhonicsQueueItem[] =>
    set.items
      .filter((i) => i.step === step)
      .map((i) => ({ id: i.id, step: i.step, correctOptionId: i.correctOptionId }));
  return {
    lessonId: set.lessonId,
    step: "meet",
    queue: [...toQueue("find"), ...toQueue("odd")],
    index: 0,
    phase: "choosing",
    selectedOptionId: null,
    lastWrongOptionId: null,
    tries: 0,
    resultsById: {},
    audioFallbackIds: [],
  };
}

/** Câu hiện tại, hoặc null ở Meet/done. */
export function currentQueueItem(state: PhonicsSessionState): PhonicsQueueItem | null {
  if (state.step === "meet" || state.step === "done") return null;
  return state.queue[state.index] ?? null;
}

/** Chọn một tranh (đổi ý được) khi chưa chấm. */
export function select(state: PhonicsSessionState, optionId: string): PhonicsSessionState {
  if (!currentQueueItem(state) || state.phase === "graded") return state;
  return { ...state, selectedOptionId: optionId };
}

/**
 * Kiểm tra lựa chọn. Đúng -> chấm đủ điểm (kể cả ở lần 2, giống engineReducer).
 * Sai lần 1 -> "retry", bỏ chọn, không lộ đáp án. Sai lần 2 -> chấm 0 điểm.
 */
export function check(state: PhonicsSessionState): PhonicsSessionState {
  const item = currentQueueItem(state);
  if (!item || state.phase === "graded" || state.selectedOptionId === null) return state;
  const chosen = state.selectedOptionId;
  const tries = state.tries + 1;
  const correct = chosen === item.correctOptionId;
  if (!correct && tries < PHONICS_MAX_TRIES) {
    return {
      ...state,
      phase: "retry",
      tries,
      selectedOptionId: null,
      lastWrongOptionId: chosen,
    };
  }
  return {
    ...state,
    phase: "graded",
    tries,
    resultsById: {
      ...state.resultsById,
      [item.id]: {
        correct,
        score: correct ? PHONICS_POINTS_PER_ITEM : 0,
        chosenOptionId: chosen,
        tries,
      },
    },
  };
}

/** Sang bước/câu tiếp: Meet luôn đi tiếp được; câu chấm điểm chỉ đi tiếp sau khi đã chấm. */
export function next(state: PhonicsSessionState): PhonicsSessionState {
  const fresh = {
    phase: "choosing" as const,
    selectedOptionId: null,
    lastWrongOptionId: null,
    tries: 0,
  };
  if (state.step === "done") return state;
  if (state.step === "meet") {
    const first = state.queue[0];
    return first
      ? { ...state, ...fresh, step: first.step, index: 0 }
      : { ...state, ...fresh, step: "done" };
  }
  if (state.phase !== "graded") return state;
  const nextIndex = state.index + 1;
  const nextItem = state.queue[nextIndex];
  if (!nextItem) return { ...state, ...fresh, step: "done", index: nextIndex };
  return { ...state, ...fresh, step: nextItem.step, index: nextIndex };
}

/** Ghi nhận câu dùng chế độ thay thế; không đổi điểm hay trạng thái chấm. */
export function markAudioFallback(
  state: PhonicsSessionState,
  itemId: string
): PhonicsSessionState {
  if (state.audioFallbackIds.includes(itemId)) return state;
  return { ...state, audioFallbackIds: [...state.audioFallbackIds, itemId] };
}

/** Sao theo P-3: 3 khi đúng hết, 2 khi ≥ 60%, 1 còn lại (kể cả total = 0). */
export function starsFor(correct: number, total: number): PhonicsStars {
  if (total <= 0) return 1;
  if (correct >= total) return 3;
  if (correct / total >= PHONICS_TWO_STAR_RATIO) return 2;
  return 1;
}

export interface PhonicsSummary {
  correct: number;
  total: number;
  score: number;
  maxScore: number;
  stars: PhonicsStars;
}

export function summary(state: PhonicsSessionState): PhonicsSummary {
  const total = state.queue.length;
  const results = state.queue
    .map((q) => state.resultsById[q.id])
    .filter((r): r is PhonicsItemResult => r !== undefined);
  const correct = results.filter((r) => r.correct).length;
  return {
    correct,
    total,
    score: results.reduce((s, r) => s + r.score, 0),
    maxScore: total * PHONICS_POINTS_PER_ITEM,
    stars: starsFor(correct, total),
  };
}

export type PhonicsAction =
  | { type: "SELECT"; optionId: string }
  | { type: "CHECK" }
  | { type: "NEXT" }
  | { type: "AUDIO_FALLBACK"; itemId: string }
  | { type: "RESTART"; set: PhonicsSet };

/** Reducer tiện dùng với useReducer; mỗi action gọi hàm thuần tương ứng. */
export function phonicsReducer(
  state: PhonicsSessionState,
  action: PhonicsAction
): PhonicsSessionState {
  switch (action.type) {
    case "SELECT":
      return select(state, action.optionId);
    case "CHECK":
      return check(state);
    case "NEXT":
      return next(state);
    case "AUDIO_FALLBACK":
      return markAudioFallback(state, action.itemId);
    case "RESTART":
      return createSession(action.set);
  }
}
