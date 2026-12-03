import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ENDED_TIMEOUT_MS,
  playText,
  stopCurrent,
  type AudioEnv,
  type AudioManifest,
  type PlayEndReason,
} from "@/lib/audio";
import { normalizeText } from "@/lib/audio-key";
import type { SpeechEnv } from "@/lib/speech";

// T-24 (run 2026-12-02-game-corner): options.onEnded của playText (T-23).
// Fake HTMLAudioElement + fake SpeechEnv + fake timers, theo kiểu
// audio-player.routing.test.ts. MG-01: chỉ test qua playText, không gọi speak().

// ---------------------------------------------------------------------------
// Test doubles
// ---------------------------------------------------------------------------

type Listener = () => void;

/** EventTarget tối giản, đếm được listener theo loại. */
function makeEmitter() {
  const listeners = new Map<string, Set<Listener>>();
  return {
    add: (type: string, cb: Listener) => {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(cb);
    },
    remove: (type: string, cb: Listener) => {
      listeners.get(type)?.delete(cb);
    },
    emit: (type: string) => {
      for (const cb of Array.from(listeners.get(type) ?? [])) cb();
    },
    count: (type?: string) => {
      if (type) return listeners.get(type)?.size ?? 0;
      let n = 0;
      for (const set of listeners.values()) n += set.size;
      return n;
    },
  };
}

type PlayMode = "resolve" | "reject" | "pending";

interface FakeAudio {
  el: HTMLAudioElement;
  src: string;
  paused: boolean;
  emit: (type: "playing" | "canplay" | "error" | "ended") => void;
  /** Tổng listener mọi loại (playing/canplay/error/ended…). */
  listenerCount: (type?: string) => number;
}

function makeFakeAudio(src: string, playMode: PlayMode): FakeAudio {
  const em = makeEmitter();
  const fake: FakeAudio = {
    src,
    paused: false,
    emit: (type) => em.emit(type),
    listenerCount: (type) => em.count(type),
    el: undefined as unknown as HTMLAudioElement,
  };
  fake.el = {
    addEventListener: em.add,
    removeEventListener: em.remove,
    pause: () => {
      fake.paused = true;
    },
    play: () => {
      if (playMode === "resolve") return Promise.resolve();
      if (playMode === "reject") return Promise.reject(new Error("play failed"));
      return new Promise<void>(() => {});
    },
  } as unknown as HTMLAudioElement;
  return fake;
}

interface FakeUtterance {
  u: SpeechSynthesisUtterance & { voice?: { name: string } };
  text: string;
  emit: (type: "end" | "error") => void;
  listenerCount: (type?: string) => number;
}

interface FakeSpeech {
  env: SpeechEnv;
  utterances: FakeUtterance[];
  spoken: FakeUtterance[];
}

type Voice = { name: string; lang: string };

function makeSpeech(
  voices: Voice[] | null,
  opts: { onSpeak?: (fu: FakeUtterance) => void } = {}
): FakeSpeech {
  const utterances: FakeUtterance[] = [];
  const spoken: FakeUtterance[] = [];
  if (voices === null) {
    return {
      env: {
        synth: null,
        makeUtterance: () => ({}) as SpeechSynthesisUtterance,
      },
      utterances,
      spoken,
    };
  }
  const synth = {
    getVoices: () => voices as unknown as SpeechSynthesisVoice[],
    cancel: () => {},
    speak: (u: SpeechSynthesisUtterance) => {
      const fu = utterances.find((x) => x.u === u);
      if (fu) {
        spoken.push(fu);
        opts.onSpeak?.(fu);
      }
    },
  } as unknown as SpeechSynthesis;
  return {
    env: {
      synth,
      makeUtterance: (text: string) => {
        const em = makeEmitter();
        const u = {
          lang: "",
          rate: 1,
          voice: undefined,
          addEventListener: em.add,
          removeEventListener: em.remove,
        } as unknown as FakeUtterance["u"];
        const fu: FakeUtterance = {
          u,
          text,
          emit: (type) => em.emit(type),
          listenerCount: (type) => em.count(type),
        };
        utterances.push(fu);
        return u;
      },
    },
    utterances,
    spoken,
  };
}

const EN_VOICES: Voice[] = [{ name: "Samantha", lang: "en-US" }];

const HIT_TEXT = "Hello";
const MISS_TEXT = "not in manifest";
const MANIFEST: AudioManifest = {
  version: 1,
  byText: { [normalizeText(HIT_TEXT)]: "/audio/abc123.mp3" },
};

interface Harness {
  env: AudioEnv;
  fakes: FakeAudio[];
  speech: FakeSpeech;
  nowRef: { t: number };
}

function makeHarness(
  opts: {
    playMode?: PlayMode;
    voices?: Voice[] | null;
    onSpeak?: (fu: FakeUtterance) => void;
  } = {}
): Harness {
  const fakes: FakeAudio[] = [];
  const nowRef = { t: 10_000 };
  const speech = makeSpeech(
    opts.voices === undefined ? EN_VOICES : opts.voices,
    { onSpeak: opts.onSpeak }
  );
  const env: AudioEnv = {
    manifest: MANIFEST,
    createAudio: (src: string) => {
      const fa = makeFakeAudio(src, opts.playMode ?? "pending");
      fakes.push(fa);
      return fa.el;
    },
    speechEnv: speech.env,
    now: () => nowRef.t,
  };
  return { env, fakes, speech, nowRef };
}

/** Xả microtask (Promise.then) mà không chạy timer. */
async function flush() {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

/** Ghi lại onEnded và thứ tự so với lúc promise resolve. */
function recorder() {
  const calls: PlayEndReason[] = [];
  const order: string[] = [];
  const onEnded = vi.fn((r: PlayEndReason) => {
    calls.push(r);
    order.push(`onEnded:${r}`);
  });
  return { calls, order, onEnded };
}

/** Dọn trạng thái module (currentAudio/pendingEnd) giữa các test. */
function resetModule(env: AudioEnv) {
  stopCurrent(env);
}

// ---------------------------------------------------------------------------

describe("playText options.onEnded (T-24)", () => {
  let lastEnv: AudioEnv | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    if (lastEnv) resetModule(lastEnv);
    lastEnv = null;
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  function harness(opts?: Parameters<typeof makeHarness>[0]) {
    const h = makeHarness(opts);
    lastEnv = h.env;
    return h;
  }

  // (1) mp3 phát rồi 'ended'
  describe("(1) mp3 phát xong", () => {
    it("'ended' → 'played-file', onEnded('ended') đúng một lần, sau khi promise resolve", async () => {
      const h = harness();
      const r = recorder();
      const p = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      void p.then(() => r.order.push("resolved"));
      expect(h.fakes).toHaveLength(1);
      h.fakes[0].emit("playing");
      expect(await p).toBe("played-file");
      expect(r.onEnded).not.toHaveBeenCalled();

      h.fakes[0].emit("ended");
      await flush();
      expect(r.calls).toEqual(["ended"]);
      expect(r.order).toEqual(["resolved", "onEnded:ended"]);

      // Sự kiện lặp lại / timeout sau đó không gọi lần hai.
      h.fakes[0].emit("ended");
      h.fakes[0].emit("error");
      vi.advanceTimersByTime(ENDED_TIMEOUT_MS * 2);
      await flush();
      expect(r.onEnded).toHaveBeenCalledTimes(1);
    });

    it("play() resolve (không có 'playing') rồi 'ended' cũng → 'ended'", async () => {
      const h = harness({ playMode: "resolve" });
      const r = recorder();
      const p = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      expect(await p).toBe("played-file");
      h.fakes[0].emit("ended");
      await flush();
      expect(r.calls).toEqual(["ended"]);
    });

    it("'ended' tới trước khi promise kịp settle: onEnded không gọi đồng bộ, vẫn đúng một lần", async () => {
      const h = harness();
      const r = recorder();
      const p = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      h.fakes[0].emit("playing");
      h.fakes[0].emit("ended"); // cùng tick, trước khi caller await
      expect(r.onEnded).not.toHaveBeenCalled();
      expect(await p).toBe("played-file");
      await flush();
      expect(r.calls).toEqual(["ended"]);
    });
  });

  // (2) mp3 'error' sau khi đã phát
  describe("(2) mp3 lỗi sau khi đã phát", () => {
    it("'error' sau 'playing' → onEnded('error'), không fallback Web Speech", async () => {
      const h = harness();
      const r = recorder();
      const p = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      h.fakes[0].emit("playing");
      expect(await p).toBe("played-file");
      h.fakes[0].emit("error");
      await flush();
      expect(r.calls).toEqual(["error"]);
      expect(h.speech.spoken).toHaveLength(0);
      h.fakes[0].emit("ended");
      await flush();
      expect(r.onEnded).toHaveBeenCalledTimes(1);
    });
  });

  // (3) timeout
  describe("(3) không có 'ended' → timeout", () => {
    it("mặc định ENDED_TIMEOUT_MS = 8000, đúng lúc hết hạn tính từ lúc gọi", async () => {
      expect(ENDED_TIMEOUT_MS).toBe(8000);
      const h = harness();
      const r = recorder();
      const p = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      vi.advanceTimersByTime(500);
      h.fakes[0].emit("playing");
      expect(await p).toBe("played-file");

      vi.advanceTimersByTime(ENDED_TIMEOUT_MS - 500 - 1);
      await flush();
      expect(r.onEnded).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      await flush();
      expect(r.calls).toEqual(["timeout"]);

      // 'ended' tới muộn không gọi lần hai.
      h.fakes[0].emit("ended");
      await flush();
      expect(r.onEnded).toHaveBeenCalledTimes(1);
      expect(h.fakes[0].listenerCount()).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
    });

    it("maxWaitMs tùy chỉnh được tôn trọng", async () => {
      const h = harness();
      const r = recorder();
      const p = playText(h.env, HIT_TEXT, {
        onEnded: r.onEnded,
        maxWaitMs: 1200,
      });
      h.fakes[0].emit("playing");
      await p;
      vi.advanceTimersByTime(1199);
      await flush();
      expect(r.onEnded).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      await flush();
      expect(r.calls).toEqual(["timeout"]);
      h.fakes[0].emit("ended");
      await flush();
      expect(r.onEnded).toHaveBeenCalledTimes(1);
    });

    it("Web Speech không phát 'end' → timeout, 'end' muộn không gọi lần hai", async () => {
      const h = harness();
      const r = recorder();
      expect(
        await playText(h.env, MISS_TEXT, { onEnded: r.onEnded, maxWaitMs: 2000 })
      ).toBe("fallback-spoken");
      vi.advanceTimersByTime(2000);
      await flush();
      expect(r.calls).toEqual(["timeout"]);
      h.speech.spoken[0].emit("end");
      await flush();
      expect(r.onEnded).toHaveBeenCalledTimes(1);
      expect(h.speech.utterances[0].listenerCount()).toBe(0);
    });
  });

  // (4) stopped
  describe("(4) bị thay / dừng giữa chừng", () => {
    it("playText thứ hai giữa lúc phát → lần đầu onEnded('stopped'), audio cũ bị pause", async () => {
      const h = harness();
      const r1 = recorder();
      const r2 = recorder();
      const p1 = playText(h.env, HIT_TEXT, { onEnded: r1.onEnded });
      h.fakes[0].emit("playing");
      expect(await p1).toBe("played-file");

      const p2 = playText(h.env, HIT_TEXT, { onEnded: r2.onEnded });
      await flush();
      expect(r1.calls).toEqual(["stopped"]);
      expect(h.fakes[0].paused).toBe(true);
      expect(h.fakes[0].listenerCount()).toBe(0);

      // 'ended' của audio cũ không ảnh hưởng lượt nào.
      h.fakes[0].emit("ended");
      await flush();
      expect(r1.onEnded).toHaveBeenCalledTimes(1);
      expect(r2.onEnded).not.toHaveBeenCalled();

      h.fakes[1].emit("playing");
      expect(await p2).toBe("played-file");
      h.fakes[1].emit("ended");
      await flush();
      expect(r2.calls).toEqual(["ended"]);
      expect(r1.onEnded).toHaveBeenCalledTimes(1);
    });

    it("stopCurrent giữa lúc phát → onEnded('stopped') một lần, dọn listener/timer", async () => {
      const h = harness();
      const r = recorder();
      const p = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      h.fakes[0].emit("playing");
      await p;
      stopCurrent(h.env);
      await flush();
      expect(r.calls).toEqual(["stopped"]);
      expect(h.fakes[0].paused).toBe(true);
      expect(h.fakes[0].listenerCount()).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
      stopCurrent(h.env);
      vi.advanceTimersByTime(ENDED_TIMEOUT_MS);
      await flush();
      expect(r.onEnded).toHaveBeenCalledTimes(1);
    });

    it("stopCurrent khi đang đọc Web Speech → 'stopped', 'end' muộn bị bỏ qua", async () => {
      const h = harness();
      const r = recorder();
      await playText(h.env, MISS_TEXT, { onEnded: r.onEnded });
      stopCurrent(h.env);
      await flush();
      expect(r.calls).toEqual(["stopped"]);
      h.speech.spoken[0].emit("end");
      await flush();
      expect(r.onEnded).toHaveBeenCalledTimes(1);
      expect(h.speech.utterances[0].listenerCount()).toBe(0);
    });

    it("lượt chưa có onEnded bị thay bởi lượt có onEnded: không lỗi, lượt mới vẫn báo", async () => {
      const h = harness();
      const p1 = playText(h.env, HIT_TEXT);
      h.fakes[0].emit("playing");
      expect(await p1).toBe("played-file");
      const r = recorder();
      const p2 = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      expect(h.fakes[0].paused).toBe(true);
      h.fakes[1].emit("playing");
      await p2;
      h.fakes[1].emit("ended");
      await flush();
      expect(r.calls).toEqual(["ended"]);
    });
  });

  // (4b) bị thay / dừng TRƯỚC khi mp3 kịp phát ('playing' chưa tới) — lỗi QA:
  // timer 3s của lượt cũ không được fallback Web Speech hay pause audio lượt mới.
  describe("(4b) bị thay / dừng trước 'playing'", () => {
    it("stopCurrent trước 'playing' → onEnded('stopped') ngay, sau 3s không đọc câu cũ", async () => {
      const h = harness();
      const r = recorder();
      const p = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      vi.advanceTimersByTime(1000);
      h.nowRef.t += 1000;
      stopCurrent(h.env);
      // Lượt cũ resolve "played-file" (không phải lỗi) và báo 'stopped' ngay.
      expect(await p).toBe("played-file");
      await flush();
      expect(r.calls).toEqual(["stopped"]);
      expect(h.fakes[0].paused).toBe(true);
      expect(h.fakes[0].listenerCount()).toBe(0);
      expect(vi.getTimerCount()).toBe(0);

      h.nowRef.t += 5000;
      vi.advanceTimersByTime(5000);
      await flush();
      expect(h.speech.utterances).toHaveLength(0);
      expect(h.speech.spoken).toHaveLength(0);
      // 'playing' muộn của audio cũ không đổi gì.
      h.fakes[0].emit("playing");
      await flush();
      expect(r.onEnded).toHaveBeenCalledTimes(1);
    });

    it("playText mới trước 'playing' của lượt cũ → audio lượt mới không bị pause sau 3s", async () => {
      const h = harness();
      const r1 = recorder();
      const r2 = recorder();
      const p1 = playText(h.env, HIT_TEXT, { onEnded: r1.onEnded });
      vi.advanceTimersByTime(2000);
      h.nowRef.t += 2000;
      const p2 = playText(h.env, HIT_TEXT, { onEnded: r2.onEnded });
      expect(await p1).toBe("played-file");
      await flush();
      expect(r1.calls).toEqual(["stopped"]);
      expect(h.fakes[0].paused).toBe(true);

      // Lượt mới phát được; vượt mốc 3s của lượt cũ.
      h.fakes[1].emit("playing");
      expect(await p2).toBe("played-file");
      h.nowRef.t += 2000;
      vi.advanceTimersByTime(2000);
      await flush();
      expect(h.fakes[1].paused).toBe(false);
      expect(h.speech.spoken).toHaveLength(0);
      expect(r2.onEnded).not.toHaveBeenCalled();

      h.fakes[1].emit("ended");
      await flush();
      expect(r2.calls).toEqual(["ended"]);
      expect(r1.onEnded).toHaveBeenCalledTimes(1);
    });

    it("không options: lượt mới (miss manifest) thay lượt mp3 chưa phát → chỉ đọc câu mới", async () => {
      const h = harness();
      const p1 = playText(h.env, HIT_TEXT);
      const p2 = playText(h.env, MISS_TEXT);
      expect(await p1).toBe("played-file");
      expect(await p2).toBe("fallback-spoken");
      expect(h.fakes[0].paused).toBe(true);
      h.nowRef.t += 5000;
      vi.advanceTimersByTime(5000);
      await flush();
      expect(h.speech.spoken.map((u) => u.text)).toEqual([MISS_TEXT]);
    });
  });

  // (5) miss manifest → Web Speech
  describe("(5) miss manifest → Web Speech", () => {
    it("utterance 'end' → onEnded('ended'), không tạo audio", async () => {
      const h = harness();
      const r = recorder();
      const p = playText(h.env, MISS_TEXT, { onEnded: r.onEnded });
      void p.then(() => r.order.push("resolved"));
      expect(await p).toBe("fallback-spoken");
      expect(h.fakes).toHaveLength(0);
      expect(h.speech.spoken).toHaveLength(1);
      expect(h.speech.spoken[0].text).toBe(MISS_TEXT);
      expect(r.onEnded).not.toHaveBeenCalled();
      h.speech.spoken[0].emit("end");
      await flush();
      expect(r.calls).toEqual(["ended"]);
      expect(r.order).toEqual(["resolved", "onEnded:ended"]);
    });

    it("utterance 'error' → onEnded('error')", async () => {
      const h = harness();
      const r = recorder();
      expect(await playText(h.env, MISS_TEXT, { onEnded: r.onEnded })).toBe(
        "fallback-spoken"
      );
      h.speech.spoken[0].emit("error");
      await flush();
      expect(r.calls).toEqual(["error"]);
      h.speech.spoken[0].emit("end");
      await flush();
      expect(r.onEnded).toHaveBeenCalledTimes(1);
    });

    it("'end' phát đồng bộ trong synth.speak: onEnded không gọi trước khi playText trả về, vẫn một lần", async () => {
      const h = harness({ onSpeak: (fu) => fu.emit("end") });
      const r = recorder();
      const p = playText(h.env, MISS_TEXT, { onEnded: r.onEnded });
      expect(r.onEnded).not.toHaveBeenCalled();
      expect(await p).toBe("fallback-spoken");
      await flush();
      expect(r.calls).toEqual(["ended"]);
    });

    it("speechEnv không có synth → 'unavailable' và onEnded('unavailable')", async () => {
      const h = harness({ voices: null });
      const r = recorder();
      const p = playText(h.env, MISS_TEXT, { onEnded: r.onEnded });
      expect(r.onEnded).not.toHaveBeenCalled(); // không gọi đồng bộ
      expect(await p).toBe("unavailable");
      await flush();
      expect(r.calls).toEqual(["unavailable"]);
      expect(vi.getTimerCount()).toBe(0);
      vi.advanceTimersByTime(ENDED_TIMEOUT_MS);
      await flush();
      expect(r.onEnded).toHaveBeenCalledTimes(1);
    });

    it("có synth nhưng không có giọng tiếng Anh → 'unavailable'", async () => {
      const h = harness({ voices: [{ name: "Linh", lang: "vi-VN" }] });
      const r = recorder();
      expect(await playText(h.env, MISS_TEXT, { onEnded: r.onEnded })).toBe(
        "unavailable"
      );
      await flush();
      expect(r.calls).toEqual(["unavailable"]);
    });
  });

  // (6) mp3 lỗi / quá 3 giây → fallback
  describe("(6) mp3 lỗi hoặc quá 3 giây chưa phát → fallback Web Speech", () => {
    it("mp3 'error' trước khi phát → fallback, onEnded theo utterance, 'ended' của tệp bị bỏ qua", async () => {
      const h = harness();
      const r = recorder();
      const p = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      h.fakes[0].emit("error");
      expect(await p).toBe("fallback-spoken");
      await flush();
      expect(r.onEnded).not.toHaveBeenCalled(); // lỗi trước khi phát ≠ 'error'
      expect(h.fakes[0].paused).toBe(true);
      expect(h.fakes[0].listenerCount()).toBe(0);
      expect(h.speech.spoken[0].text).toBe(HIT_TEXT);

      h.fakes[0].emit("ended");
      await flush();
      expect(r.onEnded).not.toHaveBeenCalled();

      h.speech.spoken[0].emit("end");
      await flush();
      expect(r.calls).toEqual(["ended"]);
    });

    it("play() reject → fallback, utterance 'error' → onEnded('error')", async () => {
      const h = harness({ playMode: "reject" });
      const r = recorder();
      expect(await playText(h.env, HIT_TEXT, { onEnded: r.onEnded })).toBe(
        "fallback-spoken"
      );
      h.fakes[0].emit("ended");
      await flush();
      expect(r.onEnded).not.toHaveBeenCalled();
      h.speech.spoken[0].emit("error");
      await flush();
      expect(r.calls).toEqual(["error"]);
    });

    it("quá 3 giây chưa phát → fallback, onEnded theo utterance", async () => {
      const h = harness();
      const r = recorder();
      const p = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      h.nowRef.t += 3000;
      vi.advanceTimersByTime(3000);
      expect(await p).toBe("fallback-spoken");
      expect(h.fakes[0].paused).toBe(true);
      expect(h.fakes[0].listenerCount()).toBe(0);
      h.fakes[0].emit("playing");
      h.fakes[0].emit("ended");
      await flush();
      expect(r.onEnded).not.toHaveBeenCalled();
      h.speech.spoken[0].emit("end");
      await flush();
      expect(r.calls).toEqual(["ended"]);
      expect(vi.getTimerCount()).toBe(0);
    });

    it("mp3 lỗi và không có Web Speech → 'unavailable' và onEnded('unavailable')", async () => {
      const h = harness({ voices: null });
      const r = recorder();
      const p = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      h.fakes[0].emit("error");
      expect(await p).toBe("unavailable");
      await flush();
      expect(r.calls).toEqual(["unavailable"]);
      expect(h.fakes[0].listenerCount()).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
    });

    it("createAudio ném lỗi → fallback, onEnded theo utterance", async () => {
      const h = harness();
      h.env.createAudio = () => {
        throw new Error("no audio");
      };
      const r = recorder();
      expect(await playText(h.env, HIT_TEXT, { onEnded: r.onEnded })).toBe(
        "fallback-spoken"
      );
      h.speech.spoken[0].emit("end");
      await flush();
      expect(r.calls).toEqual(["ended"]);
    });
  });

  // (7) lọc giọng vui qua fallback có onEnded
  describe("(7) giọng vui vẫn bị lọc khi fallback có onEnded (MG-01)", () => {
    it("Albert đứng đầu danh sách → chọn Samantha (fallback do mp3 lỗi)", async () => {
      const h = harness({
        voices: [
          { name: "Albert", lang: "en-US" },
          { name: "Zarvox", lang: "en-US" },
          { name: "Samantha", lang: "en-US" },
        ],
      });
      const r = recorder();
      const p = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      h.fakes[0].emit("error");
      expect(await p).toBe("fallback-spoken");
      const u = h.speech.spoken[0].u;
      expect(u.voice?.name).toBe("Samantha");
      expect(u.lang).toBe("en-US");
      expect(u.rate).toBe(0.8);
      h.speech.spoken[0].emit("end");
      await flush();
      expect(r.calls).toEqual(["ended"]);
    });

    it("chỉ có giọng vui → không gán voice (miss manifest)", async () => {
      const h = harness({
        voices: [
          { name: "Albert", lang: "en-US" },
          { name: "Fred", lang: "en-US" },
        ],
      });
      const r = recorder();
      expect(await playText(h.env, MISS_TEXT, { onEnded: r.onEnded })).toBe(
        "fallback-spoken"
      );
      expect(h.speech.spoken[0].u.voice).toBeUndefined();
      expect(h.speech.spoken[0].u.lang).toBe("en-US");
    });

    it("có onEnded hay không, giọng được chọn như nhau", async () => {
      const voices = [
        { name: "Albert", lang: "en-US" },
        { name: "Daniel", lang: "en-GB" },
        { name: "Google US English", lang: "en-US" },
      ];
      const a = harness({ voices });
      await playText(a.env, MISS_TEXT);
      const b = harness({ voices });
      await playText(b.env, MISS_TEXT, { onEnded: () => {} });
      expect(a.speech.spoken[0].u.voice?.name).toBe("Google US English");
      expect(b.speech.spoken[0].u.voice?.name).toBe(
        a.speech.spoken[0].u.voice?.name
      );
    });
  });

  // (8) không truyền options → như cũ; dọn sạch sau onEnded
  describe("(8) tương thích ngược và dọn dẹp", () => {
    it("không options: hit chỉ 3 listener (playing/canplay/error), 1 timer, không 'ended'", async () => {
      const h = harness();
      expect(vi.getTimerCount()).toBe(0);
      const p = playText(h.env, HIT_TEXT);
      const fa = h.fakes[0];
      expect(fa.listenerCount()).toBe(3);
      expect(fa.listenerCount("playing")).toBe(1);
      expect(fa.listenerCount("canplay")).toBe(1);
      expect(fa.listenerCount("error")).toBe(1);
      expect(fa.listenerCount("ended")).toBe(0);
      expect(vi.getTimerCount()).toBe(1);
      fa.emit("playing");
      expect(await p).toBe("played-file");
      expect(fa.listenerCount()).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
    });

    it("options không có onEnded (chỉ maxWaitMs) cũng như không options", async () => {
      const h = harness();
      const p = playText(h.env, HIT_TEXT, { maxWaitMs: 100 });
      expect(h.fakes[0].listenerCount()).toBe(3);
      expect(vi.getTimerCount()).toBe(1);
      h.fakes[0].emit("playing");
      expect(await p).toBe("played-file");
      expect(vi.getTimerCount()).toBe(0);
    });

    it("không options: lỗi/timeout 3s vẫn fallback như cũ, không timer thừa", async () => {
      const h = harness();
      const p = playText(h.env, HIT_TEXT);
      h.nowRef.t += 3000;
      vi.advanceTimersByTime(3000);
      expect(await p).toBe("fallback-spoken");
      expect(h.fakes[0].paused).toBe(true);
      expect(h.fakes[0].listenerCount()).toBe(0);
      expect(vi.getTimerCount()).toBe(0);

      const h2 = harness({ voices: null });
      const p2 = playText(h2.env, HIT_TEXT);
      h2.fakes[0].emit("error");
      expect(await p2).toBe("unavailable");
      expect(vi.getTimerCount()).toBe(0);
    });

    it("không options: miss manifest không timer, không bọc makeUtterance (utterance không listener)", async () => {
      const h = harness();
      expect(await playText(h.env, MISS_TEXT)).toBe("fallback-spoken");
      expect(vi.getTimerCount()).toBe(0);
      expect(h.speech.utterances).toHaveLength(1);
      expect(h.speech.utterances[0].listenerCount()).toBe(0);
      expect(await playText(harness({ voices: null }).env, MISS_TEXT)).toBe(
        "unavailable"
      );
      expect(vi.getTimerCount()).toBe(0);
    });

    it("có onEnded: thêm đúng 'ended'+'error' trên audio và 1 timer; sau onEnded dọn sạch", async () => {
      const h = harness();
      const r = recorder();
      const p = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      const fa = h.fakes[0];
      expect(fa.listenerCount("ended")).toBe(1);
      expect(fa.listenerCount("error")).toBe(2);
      expect(fa.listenerCount()).toBe(5);
      expect(vi.getTimerCount()).toBe(2); // 3s phát + maxWaitMs
      fa.emit("playing");
      await p;
      expect(fa.listenerCount()).toBe(2); // còn 'ended'/'error' chờ kết thúc
      expect(vi.getTimerCount()).toBe(1);
      fa.emit("ended");
      await flush();
      expect(r.calls).toEqual(["ended"]);
      expect(fa.listenerCount()).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
    });

    it("có onEnded qua Web Speech: utterance có listener, dọn sạch sau 'end'", async () => {
      const h = harness();
      const r = recorder();
      await playText(h.env, MISS_TEXT, { onEnded: r.onEnded });
      const fu = h.speech.utterances[0];
      expect(fu.listenerCount("end")).toBe(1);
      expect(fu.listenerCount("error")).toBe(1);
      expect(vi.getTimerCount()).toBe(1);
      fu.emit("end");
      await flush();
      expect(r.calls).toEqual(["ended"]);
      expect(fu.listenerCount()).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
    });

    it("onEnded ném lỗi không làm hỏng playText kế tiếp", async () => {
      const h = harness();
      const p = playText(h.env, HIT_TEXT, {
        onEnded: () => {
          throw new Error("caller bug");
        },
      });
      h.fakes[0].emit("playing");
      await p;
      h.fakes[0].emit("ended");
      await flush();
      const r = recorder();
      const p2 = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      h.fakes[1].emit("playing");
      expect(await p2).toBe("played-file");
      h.fakes[1].emit("ended");
      await flush();
      expect(r.calls).toEqual(["ended"]);
    });
  });

  // (9) CR-02: 'canplay' rồi play() bị từ chối
  describe("(9) 'canplay' rồi play() reject (CR-02)", () => {
    it("có onEnded → onEnded('unavailable') ngay, không chờ timeout, không timer còn lại", async () => {
      const h = harness({ playMode: "reject" });
      const r = recorder();
      const p = playText(h.env, HIT_TEXT, { onEnded: r.onEnded });
      h.fakes[0].emit("canplay"); // trước khi rejection của play() kịp chạy
      expect(await p).toBe("played-file");
      await flush();
      expect(r.calls).toEqual(["unavailable"]);
      expect(h.speech.spoken).toHaveLength(0);
      expect(h.fakes[0].paused).toBe(true);
      expect(h.fakes[0].listenerCount()).toBe(0);
      expect(vi.getTimerCount()).toBe(0);

      // Sự kiện/timeout muộn không gọi lần hai.
      h.fakes[0].emit("ended");
      vi.advanceTimersByTime(ENDED_TIMEOUT_MS * 2);
      await flush();
      expect(r.onEnded).toHaveBeenCalledTimes(1);
    });

    it("không options → như cũ: 'played-file', không fallback, không pause, không timer", async () => {
      const h = harness({ playMode: "reject" });
      const p = playText(h.env, HIT_TEXT);
      h.fakes[0].emit("canplay");
      expect(await p).toBe("played-file");
      await flush();
      expect(h.speech.spoken).toHaveLength(0);
      expect(h.fakes[0].paused).toBe(false);
      expect(h.fakes[0].listenerCount()).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
