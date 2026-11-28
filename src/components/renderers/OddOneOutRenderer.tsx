"use client";
import { useMemo, useRef } from "react";
import type { KeyboardEvent } from "react";
import type { OddOneOutQuestion } from "@/types";
import { stableShuffle } from "@/lib/shuffle";
import type { RendererProps } from "./types";
import { optionTone } from "./optionStyles";

const ROW_TONE: Record<string, string> = {
  idle: "border-garden-line bg-white hover:border-garden-grass hover:bg-garden-mint",
  selected: "border-garden-grass bg-garden-mint ring-4 ring-garden-grass/25",
  correct: "border-garden-grass bg-garden-mint ring-4 ring-garden-grass/25",
  wrong: "border-garden-sun bg-garden-cream ring-4 ring-garden-sun/30",
  faded: "border-garden-line bg-white opacity-60",
};

export function OddOneOutRenderer({
  question,
  draft,
  onDraftChange,
  locked,
}: RendererProps<OddOneOutQuestion>) {
  const options = useMemo(
    () => stableShuffle(question.options, question.id),
    [question.options, question.id]
  );
  const refs = useRef<Array<HTMLDivElement | null>>([]);
  const selected = draft?.kind === "odd-one-out" ? draft.optionId : undefined;
  const selectedIndex = options.findIndex((o) => o.id === selected);
  const tabIndexRow = selectedIndex >= 0 ? selectedIndex : 0;
  const picked = options.find((o) => o.id === selected);
  const basket = locked ? options.find((o) => o.id === question.correctOptionId) : picked;

  function choose(i: number) {
    if (locked) return;
    onDraftChange({ kind: "odd-one-out", optionId: options[i].id });
  }

  function onKeyDown(e: KeyboardEvent, i: number) {
    if (locked) return;
    const n = options.length;
    let next: number | null = null;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") next = (i + 1) % n;
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = (i - 1 + n) % n;
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(i);
      return;
    }
    if (next !== null) {
      e.preventDefault();
      refs.current[next]?.focus();
      choose(next);
    }
  }

  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label={question.questionEn} className="eg-options grid gap-3">
        {options.map((o, i) => {
          const isSel = selected === o.id;
          const tone = optionTone(locked, isSel, o.id === question.correctOptionId);
          return (
            <div
              key={o.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              role="radio"
              lang="en"
              aria-label={o.textEn}
              aria-checked={isSel}
              aria-disabled={locked}
              tabIndex={i === tabIndexRow ? 0 : -1}
              onClick={() => choose(i)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`flex min-h-[72px] w-full cursor-pointer items-center justify-between gap-3 rounded-3xl border-[3px] px-4 py-2 text-2xl font-extrabold text-garden-ink transition-colors focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-garden-deep ${ROW_TONE[tone]} ${locked ? "cursor-default" : ""}`}
            >
              <span className="flex min-w-0 items-center gap-3">
                {o.asset && (
                  <>
                    {/* SVG tĩnh trong /public; dùng img để tránh tối ưu hóa SVG. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={o.asset}
                      alt=""
                      aria-hidden="true"
                      width={56}
                      height={56}
                      className="h-14 w-14 shrink-0 rounded-2xl bg-garden-cream object-contain p-1"
                    />
                  </>
                )}
                <span>{o.textEn}</span>
              </span>
              <span
                aria-hidden
                className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-lg font-black ${
                  tone === "correct" || tone === "selected"
                    ? "border-garden-deep bg-garden-deep text-white"
                    : tone === "wrong"
                    ? "border-garden-sun bg-garden-sun text-garden-ink"
                    : "border-garden-line bg-white"
                }`}
              >
                {tone === "correct" || tone === "selected" ? "✓" : tone === "wrong" ? "🌱" : ""}
              </span>
            </div>
          );
        })}
      </div>

      <section
        aria-label="Odd one out"
        className="rounded-3xl border-2 border-garden-line bg-white p-4"
      >
        <h3 className="text-sm font-black uppercase tracking-wide text-garden-ink" lang="en">
          Odd one out
        </h3>
        <p className="mt-2 min-h-[44px] text-xl font-extrabold text-garden-ink" lang="en" aria-live="polite">
          {basket ? basket.textEn : "Pick the word that is different."}
        </p>
        {locked && question.explanationEn && (
          <p className="mt-2 rounded-2xl bg-garden-mint p-3 text-base font-bold text-garden-ink" lang="en">
            {question.explanationEn}
          </p>
        )}
      </section>
    </div>
  );
}
