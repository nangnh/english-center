"use client";
// Phát tiếng cho Góc chơi (MG-01): mọi văn bản đi qua playText (mp3 trước,
// Web Speech chỉ khi thiếu/lỗi, do audio.ts quyết định). Không gọi thẳng
// API đọc của Web Speech ở đây.
//
// Đồng hồ: đặt pause 'audio' ngay khi gọi play(), chỉ gỡ trong onEnded
// (ended/error/timeout/stopped/unavailable) của đúng lượt mới nhất, nên giờ
// đứng suốt lúc đang phát. Unmount/rời trang → stopCurrent và gỡ pause.
import { useCallback, useEffect, useRef, useState } from "react";
import type { PauseReason } from "@/types/games";
import {
  playText,
  stopCurrent,
  type AudioEnv,
  type AudioManifest,
  type PlayEndReason,
  type PlayOutcome,
} from "@/lib/audio";
import { getAudioManifest } from "@/lib/audioManifest";
import { cancelSpeech, getBrowserSpeechEnv } from "@/lib/speech";
import { playCorrectSound, playWrongSound } from "@/lib/sound";

export interface UseGameAudioOptions {
  /** Thường là pause/resume của useGameClock. */
  pause: (reason: PauseReason) => void;
  resume: (reason: PauseReason) => void;
  /** useSettings().soundOn: chỉ phát âm phản hồi đúng/sai khi bật. */
  soundOn: boolean;
}

export interface UseGameAudio {
  /** Phát văn bản tiếng Anh; resolve PlayOutcome như playText. */
  play: (text: string) => Promise<PlayOutcome>;
  /** Dừng phát hiện tại (onEnded 'stopped' sẽ gỡ pause 'audio'). */
  stop: () => void;
  /** Âm phản hồi đúng/sai, chỉ khi soundOn. */
  feedback: (correct: boolean) => void;
  playing: boolean;
  /** true sau khi một lượt phát trả 'unavailable' (trò Nghe chuyển chế độ chữ). */
  unavailable: boolean;
  lastEndReason: PlayEndReason | null;
}

export function useGameAudio({ pause, resume, soundOn }: UseGameAudioOptions): UseGameAudio {
  const envRef = useRef<AudioEnv | null>(null);
  const manifestRef = useRef<AudioManifest | null>(null);
  const mountedRef = useRef(true);
  const playIdRef = useRef(0);
  const pauseRef = useRef(pause);
  const resumeRef = useRef(resume);
  const [playing, setPlaying] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [lastEndReason, setLastEndReason] = useState<PlayEndReason | null>(null);

  useEffect(() => {
    pauseRef.current = pause;
    resumeRef.current = resume;
  }, [pause, resume]);

  // Dựng AudioEnv lười như AudioButton: không tạo HTMLAudioElement lúc mount.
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

  const shutdown = useCallback(() => {
    playIdRef.current += 1; // vô hiệu onEnded của lượt cũ
    const env = envRef.current;
    if (env) {
      stopCurrent(env);
      cancelSpeech(env.speechEnv);
    }
    resumeRef.current("audio");
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const onPageHide = () => shutdown();
    window.addEventListener("pagehide", onPageHide);
    return () => {
      mountedRef.current = false;
      window.removeEventListener("pagehide", onPageHide);
      shutdown();
    };
  }, [shutdown]);

  const play = useCallback(
    async (text: string): Promise<PlayOutcome> => {
      const id = ++playIdRef.current;
      // Dừng giờ ngay từ lúc gọi (kể cả lúc còn tải manifest).
      pauseRef.current("audio");
      if (mountedRef.current) setPlaying(true);
      const onEnded = (reason: PlayEndReason) => {
        // Lượt cũ bị lượt mới thay ('stopped') không được gỡ pause của lượt mới.
        if (id !== playIdRef.current) return;
        resumeRef.current("audio");
        if (!mountedRef.current) return;
        setPlaying(false);
        setLastEndReason(reason);
        if (reason === "unavailable") setUnavailable(true);
      };
      const env = await ensureEnv();
      if (id !== playIdRef.current) {
        // Bị thay/unmount trong lúc tải manifest: không phát nữa.
        return "unavailable";
      }
      let outcome: PlayOutcome;
      try {
        outcome = await playText(env, text, { onEnded });
      } catch {
        // playText tự báo onEnded('unavailable') khi Promise bị reject.
        outcome = "unavailable";
      }
      if (mountedRef.current && id === playIdRef.current && outcome !== "unavailable") {
        setUnavailable(false);
      }
      return outcome;
    },
    [ensureEnv]
  );

  const stop = useCallback(() => {
    const env = envRef.current;
    if (env) {
      // onEnded('stopped') của lượt hiện tại sẽ gỡ pause 'audio'.
      stopCurrent(env);
      cancelSpeech(env.speechEnv);
      return;
    }
    // Chưa có env (đang tải manifest): hủy lượt đang chờ, chưa gọi playText nên tự gỡ.
    playIdRef.current += 1;
    resumeRef.current("audio");
    if (mountedRef.current) setPlaying(false);
  }, []);

  const feedback = useCallback(
    (correct: boolean) => {
      if (!soundOn) return;
      if (correct) playCorrectSound();
      else playWrongSound();
    },
    [soundOn]
  );

  return { play, stop, feedback, playing, unavailable, lastEndReason };
}
