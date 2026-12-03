// T-6 (REQ-5, REQ-6): logic đồng hồ Góc chơi với now giả + vi.useFakeTimers.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createClock,
  isPaused,
  pause,
  playElapsedMs,
  resume,
  startCountdown,
  tick,
  type ClockState,
} from "@/lib/games/clock";
import {
  COUNTDOWN_MS,
  LOW_TIME_MS,
  LOW_TIME_SECONDS,
  TURN_MS,
  TURN_SECONDS,
} from "@/lib/games/rules";

const T0 = 1_000_000;

describe("hằng số đồng hồ theo P-3", () => {
  it("lượt 60 giây, đếm ngược 3 giây, ít giờ ≤ 10 giây", () => {
    expect(TURN_SECONDS).toBe(60);
    expect(TURN_MS).toBe(60_000);
    expect(COUNTDOWN_MS).toBe(3000);
    expect(LOW_TIME_SECONDS).toBe(10);
    expect(LOW_TIME_MS).toBe(10_000);
  });
});

describe("đếm ngược 3-2-1 rồi 60 giây", () => {
  it("idle trước khi bắt đầu, còn đủ 60 giây", () => {
    const c = createClock(T0);
    const s = tick(c, T0 + 50_000);
    expect(s.phase).toBe("idle");
    expect(s.remainingSeconds).toBe(60);
    expect(s.countdownStep).toBeNull();
  });

  it("mỗi nhịp 1 giây: 3 → 2 → 1 rồi running 60 giây", () => {
    const c = startCountdown(createClock(T0), T0);
    expect(tick(c, T0)).toMatchObject({ phase: "countdown", countdownStep: 3, remainingMs: TURN_MS });
    expect(tick(c, T0 + 999).countdownStep).toBe(3);
    expect(tick(c, T0 + 1000).countdownStep).toBe(2);
    expect(tick(c, T0 + 1999).countdownStep).toBe(2);
    expect(tick(c, T0 + 2000).countdownStep).toBe(1);
    expect(tick(c, T0 + 2999)).toMatchObject({ phase: "countdown", countdownStep: 1, remainingMs: TURN_MS });
    const go = tick(c, T0 + 3000);
    expect(go.phase).toBe("running");
    expect(go.countdownStep).toBeNull();
    expect(go.remainingMs).toBe(60_000);
    expect(go.remainingSeconds).toBe(60);
    expect(go.playElapsedMs).toBe(0);
  });

  it("không trừ giờ chơi trong lúc đếm ngược", () => {
    const c = startCountdown(createClock(T0), T0);
    expect(tick(c, T0 + 2500).remainingMs).toBe(TURN_MS);
    expect(tick(c, T0 + 3000 + 1000).remainingMs).toBe(59_000);
  });
});

describe("hết giờ", () => {
  it("đúng 60 giây sau Go! → ended, remaining = 0", () => {
    const c = startCountdown(createClock(T0), T0);
    expect(tick(c, T0 + 3000 + 59_999).phase).toBe("running");
    const end = tick(c, T0 + 3000 + 60_000);
    expect(end.phase).toBe("ended");
    expect(end.remainingMs).toBe(0);
    expect(end.remainingSeconds).toBe(0);
  });

  it("quá giờ rất lâu → remaining không âm, playElapsed không vượt 60 giây", () => {
    const c = startCountdown(createClock(T0), T0);
    for (const extra of [1, 1000, 3_600_000]) {
      const s = tick(c, T0 + 63_000 + extra);
      expect(s.phase).toBe("ended");
      expect(s.remainingMs).toBe(0);
      expect(s.remainingSeconds).toBe(0);
      expect(s.playElapsedMs).toBe(TURN_MS);
      expect(s.isLow).toBe(false);
    }
    expect(playElapsedMs(c, T0 + 10_000_000)).toBe(TURN_MS);
  });

  it("now lùi về trước lúc bắt đầu không làm remaining vượt 60 hay âm", () => {
    const c = startCountdown(createClock(T0), T0);
    const s = tick(c, T0 - 5000);
    expect(s.remainingMs).toBe(TURN_MS);
    expect(s.remainingMs).toBeGreaterThanOrEqual(0);
  });
});

describe("tạm dừng không trừ giờ", () => {
  it("pause user 10 giây rồi resume → remaining không giảm trong 10 giây đó", () => {
    let c = startCountdown(createClock(T0), T0);
    const goAt = T0 + 3000;
    const pauseAt = goAt + 20_000;
    expect(tick(c, pauseAt).remainingMs).toBe(40_000);
    c = pause(c, "user", pauseAt);
    expect(isPaused(c)).toBe(true);
    for (const dt of [0, 1000, 5000, 10_000]) {
      const s = tick(c, pauseAt + dt);
      expect(s.remainingMs).toBe(40_000);
      expect(s.paused).toBe(true);
      expect(s.pauseReasons).toEqual(["user"]);
    }
    c = resume(c, "user", pauseAt + 10_000);
    expect(isPaused(c)).toBe(false);
    expect(tick(c, pauseAt + 10_000).remainingMs).toBe(40_000);
    expect(tick(c, pauseAt + 15_000).remainingMs).toBe(35_000);
    // Hết giờ dời đúng 10 giây.
    expect(tick(c, goAt + 60_000).phase).toBe("running");
    expect(tick(c, goAt + 70_000).phase).toBe("ended");
  });

  it("hidden/visible không trừ khoảng thời gian tab bị ẩn", () => {
    let c = startCountdown(createClock(T0), T0);
    const hideAt = T0 + 3000 + 5000;
    c = pause(c, "hidden", hideAt);
    // Ẩn 2 phút.
    expect(tick(c, hideAt + 120_000).remainingMs).toBe(55_000);
    c = resume(c, "hidden", hideAt + 120_000);
    expect(tick(c, hideAt + 120_000).remainingMs).toBe(55_000);
    expect(tick(c, hideAt + 121_000).remainingMs).toBe(54_000);
  });

  it("ẩn trong lúc đếm ngược thì 3-2-1 cũng đứng", () => {
    let c = startCountdown(createClock(T0), T0);
    c = pause(c, "hidden", T0 + 1500);
    expect(tick(c, T0 + 60_000)).toMatchObject({ phase: "countdown", countdownStep: 2 });
    c = resume(c, "hidden", T0 + 60_000);
    expect(tick(c, T0 + 60_000 + 1500).phase).toBe("running");
    expect(tick(c, T0 + 60_000 + 1500).remainingMs).toBe(TURN_MS);
  });

  it("chồng lý do: pause audio + user, gỡ một lý do vẫn dừng", () => {
    let c = startCountdown(createClock(T0), T0);
    const at = T0 + 3000 + 10_000; // còn 50 giây
    c = pause(c, "user", at);
    c = pause(c, "audio", at + 1000);
    c = resume(c, "audio", at + 2000);
    expect(isPaused(c)).toBe(true);
    expect(tick(c, at + 30_000)).toMatchObject({ paused: true, remainingMs: 50_000, pauseReasons: ["user"] });
    c = resume(c, "user", at + 30_000);
    expect(isPaused(c)).toBe(false);
    expect(tick(c, at + 31_000).remainingMs).toBe(49_000);
  });

  it("chồng lý do theo thứ tự ngược: gỡ user trước, audio vẫn giữ dừng", () => {
    let c: ClockState = startCountdown(createClock(T0), T0);
    const at = T0 + 3000;
    c = pause(c, "audio", at);
    c = pause(c, "user", at);
    c = resume(c, "user", at + 5000);
    expect(tick(c, at + 9000).remainingMs).toBe(TURN_MS);
    c = resume(c, "audio", at + 9000);
    expect(tick(c, at + 10_000).remainingMs).toBe(59_000);
  });

  it("pause cùng lý do hai lần chỉ cần một resume; resume lý do không có thì không đổi", () => {
    let c = startCountdown(createClock(T0), T0);
    c = pause(c, "user", T0 + 4000);
    c = pause(c, "user", T0 + 5000);
    expect(c.pauseReasons).toEqual(["user"]);
    const same = resume(c, "audio", T0 + 6000);
    expect(same).toBe(c);
    c = resume(c, "user", T0 + 10_000);
    expect(tick(c, T0 + 10_000).remainingMs).toBe(59_000);
  });
});

describe("isLow khi còn ≤ LOW_TIME_SECONDS", () => {
  it("chỉ bật khi running và remaining ≤ 10 giây", () => {
    const c = startCountdown(createClock(T0), T0);
    const goAt = T0 + COUNTDOWN_MS;
    expect(tick(c, T0 + 1000).isLow).toBe(false); // countdown
    expect(tick(c, goAt).isLow).toBe(false);
    expect(tick(c, goAt + TURN_MS - LOW_TIME_MS - 1).isLow).toBe(false); // còn 10.001 giây
    expect(tick(c, goAt + TURN_MS - LOW_TIME_MS).isLow).toBe(true); // còn đúng 10 giây
    expect(tick(c, goAt + TURN_MS - 1).isLow).toBe(true);
    expect(tick(c, goAt + TURN_MS).isLow).toBe(false); // ended
  });
});

describe("với vi.useFakeTimers và Date.now giả", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 2, 9, 0, 0));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("đồng hồ tiến theo thời gian giả, dừng khi pause", () => {
    let c = startCountdown(createClock(Date.now()), Date.now());
    vi.advanceTimersByTime(3000);
    expect(tick(c, Date.now()).phase).toBe("running");
    vi.advanceTimersByTime(15_000);
    expect(tick(c, Date.now()).remainingSeconds).toBe(45);
    c = pause(c, "user", Date.now());
    vi.advanceTimersByTime(10_000);
    expect(tick(c, Date.now()).remainingSeconds).toBe(45);
    c = resume(c, "user", Date.now());
    vi.advanceTimersByTime(45_000);
    const s = tick(c, Date.now());
    expect(s.phase).toBe("ended");
    expect(s.remainingMs).toBe(0);
  });

  it("Chơi lại: startCountdown lại đặt về 3-2-1 và đủ 60 giây", () => {
    let c = startCountdown(createClock(Date.now()), Date.now());
    vi.advanceTimersByTime(70_000);
    expect(tick(c, Date.now()).phase).toBe("ended");
    c = startCountdown(c, Date.now());
    expect(tick(c, Date.now())).toMatchObject({ phase: "countdown", countdownStep: 3, remainingMs: TURN_MS });
  });
});
