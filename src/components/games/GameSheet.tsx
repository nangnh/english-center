"use client";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import type { GameId, LessonSelection } from "@/types/games";
import { buttonClass } from "@/components/ui/Button";
import { getGameEntry, gamePlayHref, lessonLabel, lessonsFor } from "@/lib/games/catalog";
import { getGameRecord, type GamesStore } from "@/lib/games/storage";
import { GAME_CONTROLS_VI, GAME_KIND_LABELS_VI } from "@/lib/games/strings";
import { TURN_SECONDS } from "@/lib/games/rules";

interface GameSheetProps {
  game: GameId;
  /** Kỷ lục đã nạp sau mount; null khi chưa nạp. */
  store: GamesStore | null;
  onClose: () => void;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

function Stars({ count }: { count: 0 | 1 | 2 | 3 }) {
  return (
    <span aria-hidden className="text-xl tracking-wide">
      {[1, 2, 3].map((n) => (
        <span key={n} className={n <= count ? "text-garden-amber" : "text-[#7b8a82]"}>
          ★
        </span>
      ))}
    </span>
  );
}

// Bottom sheet chọn bài cho một trò: dialog modal, focus trap, Esc/× đóng.
export function GameSheet({ game, store, onClose }: GameSheetProps) {
  const entry = getGameEntry(game);
  const lessons = lessonsFor(game);
  const [selection, setSelection] = useState<LessonSelection>("mix");
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const groupName = useId();
  const groupLabelId = useId();

  // Focus vào nút đóng khi mở; khóa cuộn nền.
  useEffect(() => {
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !panelRef.current) return;
    const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null || el === document.activeElement
    );
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  // DA-07: khi radio nhận focus (Tab/mũi tên), cuộn cả nhãn vào vùng nhìn thấy của hộp cuộn.
  function revealOption(e: React.FocusEvent<HTMLInputElement>) {
    const label = e.currentTarget.closest("label");
    // TD-27: jsdom và trình duyệt cũ có thể thiếu scrollIntoView.
    if (label && typeof label.scrollIntoView === "function") {
      label.scrollIntoView({ block: "nearest" });
    }
  }

  const record = store ? getGameRecord(store, game, selection) : null;
  const kindLabel = `${GAME_KIND_LABELS_VI[entry.kind]} • ${TURN_SECONDS} giây`;

  const optionClass = (checked: boolean) =>
    // DA-07: `relative` để input sr-only (absolute) nằm trong hộp cuộn, không định vị theo dialog.
    `relative scroll-m-1.5 flex min-h-[48px] w-full cursor-pointer items-center gap-2 rounded-bubble border-2 px-4 py-2 text-base font-bold ` +
    // DA-06: viền chỉ khi focus bằng bàn phím (input ẩn :focus-visible), chạm tay không hiện.
    `has-[:focus-visible]:outline has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-garden-sun ` +
    (checked
      ? "border-garden-deep bg-garden-mint text-garden-deep"
      : "border-garden-line bg-white text-garden-ink hover:bg-garden-meadow");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" onKeyDown={handleKeyDown}>
      <div className="absolute inset-0 bg-garden-ink/40" aria-hidden onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-card bg-white p-5 shadow-xl sm:rounded-card"
      >
        <div aria-hidden className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-garden-line sm:hidden" />
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-bubble bg-garden-cream text-3xl"
          >
            {entry.icon}
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} lang="en" className="text-2xl font-black text-garden-ink">
              {entry.nameEn}
            </h2>
            <p className="mt-1 inline-block whitespace-nowrap rounded-full bg-garden-cream px-3 py-0.5 text-sm font-bold text-garden-soil">
              {kindLabel}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="eg-press flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-garden-meadow text-2xl font-black text-garden-ink hover:bg-garden-mint"
          >
            <span aria-hidden>×</span>
          </button>
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-bubble bg-garden-cream p-4" aria-live="polite">
          <span aria-hidden className="text-3xl">
            🏆
          </span>
          <div>
            <p className="text-sm font-bold text-garden-soil">{GAME_CONTROLS_VI.record}</p>
            {store === null ? (
              <p className="text-base font-bold">Đang tải…</p>
            ) : record ? (
              <p className="flex flex-wrap items-center gap-x-3 text-lg font-black text-garden-ink">
                <span>{record.score} điểm</span>
                <span className="text-base font-bold text-garden-soil">{record.correct} câu đúng</span>
                <Stars count={record.stars} />
                <span className="sr-only">{record.stars} trên 3 sao</span>
              </p>
            ) : (
              <p className="text-base font-bold text-garden-ink">Chưa có kỷ lục. Chơi thử nhé!</p>
            )}
          </div>
        </div>

        {/* div role="radiogroup" thay fieldset: fieldset làm flex item không nhận giới hạn
            min-height trong Chromium nên danh sách tràn khỏi sheet (DA-01). */}
        <div role="radiogroup" aria-labelledby={groupLabelId} className="mt-4 flex min-h-0 flex-1 flex-col">
          <p id={groupLabelId} className="shrink-0 text-base font-black text-garden-ink">
            Chọn bài
          </p>
          {/* p-1.5 (6px) = outline 4px + offset 2px: hộp cuộn không cắt viền focus (DA-06). */}
          <div className="mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
            <label className={optionClass(selection === "mix")}>
              <input
                type="radio"
                name={groupName}
                value="mix"
                checked={selection === "mix"}
                onChange={() => setSelection("mix")}
                onFocus={revealOption}
                className="sr-only"
              />
              <span aria-hidden>✨</span>
              {GAME_CONTROLS_VI.mixLessons}
            </label>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {lessons.map((l) => (
                <li key={l.id}>
                  <label className={optionClass(selection === l.id)}>
                    <input
                      type="radio"
                      name={groupName}
                      value={l.id}
                      checked={selection === l.id}
                      onChange={() => setSelection(l.id)}
                      onFocus={revealOption}
                      className="sr-only"
                    />
                    <span lang="en">{lessonLabel(l)}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <Link href={gamePlayHref(game, selection)} className={buttonClass("primary", "lg", "mt-4 w-full shrink-0")}>
          <span aria-hidden>🚀</span> {GAME_CONTROLS_VI.start}
        </Link>
      </div>
    </div>
  );
}
