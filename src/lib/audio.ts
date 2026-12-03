// Audio_Player (runtime): tra manifest theo văn bản đã chuẩn hóa, phát .mp3 tĩnh
// qua HTMLAudioElement, dừng audio đang phát, áp timeout 3 giây, và suy biến về
// Web Speech API (src/lib/speech.ts) khi thiếu/lỗi (R2.4, R3, R5.2, R6.3).
//
// Logic tách khỏi DOM-cụ-thể để test được, theo đúng phong cách speech.ts
// (inject môi trường qua AudioEnv).

import { normalizeText } from "./audio-key";
import { speak, type SpeechEnv } from "./speech";

/**
 * Manifest tra cứu audio tạo sẵn. Runtime chỉ cần `byText` (khóa = văn bản đã
 * chuẩn hóa → đường dẫn tĩnh "/audio/<hash>.mp3"). Giữ cấu trúc tương thích với
 * manifest của generator (còn có `byHash`) nhưng KHÔNG yêu cầu `byHash` ở runtime.
 */
export interface AudioManifest {
  version: number;
  byText: Record<string, string>; // normalizedText -> "/audio/<hash>.mp3"
}

/**
 * Môi trường inject cho Audio_Player — cho phép thay HTMLAudioElement và
 * SpeechEnv bằng fake khi test (giống getBrowserSpeechEnv của speech.ts).
 */
export interface AudioEnv {
  manifest: AudioManifest;
  createAudio: (src: string) => HTMLAudioElement; // injectable để test
  speechEnv: SpeechEnv;
  now: () => number;
}

export type PlayOutcome =
  | "played-file" // phát mp3 thành công
  | "fallback-spoken" // đã suy biến sang Web Speech và đọc được
  | "unavailable"; // cả hai đều không được -> UI hiện thông báo

/** Lý do kết thúc phát, báo qua `PlayTextOptions.onEnded`. */
export type PlayEndReason =
  | "ended" // phát xong (mp3 'ended' / utterance 'end')
  | "error" // lỗi sau khi đã phát (mp3 'error' / utterance 'error')
  | "timeout" // không có sự kiện kết thúc trong maxWaitMs
  | "stopped" // bị stopCurrent hoặc playText mới thay thế
  | "unavailable"; // không đọc được (cả mp3 và Web Speech đều không phát)

/** Thời gian chờ tối đa mặc định cho sự kiện kết thúc, tính từ lúc gọi playText. */
export const ENDED_TIMEOUT_MS = 8000;

export interface PlayTextOptions {
  /** Gọi đúng một lần khi phát xong / lỗi / bị thay / không phát được / hết giờ. */
  onEnded?: (reason: PlayEndReason) => void;
  /** Mặc định ENDED_TIMEOUT_MS. */
  maxWaitMs?: number;
}

/** Ngưỡng chuyển fallback khi phát tệp (R3.2). */
const PLAY_TIMEOUT_MS = 3000;

// Audio hiện đang được module phát; dùng để dừng trước khi phát mới (R6.3).
let currentAudio: HTMLAudioElement | null = null;

/**
 * Theo dõi lúc kết thúc của một lượt playText có onEnded. Chỉ tạo khi caller
 * truyền options.onEnded; không có thì không thêm listener/timer nào.
 */
interface EndTracker {
  /** Kết thúc lượt (lần đầu thắng), dọn listener/timer, báo onEnded. */
  finish: (reason: PlayEndReason) => void;
  /** Đăng ký hàm dọn dẹp (gỡ listener) chạy khi finish. */
  addCleanup: (fn: () => void) => void;
  /** Gọi khi Promise<PlayOutcome> của playText đã resolve. */
  markResolved: () => void;
}

// Lượt có onEnded đang chờ kết thúc; bị thay bởi playText mới hoặc stopCurrent.
let pendingEnd: EndTracker | null = null;

/**
 * Lượt phát mp3 còn đang chờ tín hiệu phát được ('playing'/'canplay'/play()
 * resolve) trong cửa sổ 3s. Mỗi lượt là một token riêng; khi bị thay (playText
 * mới) hoặc bị stopCurrent, lượt cũ bị hủy ngay: xóa timer 3s, gỡ listener,
 * KHÔNG fallback Web Speech, KHÔNG pause audio của lượt khác.
 */
interface PendingTurn {
  abort: () => void;
}
let pendingTurn: PendingTurn | null = null;

/** Hủy lượt mp3 còn chờ phát (nếu có). */
function abortPendingTurn(): void {
  const turn = pendingTurn;
  pendingTurn = null;
  turn?.abort();
}

function createEndTracker(options: PlayTextOptions): EndTracker | null {
  const onEnded = options.onEnded;
  if (typeof onEnded !== "function") return null;

  let finished = false;
  let resolved = false;
  let reason: PlayEndReason | null = null;
  let notified = false;
  const cleanups: Array<() => void> = [];
  let timerId: ReturnType<typeof setTimeout> | undefined;

  const notify = () => {
    if (notified || reason === null || !resolved) return;
    notified = true;
    try {
      onEnded(reason);
    } catch {
      // không để lỗi của caller lan vào luồng phát
    }
  };

  const tracker: EndTracker = {
    finish: (r) => {
      if (finished) return;
      finished = true;
      reason = r;
      if (timerId !== undefined) clearTimeout(timerId);
      for (const fn of cleanups.splice(0)) {
        try {
          fn();
        } catch {
          // bỏ qua
        }
      }
      if (pendingEnd === tracker) pendingEnd = null;
      // onEnded luôn đến sau khi Promise<PlayOutcome> resolve.
      notify();
    },
    addCleanup: (fn) => {
      if (finished) {
        fn();
        return;
      }
      cleanups.push(fn);
    },
    markResolved: () => {
      resolved = true;
      notify();
    },
  };

  const maxWaitMs =
    typeof options.maxWaitMs === "number" && options.maxWaitMs >= 0
      ? options.maxWaitMs
      : ENDED_TIMEOUT_MS;
  timerId = setTimeout(() => tracker.finish("timeout"), maxWaitMs);

  return tracker;
}

/** Kết thúc lượt có onEnded đang chờ (nếu có) với lý do 'stopped'. */
function stopPendingEnd(): void {
  const pending = pendingEnd;
  pendingEnd = null;
  pending?.finish("stopped");
}

/** Dừng phần tử audio đang phát, không đụng tới lượt onEnded đang chờ. */
function pauseCurrentAudio(): void {
  const audio = currentAudio;
  currentAudio = null;
  if (!audio) return;
  try {
    audio.pause();
  } catch {
    // bỏ qua — môi trường có thể không hỗ trợ pause
  }
}

/** Dừng audio đang phát (R6.3). An toàn khi không có gì đang phát. */
export function stopCurrent(_env: AudioEnv): void {
  abortPendingTurn();
  stopPendingEnd();
  pauseCurrentAudio();
}

/**
 * Bọc makeUtterance để gắn 'end'/'error' của utterance vào tracker (không sửa
 * speech.ts; speak() vẫn chọn giọng, lọc giọng vui như cũ).
 */
function trackedSpeechEnv(env: AudioEnv, tracker: EndTracker): SpeechEnv {
  const base = env.speechEnv;
  return {
    synth: base.synth,
    makeUtterance: (text: string) => {
      const u = base.makeUtterance(text);
      if (u && typeof u.addEventListener === "function") {
        const onEnd = () => tracker.finish("ended");
        const onErr = () => tracker.finish("error");
        u.addEventListener("end", onEnd);
        u.addEventListener("error", onErr);
        tracker.addCleanup(() => {
          u.removeEventListener("end", onEnd);
          u.removeEventListener("error", onErr);
        });
      }
      return u;
    },
  };
}

/** Suy biến sang Web Speech cho `rawText`; ánh xạ kết quả sang PlayOutcome. */
function fallbackSpeak(
  env: AudioEnv,
  rawText: string,
  tracker: EndTracker | null = null
): PlayOutcome {
  const speechEnv = tracker ? trackedSpeechEnv(env, tracker) : env.speechEnv;
  const outcome: PlayOutcome =
    speak(speechEnv, rawText) === "spoken" ? "fallback-spoken" : "unavailable";
  if (tracker && outcome === "unavailable") tracker.finish("unavailable");
  return outcome;
}

/**
 * Phát một văn bản:
 *   1. key = normalizeText(rawText); src = manifest.byText[key].
 *   2. Miss manifest → fallback speak(rawText) (R3.1): "spoken" → "fallback-spoken",
 *      ngược lại → "unavailable" (R3.4).
 *   3. Hit → stopCurrent (R6.3), tạo HTMLAudioElement(src), play(). Chạy đua giữa
 *      tín hiệu phát được (playing/canplay/play() resolve) và timeout 3s (R3.2).
 *      Lỗi (onerror) HOẶC quá 3s chưa phát → dừng tệp + fallback speak (R3.2);
 *      ánh xạ "fallback-spoken"/"unavailable". Phát được → "played-file".
 *
 * Caller cho câu listening-choice truyền đúng speechTextEn làm rawText nên fallback
 * chỉ đọc văn bản nguồn, không lộ đáp án (R3.5 do caller giữ, không đọc options ở đây).
 */
export function playText(
  env: AudioEnv,
  rawText: string,
  options?: PlayTextOptions
): Promise<PlayOutcome> {
  // Lượt trước (nếu còn chờ phát mp3) bị hủy; lượt có onEnded trước đó bị thay.
  abortPendingTurn();
  stopPendingEnd();
  const tracker = options ? createEndTracker(options) : null;
  if (tracker) pendingEnd = tracker;

  const result = playTextInner(env, rawText, tracker);
  if (tracker) {
    void result.then(
      () => tracker.markResolved(),
      () => {
        tracker.markResolved();
        tracker.finish("unavailable");
      }
    );
  }
  return result;
}

function playTextInner(
  env: AudioEnv,
  rawText: string,
  tracker: EndTracker | null
): Promise<PlayOutcome> {
  const key = normalizeText(rawText);
  const src = env.manifest.byText[key];

  // Miss manifest → fallback ngay (R3.1 / R3.4).
  if (!src) {
    return Promise.resolve(fallbackSpeak(env, rawText, tracker));
  }

  // Hit → dừng audio cũ rồi phát tệp (R6.3).
  pauseCurrentAudio();

  return new Promise<PlayOutcome>((resolve) => {
    let audio: HTMLAudioElement;
    try {
      audio = env.createAudio(src);
    } catch {
      // Không tạo được audio tệp → fallback (R3.2).
      resolve(fallbackSpeak(env, rawText, tracker));
      return;
    }

    currentAudio = audio;

    // Chỉ khi có onEnded: theo dõi 'ended'/'error' của tệp sau khi đã phát.
    let filePlayed = false;
    let detachEndTracking = () => {};
    if (tracker) {
      const onFileEnded = () => tracker.finish("ended");
      const onFileError = () => {
        if (filePlayed) tracker.finish("error");
      };
      audio.addEventListener("ended", onFileEnded);
      audio.addEventListener("error", onFileError);
      detachEndTracking = () => {
        audio.removeEventListener("ended", onFileEnded);
        audio.removeEventListener("error", onFileError);
      };
      tracker.addCleanup(detachEndTracking);
    }

    let settled = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    // Token của lượt này; bị hủy khi có playText mới hoặc stopCurrent.
    const turn: PendingTurn = {
      abort: () => {
        if (settled) return;
        settled = true;
        cleanup();
        detachEndTracking();
        // Chỉ dừng audio của chính lượt này (chưa phát), không đụng lượt khác.
        if (currentAudio === audio) currentAudio = null;
        try {
          audio.pause();
        } catch {
          // bỏ qua
        }
        // Chọn "played-file" (không thêm giá trị mới): lượt bị thay/dừng không
        // phải lỗi, nên không để UI hiện thông báo "không phát được"
        // (AudioButton coi "unavailable" là tắt nút). onEnded báo 'stopped'.
        resolve("played-file");
      },
    };
    pendingTurn = turn;

    const cleanup = () => {
      if (pendingTurn === turn) pendingTurn = null;
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("canplay", onCanPlay);
      audio.removeEventListener("error", onError);
    };

    // Lượt đã settle chỉ nhờ 'canplay' (chưa có 'playing'/play() resolve).
    let settledViaCanplay = false;

    // Phát được → played-file (R2.4).
    const onPlaying = () => {
      if (settled) return;
      settled = true;
      filePlayed = true;
      cleanup();
      resolve("played-file");
    };
    const onCanPlay = () => {
      if (settled) return;
      settledViaCanplay = true;
      onPlaying();
    };

    // Lỗi tải/phát HOẶC quá 3s chưa phát → dừng tệp + fallback (R3.2).
    const fallback = () => {
      if (settled) return;
      settled = true;
      cleanup();
      // Tệp không phát được: bỏ theo dõi 'ended' của tệp, theo dõi utterance.
      detachEndTracking();
      pauseCurrentAudio();
      resolve(fallbackSpeak(env, rawText, tracker));
    };

    const onError = () => fallback();

    // CR-02: play() bị từ chối (vd chặn autoplay) SAU khi đã settle qua 'canplay':
    // tệp không phát và sẽ không có 'ended'. Chỉ khi có tracker (onEnded): kết thúc
    // ngay bằng 'unavailable' để caller chuyển sang chữ, không chờ ENDED_TIMEOUT_MS.
    // Không có tracker thì giữ hành vi cũ (bỏ qua, như fallback khi đã settle).
    const onPlayRejected = () => {
      if (!settled) {
        fallback();
        return;
      }
      if (!tracker || !settledViaCanplay) return;
      detachEndTracking();
      if (currentAudio === audio) pauseCurrentAudio();
      tracker.finish("unavailable");
    };

    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("canplay", onCanPlay);
    audio.addEventListener("error", onError);

    // Timeout 3s dựa trên env.now()/setTimeout; quá hạn chưa phát → fallback (R3.2).
    const startedAt = env.now();
    timeoutId = setTimeout(() => {
      if (settled) return;
      if (env.now() - startedAt >= PLAY_TIMEOUT_MS) {
        fallback();
      }
    }, PLAY_TIMEOUT_MS);

    // play() có thể trả Promise bị reject (autoplay/giải mã lỗi) → fallback.
    try {
      const p = audio.play() as unknown;
      if (p && typeof (p as Promise<void>).then === "function") {
        (p as Promise<void>).then(onPlaying, onPlayRejected);
      }
    } catch {
      fallback();
    }
  });
}

/**
 * Phát một lời động viên (Encouragement_Message) theo kiểu "fire-and-forget".
 *
 * Dùng ĐÚNG cùng đường đi phát âm như mọi Pronounceable_Text khác: ủy quyền cho
 * `playText`, nên câu động viên được tra `manifest.byText` → phát `.mp3` tĩnh, và
 * khi miss/lỗi/quá hạn thì suy biến về Web Speech API đọc chính câu động viên đó
 * (tái dùng chuỗi manifest → mp3 → Web Speech fallback của `playText` — R8.2, R8.3).
 *
 * Hàm là KHÔNG CHẶN (non-blocking): nó trả về `void` ngay lập tức và KHÔNG BAO GIỜ
 * ném lỗi, cũng không trả về giá trị ảnh hưởng tới luồng xử lý câu hỏi. Mọi
 * `PlayOutcome` ("played-file" | "fallback-spoken" | "unavailable") đều được bỏ
 * qua một cách an toàn, và mọi lỗi — kể cả khi `playText` ném đồng bộ — đều được
 * nuốt để việc phát hay thất bại khi phát không bao giờ làm gián đoạn phiên học
 * (R8.4). Trạng thái câu hỏi hiện tại luôn được giữ nguyên.
 */
export function playEncouragement(env: AudioEnv, text: string): void {
  try {
    // Nuốt mọi rejection của Promise; không await để không chặn luồng câu hỏi.
    void playText(env, text).catch(() => {});
  } catch {
    // Phòng thủ: kể cả khi playText ném đồng bộ, không để lỗi lan ra ngoài.
  }
}
