"use client";
// Lớp phủ tạm dừng: "Tiếp tục" (focus sẵn) và link "Về Góc chơi".
// Modal: Esc tiếp tục; Tab/Shift+Tab chỉ đi vòng trong lớp phủ (CR-04, như GameSheet).
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { buttonClass } from "@/components/ui/Button";
import { GAME_CONTROLS_VI } from "@/lib/games/strings";

interface PauseOverlayProps {
  open: boolean;
  onResume: () => void;
  hubHref?: string;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

export function PauseOverlay({ open, onResume, hubHref = "/games/" }: PauseOverlayProps) {
  const titleId = useId();
  const resumeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    resumeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onResume();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      // Focus lọt ra ngoài (vd. bấm chuột phía sau) → kéo về trong lớp phủ.
      if (!(current instanceof Node) || !dialogRef.current.contains(current)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && current === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && current === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onResume]);

  if (!open) return null;
  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-40 flex items-center justify-center bg-garden-ink/40 p-4"
    >
      <div className="eg-card flex w-full max-w-xs flex-col items-stretch gap-3 p-5 text-center">
        <h2 id={titleId} className="text-2xl font-black text-garden-ink">
          <span aria-hidden="true">⏸ </span>
          {GAME_CONTROLS_VI.pause}
        </h2>
        <button ref={resumeRef} type="button" onClick={onResume} className={buttonClass("primary", "lg")}>
          {GAME_CONTROLS_VI.resume}
        </button>
        <Link href={hubHref} className={buttonClass("secondary", "md")}>
          {GAME_CONTROLS_VI.backToHub}
        </Link>
      </div>
    </div>
  );
}
