"use client";
import { useEffect, useId, useMemo, useRef } from "react";
import type { SentenceBuilderQuestion } from "@/types";
import { buildWordCards } from "@/lib/sentence";
import type { RendererProps } from "./types";

// Tên dấu câu cuối cho trình đọc màn hình (dấu câu hiển thị là aria-hidden).
const END_PUNCTUATION_NAME: Record<SentenceBuilderQuestion["endPunctuation"], string> = {
  ".": "Ends with a period.",
  "?": "Ends with a question mark.",
  "!": "Ends with an exclamation point.",
};

// Ý định đưa focus sau khi thêm/bớt thẻ (áp dụng sau khi render lại).
type FocusIntent =
  | { type: "after-add"; bankIndex: number }
  | { type: "after-remove"; pos: number };

export interface SentenceBuilderRendererProps
  extends RendererProps<SentenceBuilderQuestion> {
  /** Gọi khi đã thêm thẻ cuối: màn chơi đưa focus tới nút "Kiểm tra" của nó và
   *  trả true nếu focus được; không có/không được thì focus thẻ cuối trong khay. */
  onComplete?: () => boolean;
}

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
  onComplete,
}: SentenceBuilderRendererProps) {
  const cards = useMemo(() => buildWordCards(question), [question]);
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c.text])), [cards]);
  const order = (draft?.kind === "sentence-builder" ? draft.order : []).filter((id) =>
    byId.has(id)
  );
  const used = new Set(order);
  const remaining = Math.max(cards.length - order.length, 0);
  const endId = useId();

  const bankRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const trayRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const focusIntent = useRef<FocusIntent | null>(null);
  const orderKey = order.join("|");

  // Thẻ vừa bấm bị khóa (kho) hoặc biến mất (khay): chuyển focus tới chỗ hợp lý
  // để người dùng bàn phím/công tắc không mất vị trí.
  useEffect(() => {
    const intent = focusIntent.current;
    focusIntent.current = null;
    if (!intent) return;
    const bank = bankRefs.current;
    const trayBtns = trayRefs.current.slice(0, order.length);
    const firstEnabledBank = () => bank.find((b) => b && !b.disabled) ?? null;
    let target: HTMLButtonElement | null = null;
    if (intent.type === "after-add") {
      // Thẻ chưa dùng kế tiếp trong kho (vòng lại từ đầu); hết thẻ -> onComplete
      // (màn chơi focus nút "Kiểm tra"), không có thì thẻ cuối trong khay.
      for (let k = 1; k <= bank.length && !target; k += 1) {
        const b = bank[(intent.bankIndex + k) % bank.length];
        if (b && !b.disabled) target = b;
      }
      if (!target && onComplete?.()) return;
      if (!target) target = trayBtns[trayBtns.length - 1] ?? null;
    } else {
      // Thẻ kế trong khay, không có thì thẻ trước, không có nữa thì thẻ đầu còn dùng được ở kho.
      target =
        trayBtns[intent.pos] ?? (intent.pos > 0 ? trayBtns[intent.pos - 1] : null) ?? null;
      if (!target) target = firstEnabledBank();
    }
    target?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderKey]);

  function addCard(id: string, bankIndex: number) {
    if (locked || used.has(id)) return;
    focusIntent.current = { type: "after-add", bankIndex };
    onDraftChange({ kind: "sentence-builder", order: [...order, id] });
  }

  function removeAt(pos: number) {
    if (locked) return;
    const next = order.slice(0, pos).concat(order.slice(pos + 1));
    focusIntent.current = { type: "after-remove", pos };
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
        aria-describedby={endId}
      >
        {order.map((id, pos) => {
          const text = byId.get(id) ?? "";
          return (
            <span role="listitem" key={`${id}-${pos}`} className="max-w-full">
              <button
                ref={(el) => {
                  trayRefs.current[pos] = el;
                }}
                type="button"
                disabled={locked}
                onClick={() => removeAt(pos)}
                aria-label={locked ? text : `Remove word ${text}`}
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
      {/* Mô tả dấu câu cuối cho trình đọc màn hình (khay tham chiếu qua aria-describedby). */}
      <span id={endId} className="sr-only" lang="en">
        {END_PUNCTUATION_NAME[question.endPunctuation]}
      </span>

      {/* Kho từ */}
      <div className="flex flex-wrap gap-3" role="list" aria-label="Word bank" data-sb-bank="">
        {cards.map((c, i) => {
          const isUsed = used.has(c.id);
          return (
            <span role="listitem" key={c.id} className="max-w-full">
              <button
                ref={(el) => {
                  bankRefs.current[i] = el;
                }}
                type="button"
                disabled={locked || isUsed}
                onClick={() => addCard(c.id, i)}
                aria-label={
                  isUsed ? `${c.text}, used` : locked ? c.text : `Add word ${c.text}`
                }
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
