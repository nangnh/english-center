"use client";
import type { FillQuestion } from "@/types";
import type { RendererProps } from "./types";
import { enLang } from "@/lib/keyword";

export function FillRenderer({
  question,
  draft,
  onDraftChange,
  locked,
  correct,
}: RendererProps<FillQuestion>) {
  const value = draft?.kind === "fill" ? draft.text : "";
  const border = !locked
    ? "border-garden-grass focus:ring-4 focus:ring-garden-grass/25"
    : correct
    ? "border-garden-grass bg-garden-mint"
    : "border-garden-sun bg-garden-cream";
  return (
    <div>
      {/* Câu có tranh: tranh + "What is this?" nằm trên thẻ đề bài (PlayClient). */}
      {!question.promptImage && (
        <p className="mb-4 text-2xl font-black text-garden-ink" lang={enLang(question.questionEn)}>
          {question.questionEn}
        </p>
      )}
      <label className="block">
        <span className="eg-fill-label mb-2 block text-lg font-bold text-garden-soil">
          Gõ từ tiếng Anh:
        </span>
        <input
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          disabled={locked}
          value={value}
          onChange={(e) => onDraftChange({ kind: "fill", text: e.target.value })}
          className={`eg-fill-input w-full min-h-[64px] rounded-3xl border-[3px] bg-white px-5 py-3 text-2xl font-extrabold text-garden-ink outline-none ${border}`}
          placeholder="Gõ ở đây…"
          aria-label="Ô nhập từ tiếng Anh"
          lang="en"
        />
      </label>
      <p className="mt-2 text-sm font-semibold text-garden-soil">
        Không cần viết hoa. Khoảng trắng thừa sẽ được bỏ qua.
      </p>
    </div>
  );
}
