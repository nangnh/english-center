// Máy trạng thái đồng hồ thuần cho Góc chơi (REQ-5, REQ-6).
// Không setInterval, không Date.now: mọi hàm nhận nowMs do hook truyền vào.
// Trạng thái bất biến: mỗi thao tác trả ClockState mới.
//
// Mô hình: đếm "thời gian hoạt động" (activeMs) chỉ khi không còn lý do dừng nào.
// Dòng thời gian hoạt động = COUNTDOWN_MS (3-2-1) rồi TURN_MS (60 giây) rồi ended.
// Dừng áp dụng cả lúc đếm ngược (vd tab bị ẩn thì 3-2-1 cũng đứng).
import type { ClockPhase, CountdownStep, PauseReason } from "@/types/games";
import { COUNTDOWN_MS, COUNTDOWN_STEP_MS, COUNTDOWN_STEPS, LOW_TIME_MS, TURN_MS } from "./rules";

export interface ClockState {
  started: boolean; // đã gọi startCountdown
  /** activeMs tích lũy tới mốc `segmentStartMs` (hoặc tới lúc bắt đầu dừng). */
  accumulatedMs: number;
  /** Mốc bắt đầu đoạn đang chạy; null khi đang dừng hoặc chưa bắt đầu. */
  segmentStartMs: number | null;
  pauseReasons: PauseReason[];
  createdAtMs: number;
}

export interface ClockSnapshot {
  phase: ClockPhase;
  /** Nhịp 3|2|1 khi phase "countdown"; null ở phase khác. */
  countdownStep: CountdownStep | null;
  remainingMs: number; // ≥ 0; TURN_MS trong idle/countdown
  remainingSeconds: number; // làm tròn lên, để hiển thị
  isLow: boolean; // running và remainingMs ≤ LOW_TIME_MS
  paused: boolean; // còn ít nhất một lý do dừng
  pauseReasons: PauseReason[];
  /** Thời gian chơi hoạt động kể từ "Go!" (không tính lúc dừng), 0..TURN_MS. */
  playElapsedMs: number;
}

const TOTAL_MS = COUNTDOWN_MS + TURN_MS;

/** Tạo đồng hồ ở trạng thái idle (chưa đếm ngược). */
export function createClock(nowMs: number): ClockState {
  return {
    started: false,
    accumulatedMs: 0,
    segmentStartMs: null,
    pauseReasons: [],
    createdAtMs: nowMs,
  };
}

/** Bắt đầu (hoặc bắt đầu lại khi "Chơi lại") bằng đếm ngược 3-2-1. Giữ các lý do dừng hiện có. */
export function startCountdown(clock: ClockState, nowMs: number): ClockState {
  return {
    ...clock,
    started: true,
    accumulatedMs: 0,
    segmentStartMs: clock.pauseReasons.length === 0 ? nowMs : null,
  };
}

/** Thời gian hoạt động tổng (đếm ngược + chơi), chặn trong 0..TOTAL_MS. */
export function activeMs(clock: ClockState, nowMs: number): number {
  if (!clock.started) return 0;
  const running =
    clock.segmentStartMs === null ? 0 : Math.max(0, nowMs - clock.segmentStartMs);
  return Math.min(TOTAL_MS, Math.max(0, clock.accumulatedMs + running));
}

/** Thời gian chơi hoạt động kể từ "Go!" (không tính đếm ngược và lúc dừng). */
export function playElapsedMs(clock: ClockState, nowMs: number): number {
  return Math.min(TURN_MS, Math.max(0, activeMs(clock, nowMs) - COUNTDOWN_MS));
}

/** Gốc đếm giờ đã chốt tại nowMs (dùng khi chuyển chạy ↔ dừng). */
function freeze(clock: ClockState, nowMs: number): ClockState {
  return { ...clock, accumulatedMs: activeMs(clock, nowMs), segmentStartMs: null };
}

/** Thêm một lý do dừng. Đã có lý do đó thì không đổi. */
export function pause(clock: ClockState, reason: PauseReason, nowMs: number): ClockState {
  if (clock.pauseReasons.includes(reason)) return clock;
  const frozen = clock.started ? freeze(clock, nowMs) : clock;
  return { ...frozen, pauseReasons: [...clock.pauseReasons, reason] };
}

/** Gỡ một lý do dừng. Chỉ chạy lại khi không còn lý do nào. */
export function resume(clock: ClockState, reason: PauseReason, nowMs: number): ClockState {
  if (!clock.pauseReasons.includes(reason)) return clock;
  const pauseReasons = clock.pauseReasons.filter((r) => r !== reason);
  const shouldRun = clock.started && pauseReasons.length === 0;
  return {
    ...clock,
    pauseReasons,
    segmentStartMs: shouldRun ? nowMs : clock.segmentStartMs,
  };
}

export function isPaused(clock: ClockState): boolean {
  return clock.pauseReasons.length > 0;
}

/** Đọc trạng thái tại nowMs. Không đổi `clock`. */
export function tick(clock: ClockState, nowMs: number): ClockSnapshot {
  const paused = isPaused(clock);
  const pauseReasons = [...clock.pauseReasons];

  if (!clock.started) {
    return {
      phase: "idle",
      countdownStep: null,
      remainingMs: TURN_MS,
      remainingSeconds: Math.ceil(TURN_MS / 1000),
      isLow: false,
      paused,
      pauseReasons,
      playElapsedMs: 0,
    };
  }

  const active = activeMs(clock, nowMs);

  if (active < COUNTDOWN_MS) {
    const step = COUNTDOWN_STEPS - Math.floor(active / COUNTDOWN_STEP_MS);
    return {
      phase: "countdown",
      countdownStep: Math.min(COUNTDOWN_STEPS, Math.max(1, step)) as CountdownStep,
      remainingMs: TURN_MS,
      remainingSeconds: Math.ceil(TURN_MS / 1000),
      isLow: false,
      paused,
      pauseReasons,
      playElapsedMs: 0,
    };
  }

  const played = Math.min(TURN_MS, active - COUNTDOWN_MS);
  const remainingMs = Math.max(0, TURN_MS - played);
  const ended = remainingMs === 0;
  return {
    phase: ended ? "ended" : "running",
    countdownStep: null,
    remainingMs,
    remainingSeconds: Math.ceil(remainingMs / 1000),
    isLow: !ended && remainingMs <= LOW_TIME_MS,
    paused,
    pauseReasons,
    playElapsedMs: played,
  };
}
