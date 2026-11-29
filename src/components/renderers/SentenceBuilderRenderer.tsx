"use client";
import { useMemo } from "react";
import type { SentenceBuilderQuestion } from "@/types";
import { buildWordCards } from "@/lib/sentence";
import type { RendererProps } from "./types";

// Sắp xếp thẻ từ thành câu (phương án thiết kế A).
// Khay câu: thẻ đã chọn theo thứ tự trái → phải, ô trống nét đứt cho phần còn lại,
// dấu câu cuối cố định ở cuối khay. Kho từ: thẻ đã dùng giữ chỗ, mờ và bị khóa.
// Đề bài (promptEn) do PlayClient hiển thị; ở đây không thêm dòng tiếng Việt.
export function SentenceBuilderRenderer({
  question,
  draft,
  onDraftChange,
  locked,
  correct,
}: RendererProps<SentenceBuilderQuestion>) {
  const cards = useMemo(() => buildWordCards(question), [question]);
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c.text])), [cards]);
  const order = (draft?.kind === "sentence-builder" ? draft.order : []).filter((id) =>
    byId.has(id)
  );
  const used = new Set(order);
  const remaining = Math.max(cards.length - order.length, 0);

  function addCard(id: string) {
    if (locked || used.has(id)) return;
    onDraftChange({ kind: "sentence-builder", order: [...order, id] });
  }

  function removeAt(pos: number) {
    if (locked) return;
    const next = order.slice(0, pos).concat(order.slice(pos + 1));
    onDraftChange({ kind: "sentence-builder", order: next });
  }

  const trayTone = !locked
    ? "border-garden-grass bg-white"
    : correct
    ? "border-garden-grass bg-garden-mint"
    : "border-garden-sun bg-garden-cream";

  return (
    <div className="min-w-0">
      {/* Khay câu đang ghép */}
      <div
        className={`mb-5 flex min-h-[80px] flex-wrap items-center gap-2 rounded-3xl border-[3px] border-dashed p-3 ${trayTone}`}
        role="list"
        aria-label="Your sentence"
      >
        {order.map((id, pos) => {
          const text = byId.get(id) ?? "";
          return (
            <span role="listitem" key={`${id}-${pos}`} className="max-w-full">
              <button
                type="button"
                disabled={locked}
                onClick={() => removeAt(pos)}
                aria-label={`Remove word ${text}`}
                className="eg-press flex min-h-[48px] min-w-[44px] max-w-full items-center gap-1.5 break-words rounded-2xl bg-garden-deep px-3 py-1 text-xl font-extrabold text-white shadow-press disabled:cursor-default"
              >
                <span className="min-w-0 break-words">{text}</span>
                {!locked && (
                  <span aria-hidden="true" className="text-base font-bold opacity-80">
                    ×
                  </span>
                )}
              </button>
            </span>
          );
        })}
        {Array.from({ length: remaining }, (_, i) => (
          <span
            key={`empty-${i}`}
            role="listitem"
            aria-label="Empty slot"
            className="h-12 w-14 rounded-2xl border-2 border-dashed border-garden-line bg-garden-mint/40"
          />
        ))}
        <span
          aria-hidden="true"
          className="px-1 text-3xl font-black leading-none text-garden-ink"
        >
          {question.endPunctuation}
        </span>
      </div>

      {/* Kho từ */}
      <div className="flex flex-wrap gap-3" role="list" aria-label="Word bank">
        {cards.map((c) => {
          const isUsed = used.has(c.id);
          return (
            <span role="listitem" key={c.id} className="max-w-full">
              <button
                type="button"
                disabled={locked || isUsed}
                onClick={() => addCard(c.id)}
                aria-label={`Add word ${c.text}`}
                className={`eg-press flex min-h-[56px] min-w-[56px] max-w-full items-center justify-center break-words rounded-2xl border-[3px] px-4 py-2 text-2xl font-extrabold transition-colors disabled:cursor-default ${
                  isUsed
                    ? "border-garden-line bg-[#eef2f0] text-[#b8c4bd] shadow-none"
                    : "border-garden-grass bg-white text-garden-ink shadow-press-soft hover:bg-garden-mint"
                }`}
              >
                <span className="min-w-0 break-words">{c.text}</span>
              </button>
            </span>
          );
        })}
      </div>
    </div>
  );
}
