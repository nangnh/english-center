"use client";
import { useMemo, useState } from "react";
import type { MatchingQuestion } from "@/types";
import { stableShuffle } from "@/lib/shuffle";
import type { RendererProps } from "./types";

export function MatchingRenderer({
  question,
  draft,
  onDraftChange,
  locked,
  correct,
}: RendererProps<MatchingQuestion>) {
  // Cột trái: từ tiếng Anh (giữ thứ tự gốc). Cột phải: nghĩa Việt (xáo trộn ổn định).
  const rights = useMemo(
    () => stableShuffle(question.pairs, question.id + ":right"),
    [question.pairs, question.id]
  );

  // links: leftPairId -> rightPairId (rightPairId chính là id cặp đúng)
  const links = draft?.kind === "matching" ? draft.links : {};
  const [activeLeft, setActiveLeft] = useState<string | null>(null);

  function setLink(leftId: string, rightId: string) {
    if (locked) return;
    const next: Record<string, string> = { ...links };
    // Bỏ liên kết cũ trỏ tới rightId (một nghĩa chỉ nối một từ).
    for (const k of Object.keys(next)) {
      if (next[k] === rightId) delete next[k];
    }
    next[leftId] = rightId;
    onDraftChange({ kind: "matching", links: next });
    setActiveLeft(null);
  }

  function rightLabelFor(leftId: string): string | null {
    const rid = links[leftId];
    if (!rid) return null;
    const pair = question.pairs.find((p) => p.id === rid);
    return pair ? (pair.rightVi ?? pair.rightAlt ?? null) : null;
  }

  const hasPictures = question.pairs.some((p) => p.rightAsset);

  return (
    <div>
      <p className="mb-4 text-lg font-bold text-garden-soil">
        {hasPictures
          ? "Bấm một từ, rồi bấm hình để nối. Dùng được cả bàn phím."
          : "Bấm một từ tiếng Anh, rồi bấm nghĩa tiếng Việt để nối. Dùng được cả bàn phím."}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <ul className="flex flex-col gap-3" role="list" aria-label="Từ tiếng Anh">
          {question.pairs.map((p) => {
            const linkedLabel = rightLabelFor(p.id);
            const isActive = activeLeft === p.id;
            const pairCorrect = locked && links[p.id] === p.id;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={locked}
                  aria-pressed={isActive}
                  onClick={() => setActiveLeft(isActive ? null : p.id)}
                  className={leftClass(isActive, locked, pairCorrect)}
                >
                  <span className="block text-xl font-black" lang="en">
                    {p.leftEn}
                  </span>
                  {linkedLabel && (
                    <span className="mt-1 block text-sm font-bold text-garden-soil">
                      → {linkedLabel}
                    </span>
                  )}
                  {locked && (
                    <span
                      aria-hidden
                      className={`absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-sm font-black shadow ${
                        pairCorrect ? "bg-garden-deep text-white" : "bg-garden-sun text-garden-ink"
                      }`}
                    >
                      {pairCorrect ? "✓" : "🌱"}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        <ul className="flex flex-col gap-3" role="list" aria-label={hasPictures ? "Pictures" : "Nghĩa tiếng Việt"}>
          {rights.map((p) => {
            const usedBy = Object.keys(links).find((k) => links[k] === p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={locked || activeLeft === null}
                  onClick={() => activeLeft && setLink(activeLeft, p.id)}
                  className={rightClass(Boolean(usedBy), activeLeft !== null && !locked)}
                >
                  {p.rightAsset ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.rightAsset}
                      alt={p.rightAlt ?? ""}
                      className="mx-auto h-16 w-16 object-contain"
                    />
                  ) : (
                    p.rightVi
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {locked && (
        <p className="mt-4 text-lg font-extrabold" aria-live="polite">
          {correct ? "Nối đúng cả 3 cặp! 🌟" : "Chưa đủ 3 cặp đúng."}
        </p>
      )}
    </div>
  );
}

const TILE =
  "relative w-full min-h-[64px] rounded-3xl border-[3px] px-4 py-3 text-left transition-colors disabled:cursor-default";

function leftClass(active: boolean, locked: boolean, pairCorrect: boolean): string {
  if (locked)
    return `${TILE} ${
      pairCorrect
        ? "border-garden-grass bg-garden-mint"
        : "border-garden-sun bg-garden-cream"
    }`;
  if (active) return `${TILE} border-garden-grass bg-garden-mint ring-4 ring-garden-grass/25`;
  return `${TILE} border-garden-line bg-white hover:border-garden-grass hover:bg-garden-mint`;
}

function rightClass(used: boolean, selectable: boolean): string {
  const base = `${TILE} text-lg font-bold`;
  if (used) return `${base} border-garden-grass bg-garden-mint/70`;
  if (selectable) return `${base} border-garden-grass bg-white hover:bg-garden-mint`;
  return `${base} border-garden-line bg-white`;
}
