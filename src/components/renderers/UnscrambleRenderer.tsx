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

  const hint = Boolean(question.hintAsset);
  // Có tranh gợi ý: ô chữ gọn hơn ở màn hẹp. Chiều rộng ô co theo số chữ (khe 3px)
  // nhưng KHÔNG nhỏ hơn 44px (vùng chạm tối thiểu cho trẻ, DA-01): từ dài thì xuống
  // thêm hàng (flex-wrap) thay vì co ô. Từ ngắn giữ cỡ cũ; ≥sm giữ cỡ cũ.
  const n = Math.max(tiles.length, 1);
  const fit = `calc((100% - ${(n - 1) * 3 + 2}px) / ${n})`;
  const MIN_TAP = "44px";
  const poolW = { "--tw": `max(${MIN_TAP}, min(2.75rem, ${fit}))` } as React.CSSProperties;
  const slotW = { "--tw": `max(${MIN_TAP}, min(3rem, ${fit}))` } as React.CSSProperties;
  // DA-06: ở màn hẹp (<640px) hàng từ đang ghép dùng viền 2px, không đệm, để vừa ít nhất
  // 6 ô 44px mỗi hàng như hàng chữ cái (6 x 44 + 5 x 3 = 279px ≤ 284 - 4px ở màn 360px).
  // Giữ sẵn chiều cao cuối cùng (số hàng = ceil(n / 6), ô cao 3rem, khe 3px, viền 2 x 2px)
  // để hàng chữ cái bên dưới không bị đẩy xuống khi trẻ đang bấm.
  const MOBILE_PER_ROW = 6;
  const slotRows = Math.ceil(n / MOBILE_PER_ROW);
  const slotBox = {
    "--sh": `max(64px, calc(${slotRows} * 3rem + ${(slotRows - 1) * 3}px + 4px))`,
  } as React.CSSProperties;
  const tileSize = hint
    ? "h-12 max-sm:w-[var(--tw)] text-2xl sm:h-16 sm:w-14 sm:text-3xl"
    : "h-16 w-14 text-3xl";

  return (
    <div>
      <div className={hint ? "mb-2 flex items-center gap-3 sm:mb-3" : ""}>
        {/* TD-23: tranh gợi ý ≥64px trên điện thoại (khung 80px, đệm 4px; trước khung 56px, hình
            chỉ ~40px). Desktop giữ khung 72px để màn 1440x760 không cuộn. */}
        {question.hintAsset && (
          <div className="eg-q-img flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-garden-line bg-garden-mint/60 p-1 sm:h-[72px] sm:w-[72px] sm:p-1.5">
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
        <p className={question.hintAsset ? "text-base font-bold leading-snug text-garden-soil sm:text-lg" : "mb-3 text-lg font-bold text-garden-soil"}>
          Bấm các chữ cái theo thứ tự để ghép thành từ. Bấm vào ô đã ghép để bỏ ra.
        </p>
      </div>

      {/* Khu vực từ đang ghép */}
      <div
        style={hint ? slotBox : undefined}
        className={`${hint ? "mb-3 gap-[3px] max-sm:min-h-[var(--sh)] max-sm:border-2 max-sm:p-0 sm:mb-5 sm:min-h-[80px] sm:gap-2 sm:border-[3px] sm:p-3" : "mb-5 min-h-[80px] gap-2 border-[3px] p-3"} flex flex-wrap items-center rounded-3xl border-dashed ${slotTone}`}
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
            style={hint ? slotW : undefined}
            className={`flex items-center justify-center rounded-2xl bg-garden-deep font-black uppercase text-white shadow-press disabled:cursor-default ${hint ? "h-12 text-2xl max-sm:w-[var(--tw)] sm:h-14 sm:w-12 sm:text-3xl" : "h-14 w-12 text-3xl"}`}
          >
            {byId.get(id)}
          </button>
        ))}
      </div>

      {/* Các ô chữ cái xáo trộn. TD-13: đã nộp và mọi chữ đã dùng thì hàng chữ chỉ còn
          ô xám bị khóa, ẩn đi để khung giải thích không làm màn 1440x760 phải cuộn. */}
      {/* TD-22: từ ≥10 chữ dùng khe 8px ở ≥sm để nằm một hàng (11 x 56 + 10 x 8 = 696px). */}
      {!(locked && used.size === tiles.length) && (
        <div className={`flex flex-wrap ${hint ? `gap-[3px] ${n >= 10 ? "sm:gap-2" : "sm:gap-3"}` : n >= 10 ? "gap-2" : "gap-3"}`} role="list" aria-label="Chữ cái để chọn">
          {tiles.map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={locked || used.has(t.id)}
              onClick={() => addTile(t.id)}
              aria-label={`Thêm chữ ${t.letter}`}
              style={hint ? poolW : undefined}
              className={`eg-press flex ${tileSize} items-center justify-center rounded-2xl border-[3px] font-black uppercase transition-colors ${
                used.has(t.id)
                  ? "border-garden-line bg-[#eef2f0] text-[#b8c4bd] shadow-none"
                  : "border-garden-grass bg-white text-garden-ink shadow-press-soft hover:bg-garden-mint"
              }`}
            >
              {t.letter}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
