// T-10 (REQ-6, REQ-11): useGameClock + useGameAudio. Đồng hồ đứng suốt lúc phát tiếng.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { PlayEndReason, PlayOutcome } from "@/lib/audio";

const audioMock = vi.hoisted(() => ({
  playText: vi.fn(),
  stopCurrent: vi.fn(),
}));
const soundMock = vi.hoisted(() => ({
  playCorrectSound: vi.fn(),
  playWrongSound: vi.fn(),
}));
const speechMock = vi.hoisted(() => ({
  cancelSpeech: vi.fn(),
  getBrowserSpeechEnv: vi.fn(() => ({ synth: null, Utterance: null })),
}));

vi.mock("@/lib/audio", () => ({
  playText: audioMock.playText,
  stopCurrent: audioMock.stopCurrent,
  ENDED_TIMEOUT_MS: 8000,
}));
vi.mock("@/lib/sound", () => soundMock);
vi.mock("@/lib/speech", () => speechMock);
vi.mock("@/lib/audioManifest", () => ({
  getAudioManifest: vi.fn(() => Promise.resolve({ version: 1, byText: {} })),
}));

import { useGameClock } from "@/components/games/useGameClock";
import { useGameAudio } from "@/components/games/useGameAudio";
import { COUNTDOWN_MS, TURN_MS } from "@/lib/games/rules";

let visibility: DocumentVisibilityState = "visible";
function setVisibility(v: DocumentVisibilityState) {
  visibility = v;
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

/** onEnded của lượt playText gần nhất. */
let lastOnEnded: ((r: PlayEndReason) => void) | null = null;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  visibility = "visible";
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => visibility,
  });
  lastOnEnded = null;
  audioMock.playText.mockReset();
  audioMock.stopCurrent.mockReset();
  soundMock.playCorrectSound.mockReset();
  soundMock.playWrongSound.mockReset();
  speechMock.cancelSpeech.mockReset();
  // Resolve 'played-file' ngay nhưng KHÔNG gọi onEnded: tiếng vẫn đang phát.
  audioMock.playText.mockImplementation(
    (_env: unknown, _text: string, opts?: { onEnded?: (r: PlayEndReason) => void }) => {
      lastOnEnded = opts?.onEnded ?? null;
      return Promise.resolve<PlayOutcome>("played-file");
    }
  );
});

afterEach(() => {
  vi.useRealTimers();
});

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function renderGame(soundOn = true) {
  return renderHook(
    ({ soundOn: on }: { soundOn: boolean }) => {
      const clock = useGameClock();
      const audio = useGameAudio({ pause: clock.pause, resume: clock.resume, soundOn: on });
      return { clock, audio };
    },
    { initialProps: { soundOn } }
  );
}

/** Bắt đầu và qua hết 3-2-1, đồng hồ đang chạy đủ 60 giây. */
function startRunning(r: ReturnType<typeof renderGame>["result"]) {
  act(() => r.current.clock.start());
  advance(COUNTDOWN_MS);
  expect(r.current.clock.snapshot.phase).toBe("running");
}

async function play(r: ReturnType<typeof renderGame>["result"], text = "cat") {
  let outcome: PlayOutcome | undefined;
  await act(async () => {
    outcome = await r.current.audio.play(text);
  });
  return outcome;
}

describe("useGameClock", () => {
  it("idle → countdown → running, đồng hồ giảm theo nhịp", () => {
    const { result } = renderGame();
    expect(result.current.clock.snapshot.phase).toBe("idle");
    act(() => result.current.clock.start());
    expect(result.current.clock.snapshot.phase).toBe("countdown");
    expect(result.current.clock.snapshot.countdownStep).toBe(3);
    advance(COUNTDOWN_MS);
    expect(result.current.clock.snapshot.phase).toBe("running");
    advance(5000);
    expect(result.current.clock.snapshot.remainingMs).toBe(TURN_MS - 5000);
    expect(result.current.clock.getPlayElapsedMs()).toBe(5000);
  });

  it("visibilitychange hidden dừng đồng hồ; visible chạy lại", () => {
    const { result } = renderGame();
    startRunning(result);
    advance(2000);
    setVisibility("hidden");
    expect(result.current.clock.snapshot.paused).toBe(true);
    expect(result.current.clock.snapshot.pauseReasons).toContain("hidden");
    const frozen = result.current.clock.snapshot.remainingMs;
    advance(10_000);
    expect(result.current.clock.snapshot.remainingMs).toBe(frozen);
    expect(result.current.clock.getPlayElapsedMs()).toBe(2000);
    setVisibility("visible");
    expect(result.current.clock.snapshot.paused).toBe(false);
    advance(3000);
    expect(result.current.clock.snapshot.remainingMs).toBe(frozen - 3000);
  });

  it("tab ẩn lúc đếm ngược thì 3-2-1 cũng đứng", () => {
    const { result } = renderGame();
    act(() => result.current.clock.start());
    setVisibility("hidden");
    advance(10_000);
    expect(result.current.clock.snapshot.phase).toBe("countdown");
    expect(result.current.clock.snapshot.countdownStep).toBe(3);
  });

  it("hết 60 giây → ended, remaining 0", () => {
    const { result } = renderGame();
    startRunning(result);
    advance(TURN_MS + 1000);
    expect(result.current.clock.snapshot.phase).toBe("ended");
    expect(result.current.clock.snapshot.remainingMs).toBe(0);
  });
});

describe("useGameAudio + đồng hồ", () => {
  it("playText resolve 'played-file' nhưng chưa onEnded → đồng hồ không giảm suốt lúc phát", async () => {
    const { result } = renderGame();
    startRunning(result);
    advance(1000);
    const before = result.current.clock.snapshot.remainingMs;
    const outcome = await play(result);
    expect(outcome).toBe("played-file");
    expect(audioMock.playText).toHaveBeenCalledTimes(1);
    expect(audioMock.playText.mock.calls[0][1]).toBe("cat");
    expect(result.current.audio.playing).toBe(true);
    expect(result.current.clock.snapshot.paused).toBe(true);
    expect(result.current.clock.snapshot.pauseReasons).toContain("audio");
    advance(7000);
    expect(result.current.clock.snapshot.remainingMs).toBe(before);
    expect(result.current.clock.getPlayElapsedMs()).toBe(1000);
  });

  it.each<PlayEndReason>(["ended", "error", "timeout", "stopped", "unavailable"])(
    "onEnded('%s') → đồng hồ chạy lại",
    async (reason) => {
      const { result } = renderGame();
      startRunning(result);
      await play(result);
      advance(4000);
      const frozen = result.current.clock.snapshot.remainingMs;
      expect(frozen).toBe(TURN_MS);
      expect(lastOnEnded).toBeTypeOf("function");
      act(() => lastOnEnded!(reason));
      expect(result.current.clock.snapshot.paused).toBe(false);
      expect(result.current.audio.playing).toBe(false);
      expect(result.current.audio.lastEndReason).toBe(reason);
      expect(result.current.audio.unavailable).toBe(reason === "unavailable");
      advance(2000);
      expect(result.current.clock.snapshot.remainingMs).toBe(frozen - 2000);
    }
  );

  it("onEnded của lượt cũ không gỡ dừng của lượt mới", async () => {
    const { result } = renderGame();
    startRunning(result);
    await play(result, "cat");
    const oldEnded = lastOnEnded!;
    await play(result, "dog");
    act(() => oldEnded("stopped"));
    expect(result.current.clock.snapshot.paused).toBe(true);
    const frozen = result.current.clock.snapshot.remainingMs;
    advance(3000);
    expect(result.current.clock.snapshot.remainingMs).toBe(frozen);
    act(() => lastOnEnded!("ended"));
    advance(1000);
    expect(result.current.clock.snapshot.remainingMs).toBe(frozen - 1000);
  });

  it("đang dừng 'hidden' thì onEnded không làm đồng hồ chạy", async () => {
    const { result } = renderGame();
    startRunning(result);
    await play(result);
    setVisibility("hidden");
    act(() => lastOnEnded!("ended"));
    const frozen = result.current.clock.snapshot.remainingMs;
    advance(3000);
    expect(result.current.clock.snapshot.remainingMs).toBe(frozen);
    setVisibility("visible");
    advance(1000);
    expect(result.current.clock.snapshot.remainingMs).toBe(frozen - 1000);
  });

  it("stop() gọi stopCurrent", async () => {
    const { result } = renderGame();
    startRunning(result);
    await play(result);
    act(() => result.current.audio.stop());
    expect(audioMock.stopCurrent).toHaveBeenCalled();
    expect(speechMock.cancelSpeech).toHaveBeenCalled();
  });

  it("unmount giữa lúc phát → stopCurrent được gọi, onEnded muộn không ném", async () => {
    const { result, unmount } = renderGame();
    startRunning(result);
    await play(result);
    expect(audioMock.stopCurrent).not.toHaveBeenCalled();
    unmount();
    expect(audioMock.stopCurrent).toHaveBeenCalledTimes(1);
    expect(speechMock.cancelSpeech).toHaveBeenCalled();
    expect(() => lastOnEnded!("stopped")).not.toThrow();
  });

  it("pagehide giữa lúc phát → stopCurrent, đồng hồ chạy lại", async () => {
    const { result } = renderGame();
    startRunning(result);
    await play(result);
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(audioMock.stopCurrent).toHaveBeenCalled();
    expect(result.current.clock.snapshot.pauseReasons).not.toContain("audio");
  });
});

describe("useGameAudio feedback", () => {
  it("soundOn=false không gọi playCorrectSound/playWrongSound", () => {
    const { result } = renderGame(false);
    act(() => {
      result.current.audio.feedback(true);
      result.current.audio.feedback(false);
    });
    expect(soundMock.playCorrectSound).not.toHaveBeenCalled();
    expect(soundMock.playWrongSound).not.toHaveBeenCalled();
  });

  it("soundOn=true: đúng → playCorrectSound, sai → playWrongSound", () => {
    const { result } = renderGame(true);
    act(() => result.current.audio.feedback(true));
    expect(soundMock.playCorrectSound).toHaveBeenCalledTimes(1);
    expect(soundMock.playWrongSound).not.toHaveBeenCalled();
    act(() => result.current.audio.feedback(false));
    expect(soundMock.playWrongSound).toHaveBeenCalledTimes(1);
  });

  it("đổi soundOn true → false thì ngừng phát âm phản hồi", () => {
    const { result, rerender } = renderGame(true);
    rerender({ soundOn: false });
    act(() => result.current.audio.feedback(true));
    expect(soundMock.playCorrectSound).not.toHaveBeenCalled();
  });
});
