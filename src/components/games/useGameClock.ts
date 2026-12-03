"use client";
// Nối máy trạng thái thuần src/lib/games/clock.ts với setInterval 250ms và
// visibilitychange (tab ẩn → pause 'hidden'). Không có logic giờ ở đây.
import { useCallback, useEffect, useRef, useState } from "react";
import type { PauseReason } from "@/types/games";
import {
  createClock,
  pause as pauseClock,
  playElapsedMs as clockPlayElapsedMs,
  resume as resumeClock,
  startCountdown,
  tick,
  type ClockSnapshot,
  type ClockState,
} from "@/lib/games/clock";

export const CLOCK_TICK_MS = 250;

export interface UseGameClock {
  snapshot: ClockSnapshot;
  /** Bắt đầu (hoặc chơi lại) bằng đếm ngược 3-2-1. */
  start: () => void;
  pause: (reason: PauseReason) => void;
  resume: (reason: PauseReason) => void;
  /** Thời gian chơi hoạt động hiện tại (ms, không tính lúc dừng), đọc tức thì. */
  getPlayElapsedMs: () => number;
}

const now = () => Date.now();

export function useGameClock(): UseGameClock {
  const clockRef = useRef<ClockState>(createClock(0));
  const [snapshot, setSnapshot] = useState<ClockSnapshot>(() => tick(clockRef.current, 0));

  const refresh = useCallback(() => {
    setSnapshot(tick(clockRef.current, now()));
  }, []);

  const start = useCallback(() => {
    clockRef.current = startCountdown(clockRef.current, now());
    refresh();
  }, [refresh]);

  const pause = useCallback(
    (reason: PauseReason) => {
      clockRef.current = pauseClock(clockRef.current, reason, now());
      refresh();
    },
    [refresh]
  );

  const resume = useCallback(
    (reason: PauseReason) => {
      clockRef.current = resumeClock(clockRef.current, reason, now());
      refresh();
    },
    [refresh]
  );

  const getPlayElapsedMs = useCallback(() => clockPlayElapsedMs(clockRef.current, now()), []);

  // Nhịp 250ms chỉ khi đang đếm ngược/chơi và không dừng.
  const ticking =
    (snapshot.phase === "countdown" || snapshot.phase === "running") && !snapshot.paused;
  useEffect(() => {
    if (!ticking) return;
    const id = window.setInterval(refresh, CLOCK_TICK_MS);
    return () => window.clearInterval(id);
  }, [ticking, refresh]);

  // Tab bị ẩn → dừng 'hidden'; hiện lại → gỡ.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") pause("hidden");
      else resume("hidden");
    };
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [pause, resume]);

  return { snapshot, start, pause, resume, getPlayElapsedMs };
}
