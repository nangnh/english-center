"use client";
// Phát tiếng cho Luyện âm (MG-01, C-1 = C, P-4, P-5).
// - Mọi văn bản đi qua playText(env, text) của src/lib/audio.ts: mp3 trong
//   manifest trước, Web Speech chỉ khi thiếu/lỗi (audio.ts quyết định).
// - Chỉ phát văn bản thuộc spokenTextsOf(set) và không phải chữ/âm đứng riêng
//   (isSpeakable); văn bản khác bị bỏ qua, không phát.
// - AudioEnv dựng lười khi trẻ bấm (như AudioButton), không tự phát khi đổi bước.
// - Lần đầu không phát được ('unavailable' hoặc không dựng được env) → bật chế
//   độ thay thế cho cả lượt (chữ dưới tranh), không ảnh hưởng điểm.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  playText,
  stopCurrent,
  type AudioEnv,
  type AudioManifest,
  type PlayEndReason,
  type PlayOutcome,
} from "@/lib/audio";
import { getAudioManifest } from "@/lib/audioManifest";
import { isSpeakable, type SpokenOptions } from "@/lib/phonics/spoken";
import { cancelSpeech, getBrowserSpeechEnv } from "@/lib/speech";
import type { PhonicsSet } from "@/types/phonics";

/** Kết quả play(): như PlayOutcome, thêm "blocked" khi văn bản không được phép phát. */
export type PhonicsPlayOutcome = PlayOutcome | "blocked";

export interface UsePhonicsAudio {
  play: (text: string) => Promise<PhonicsPlayOutcome>;
  stop: () => void;
  /** Văn bản đang phát (để nút loa hiện trạng thái), null khi rảnh. */
  playingText: string | null;
  /** true sau lần đầu không phát được; giữ suốt lượt (P-4). */
  unavailable: boolean;
  /** Văn bản có được phép phát không (để ẩn/khóa nút loa). */
  canPlay: (text: string) => boolean;
}

export function usePhonicsAudio(
  set: PhonicsSet,
  spokenOptions: SpokenOptions = {}
): UsePhonicsAudio {
  const readPrompts = spokenOptions.readPrompts === true;
  const envRef = useRef<AudioEnv | null>(null);
  const manifestRef = useRef<AudioManifest | null>(null);
  const mountedRef = useRef(true);
  const playIdRef = useRef(0);
  const [playingText, setPlayingText] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  const opts = useMemo<SpokenOptions>(() => ({ readPrompts }), [readPrompts]);
  const canPlay = useCallback((text: string) => isSpeakable(set, text, opts), [set, opts]);

  const ensureEnv = useCallback(async (): Promise<AudioEnv> => {
    if (envRef.current) return envRef.current;
    if (!manifestRef.current) manifestRef.current = await getAudioManifest();
    const env: AudioEnv = {
      manifest: manifestRef.current,
      createAudio: (src: string) => new Audio(src),
      speechEnv: getBrowserSpeechEnv(),
      now: () => Date.now(),
    };
    envRef.current = env;
    return env;
  }, []);

  const stop = useCallback(() => {
    playIdRef.current += 1; // vô hiệu onEnded của lượt cũ
    const env = envRef.current;
    if (env) {
      stopCurrent(env);
      cancelSpeech(env.speechEnv);
    }
    if (mountedRef.current) setPlayingText(null);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const onPageHide = () => stop();
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      stop();
      mountedRef.current = false;
    };
  }, [stop]);

  const play = useCallback(
    async (rawText: string): Promise<PhonicsPlayOutcome> => {
      const text = rawText.trim();
      if (!canPlay(text)) return "blocked";
      const id = ++playIdRef.current;
      setPlayingText(text);
      const onEnded = (_reason: PlayEndReason) => {
        if (id !== playIdRef.current || !mountedRef.current) return;
        setPlayingText(null);
      };
      let outcome: PlayOutcome;
      try {
        const env = await ensureEnv();
        if (id !== playIdRef.current) return "blocked"; // bị thay/unmount khi đang tải manifest
        outcome = await playText(env, text, { onEnded });
      } catch {
        outcome = "unavailable";
      }
      if (mountedRef.current && id === playIdRef.current) {
        if (outcome === "unavailable") {
          setUnavailable(true);
          setPlayingText(null);
        }
      }
      return outcome;
    },
    [canPlay, ensureEnv]
  );

  return { play, stop, playingText, unavailable, canPlay };
}
