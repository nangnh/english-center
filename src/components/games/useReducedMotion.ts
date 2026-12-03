"use client";
import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mql = window.matchMedia(QUERY);
  if (typeof mql.addEventListener === "function") {
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }
  // Safari cũ
  mql.addListener(onChange);
  return () => mql.removeListener(onChange);
}

function getSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(QUERY).matches;
}

/** Server và lần render đầu coi như "giảm chuyển động" để không nháy animation trước khi biết. */
function getServerSnapshot(): boolean {
  return true;
}

/**
 * true khi người dùng bật prefers-reduced-motion: reduce. Khi true, component
 * Góc chơi KHÔNG gắn class eg-game-* (ngoài khối giảm chung trong globals.css).
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Trả `className` khi được phép chuyển động, ngược lại chuỗi rỗng. */
export function motionClass(reduced: boolean, className: string): string {
  return reduced ? "" : className;
}
