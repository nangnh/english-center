"use client";
import { useMemo } from "react";
import type { SpellFillQuestion } from "@/types";
import { maskedWord } from "@/lib/letters";
import type { RendererProps } from "./types";

export function SpellFillRenderer({
  question,
  draft,
  onDraftChange,
  locked,
  correct,
}: RendererProps<SpellFillQuestion>) {
  const cells = useMemo(
    () => maskedWord(question.answerEn, question.blankIndexes),
    [question.answerEn, question.blankIndexes]
  );
  const letters = draft?.kind === "spell-fill" ? draft.letters : {};

  function setLetter(idx: number, value: string) {
    if (locked) return;
    const ch = value.slice(-1); // chỉ giữ ký tự cuối
    const next: Record<number, string> = { ...letters, [idx]: ch };
    onDraftChange({ kind: "spell-fill", letters: next });
  }

  const inputTone = !locked
    ? "border-garden-grass bg-white focus:ring-4 focus:ring-garden-grass/25"
    : correct
    ? "border-garden-grass bg-garden-mint"
    : "border-garden-sun bg-garden-cream";

  const hint = Boolean(question.hintAsset);
  // Có tranh gợi ý: thu nhỏ khoảng cách/ô chữ ở màn hẹp để không cuộn thêm.
  const cellSize = hint
    ? "h-12 w-11 text-2xl sm:h-16 sm:w-14 sm:text-3xl"
    : "h-16 w-14 text-3xl";

  return (
    <div>
      <div className={hint ? "mb-2 flex items-center gap-3 sm:mb-4" : ""}>
        {question.hintAsset && (
          <div className="eg-q-img flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-2xl border-2 border-garden-line bg-garden-mint/60 p-1.5 max-sm:h-14 max-sm:w-14">
            {/* SVG tĩnh trong /public; dùng img để tránh tối ưu hóa SVG. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={question.hintAsset}
              alt={question.hintAlt ?? ""}
              width={72}
              height={72}
              className="h-full w-full object-contain"
            />
          </div>
        )}
        <p className={question.hintAsset ? "text-base font-bold leading-snug text-garden-soil sm:text-lg" : "mb-4 text-lg font-bold text-garden-soil"}>
          Gõ chữ cái còn thiếu vào các ô trống.
        </p>
      </div>
      <div
        className="flex flex-wrap items-center gap-2 sm:gap-3"
        role="group"
        aria-label="Các chữ cái của từ"
      >
        {cells.map((ch, idx) =>
          ch === null ? (
            <input
              key={idx}
              type="text"
              inputMode="text"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              disabled={locked}
              maxLength={1}
              value={letters[idx] ?? ""}
              onChange={(e) => setLetter(idx, e.target.value)}
              aria-label={`Chữ cái vị trí ${idx + 1}`}
              className={`${cellSize} rounded-2xl border-[3px] text-center font-black uppercase text-garden-ink outline-none ${inputTone}`}
            />
          ) : (
            <span
              key={idx}
              aria-hidden
              className={`flex ${cellSize} items-center justify-center rounded-2xl bg-garden-mint font-black uppercase text-garden-deep`}
            >
              {ch}
            </span>
          )
        )}
      </div>
      <p className={`${hint ? "mt-2 sm:mt-3" : "mt-3"} text-sm font-semibold text-garden-soil`}>
        Không cần viết hoa.
      </p>
    </div>
  );
}
