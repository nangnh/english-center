"use client";
import { useMemo } from "react";
import type { UnscrambleQuestion } from "@/types";
import { buildScrambledTiles } from "@/lib/letters";
import type { RendererProps } from "./types";

export function UnscrambleRenderer({
  question,
  draft,
  onDraftChange,
  locked,
  correct,
}: RendererProps<UnscrambleQuestion>) {
  const tiles = useMemo(
    () => buildScrambledTiles(question.answerEn, question.id),
    [question.answerEn, question.id]
  );
  const order = draft?.kind === "unscramble" ? draft.order : [];
  const used = new Set(order);
  const byId = new Map(tiles.map((t) => [t.id, t.letter]));

  function addTile(id: string) {
    if (locked || used.has(id)) return;
    onDraftChange({ kind: "unscramble", order: [...order, id] });
  }

  function removeAt(pos: number) {
    if (locked) return;
    const next = order.slice(0, pos).concat(order.slice(pos + 1));
    onDraftChange({ kind: "unscramble", order: next });
  }

  const slotTone = !locked
    ? "border-garden-grass bg-white"
    : correct
    ? "border-garden-grass bg-garden-mint"
    : "border-garden-sun bg-garden-cream";

  return (
    <div>
      <div className={question.hintAsset ? "mb-3 flex items-center gap-3" : ""}>
        {question.hintAsset && (
          <div className="eg-q-img flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-2xl border-2 border-garden-line bg-garden-mint/60 p-1.5">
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
        <p className={question.hintAsset ? "text-lg font-bold text-garden-soil" : "mb-3 text-lg font-bold text-garden-soil"}>
          Bấm các chữ cái theo thứ tự để ghép thành từ. Bấm vào ô đã ghép để bỏ ra.
        </p>
      </div>

      {/* Khu vực từ đang ghép */}
      <div
        className={`mb-5 flex min-h-[80px] flex-wrap items-center gap-2 rounded-3xl border-[3px] border-dashed p-3 ${slotTone}`}
        role="list"
        aria-label="Từ đang ghép"
      >
        {order.length === 0 && (
          <span className="px-2 text-base font-semibold text-garden-soil">
            Chưa có chữ nào.
          </span>
        )}
        {order.map((id, pos) => (
          <button
            key={`${id}-${pos}`}
            type="button"
            disabled={locked}
            onClick={() => removeAt(pos)}
            aria-label={`Bỏ chữ ${byId.get(id)} khỏi từ`}
            className="flex h-14 w-12 items-center justify-center rounded-2xl bg-garden-deep text-3xl font-black uppercase text-white shadow-press disabled:cursor-default"
          >
            {byId.get(id)}
          </button>
        ))}
      </div>

      {/* Các ô chữ cái xáo trộn */}
      <div className="flex flex-wrap gap-3" role="list" aria-label="Chữ cái để chọn">
        {tiles.map((t) => (
          <button
            key={t.id}
            type="button"
            disabled={locked || used.has(t.id)}
            onClick={() => addTile(t.id)}
            aria-label={`Thêm chữ ${t.letter}`}
            className={`eg-press flex h-16 w-14 items-center justify-center rounded-2xl border-[3px] text-3xl font-black uppercase transition-colors ${
              used.has(t.id)
                ? "border-garden-line bg-[#eef2f0] text-[#b8c4bd] shadow-none"
                : "border-garden-grass bg-white text-garden-ink shadow-press-soft hover:bg-garden-mint"
            }`}
          >
            {t.letter}
          </button>
        ))}
      </div>
    </div>
  );
}
