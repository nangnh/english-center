"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ListenSpellQuestion } from "@/types";
import { AudioButton } from "@/components/AudioButton";
import { buildListenSpellTiles, findTargetIndex, splitSentence } from "@/lib/listenSpell";
import type { RendererProps } from "./types";

export interface ListenSpellRendererProps extends RendererProps<ListenSpellQuestion> {
  onUseFallback: () => void;
}

// Từ từ 7 chữ trở lên: trên màn hẹp (<640px) viên từ đích chiếm trọn một dòng, ô chữ
// xuống dòng trong viên (DA-05: màn rộng giữ viên gọn).
const LONG_WORD = 7;

// DA-04: số hạt tối đa vừa một hàng kho chữ (hạt 52px; 360px: ~328px khả dụng, gap 8px;
// ≥640px: max-w-md 448px, gap 12px). Khi phải xuống dòng, chia đều số hạt mỗi hàng để
// không còn một chữ đứng lẻ ở hàng cuối.
const POOL_COLS_NARROW = 5;
const POOL_COLS_WIDE = 7;
function balancedCols(n: number, cap: number): number {
  if (n <= cap) return Math.max(n, 1);
  return Math.ceil(n / Math.ceil(n / cap));
}

// Nghe rồi ghép chữ (phương án thiết kế B, "dòng câu bí mật").
// Trước khi nộp KHÔNG render answerEn, speechTextEn, hintAsset, hintAlt (kể cả trong
// alt/aria-label/title): viên che từ không có chữ và cùng độ rộng; âm thanh chỉ qua
// AudioButton (playText, MG-01). Đề bài promptEn do PlayClient hiển thị.
// Thao tác (P-3): ô đang chọn mặc định là ô trống đầu tiên; bấm hạt chữ đặt vào ô đang
// chọn rồi chuyển sang ô trống kế tiếp; bấm ô trống để chọn; bấm ô có chữ để trả chữ.
export function ListenSpellRenderer({
  question,
  draft,
  onDraftChange,
  locked,
  audioFallback,
  onUseFallback,
}: ListenSpellRendererProps) {
  const tiles = useMemo(
    () => buildListenSpellTiles({ answerEn: question.answerEn, id: question.id }),
    [question.answerEn, question.id]
  );
  const n = tiles.length;
  const byId = useMemo(() => new Map(tiles.map((t) => [t.id, t.letter])), [tiles]);

  // Chỉ lấy số viên và vị trí từ đích từ câu; chữ của câu không được render.
  const track = useMemo(() => {
    if (question.variant !== "sentence") return { before: 0, after: 0, end: "" };
    const { words, endPunctuation } = splitSentence(question.speechTextEn);
    const idx = findTargetIndex(words, question.answerEn);
    if (idx < 0) return { before: 0, after: 0, end: "" };
    return { before: idx, after: words.length - idx - 1, end: endPunctuation };
  }, [question.variant, question.speechTextEn, question.answerEn]);

  // Ô trả lời: độ dài = n; id lạ hoặc id trùng coi như trống.
  const slots: Array<string | null> = useMemo(() => {
    const raw = draft?.kind === "listen-spell" ? draft.slots : [];
    const seen = new Set<string>();
    return Array.from({ length: n }, (_, i) => {
      const id = raw[i] ?? null;
      if (id === null || !byId.has(id) || seen.has(id)) return null;
      seen.add(id);
      return id;
    });
  }, [draft, n, byId]);
  const used = new Set(slots.filter((s): s is string => s !== null));
  const firstEmpty = slots.indexOf(null);

  // Ô đang chọn, gắn với id câu để tự đặt lại khi sang câu mới.
  const [selState, setSelState] = useState<{ qid: string; sel: number | null; last: number | null }>(
    { qid: question.id, sel: null, last: null }
  );
  const own = selState.qid === question.id ? selState : { qid: question.id, sel: null, last: null };
  const selected =
    own.sel !== null && own.sel >= 0 && own.sel < n ? own.sel : firstEmpty;
  function setSel(sel: number | null, last: number | null = own.last) {
    setSelState({ qid: question.id, sel, last });
  }

  // Focus sau khi đặt chữ: hạt vừa bấm bị khóa nên chuyển tới hạt còn lại kế tiếp.
  const seedRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const slotRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const focusAfterSeed = useRef<number | null>(null);
  const slotsKey = slots.join("|");
  // CR-02: vừa chuyển sang đề thay thế (nút đang có focus bị gỡ khỏi DOM): đưa focus vào
  // ô đang chọn, không có thì hạt đầu tiên còn bấm được.
  const prevFallback = useRef(audioFallback);
  useEffect(() => {
    const was = prevFallback.current;
    prevFallback.current = audioFallback;
    if (!audioFallback || was || locked) return;
    const slot = selected >= 0 ? slotRefs.current[selected] : null;
    const seed = seedRefs.current.find((b) => b && !b.disabled);
    (slot ?? seed ?? slotRefs.current[n - 1])?.focus();
    // Chỉ chạy khi audioFallback đổi; selected/locked/n đọc giá trị lúc đó.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioFallback]);

  useEffect(() => {
    const from = focusAfterSeed.current;
    focusAfterSeed.current = null;
    if (from === null) return;
    const seeds = seedRefs.current;
    const order = [...seeds.slice(from + 1), ...seeds.slice(0, from + 1)];
    const next = order.find((b) => b && !b.disabled);
    if (next) next.focus();
    // Đã điền đủ ô: PlayClient đưa focus sang "Kiểm tra" (CR-01, effect của cha chạy sau);
    // ô cuối chỉ là chỗ đỡ focus khi renderer dùng riêng.
    else slotRefs.current[n - 1]?.focus();
  }, [slotsKey, n]);

  function commit(next: Array<string | null>) {
    onDraftChange({ kind: "listen-spell", slots: next });
  }

  function placeSeed(tileIndex: number) {
    const id = tiles[tileIndex]?.id;
    if (locked || !id || used.has(id) || selected < 0) return;
    const target = slots[selected] === null ? selected : firstEmpty;
    if (target < 0) return;
    const next = slots.slice();
    next[target] = id;
    // Ô trống kế tiếp sau ô vừa đặt (vòng lại từ đầu), không còn thì không chọn ô nào.
    let nextSel = -1;
    for (let k = 1; k <= n; k += 1) {
      const j = (target + k) % n;
      if (next[j] === null) {
        nextSel = j;
        break;
      }
    }
    focusAfterSeed.current = tileIndex;
    setSel(nextSel < 0 ? null : nextSel, target);
    commit(next);
  }

  function pressSlot(i: number) {
    if (locked) return;
    if (slots[i] !== null) {
      const next = slots.slice();
      next[i] = null;
      setSel(i, null);
      commit(next);
    } else {
      setSel(i);
    }
  }

  // "Xóa chữ": trả chữ ở ô đang chọn; ô đang chọn trống thì trả chữ vừa đặt
  // (hoặc chữ cuối cùng đã đặt).
  function clearLetter() {
    if (locked || used.size === 0) return;
    let i = selected >= 0 && slots[selected] !== null ? selected : -1;
    if (i < 0 && own.last !== null && slots[own.last] !== null) i = own.last;
    if (i < 0) {
      for (let k = n - 1; k >= 0; k -= 1) {
        if (slots[k] !== null) {
          i = k;
          break;
        }
      }
    }
    if (i < 0) return;
    const next = slots.slice();
    next[i] = null;
    setSel(i, null);
    commit(next);
  }

  const long = n >= LONG_WORD;
  const answer = question.answerEn;

  function slotClass(i: number): string {
    const base =
      "eg-press flex h-[48px] min-h-[44px] w-[44px] min-w-[44px] items-center justify-center rounded-xl border-[3px] text-2xl font-black lowercase disabled:cursor-default";
    const id = slots[i];
    if (locked) {
      const ok = id !== null && byId.get(id) === answer[i];
      return `${base} ${
        ok
          ? "border-garden-grass bg-garden-mint text-garden-deep"
          : "border-garden-amber bg-garden-cream text-garden-ink"
      }`;
    }
    if (i === selected) {
      return `${base} border-garden-deep bg-garden-sun text-garden-ink ring-2 ring-garden-deep ring-offset-1`;
    }
    return id !== null
      ? `${base} border-white bg-white text-garden-ink shadow-press-soft`
      : `${base} border-garden-amber/40 bg-garden-cream text-garden-ink`;
  }

  function slotLabel(i: number): string {
    const id = slots[i];
    const letter = id !== null ? byId.get(id) : undefined;
    const base = letter ? `Ô ${i + 1}, chữ ${letter}` : `Ô ${i + 1}, trống`;
    if (!locked) return base;
    const ok = letter !== undefined && letter === answer[i];
    return `${base}, ${ok ? "đúng" : "chưa đúng"}`;
  }

  const masks = (count: number, keyPrefix: string) =>
    Array.from({ length: count }, (_, k) => (
      <span
        key={`${keyPrefix}${k}`}
        aria-hidden="true"
        className="eg-ls-mask h-[44px] w-14 shrink-0 rounded-full border-b-4 border-[#b9c8e6] bg-[#dfe7fa]"
      />
    ));
  const wordCount = track.before + track.after + 1;
  const poolCols = balancedCols(n, POOL_COLS_NARROW);
  const poolColsSm = balancedCols(n, POOL_COLS_WIDE);

  // DA-03: sau khi nộp chỉ giữ hàng ô đã ghép (đúng/sai); câu mở nằm ở ListenSpellResult.
  const showSentence = !locked && question.variant === "sentence";
  const targetGroup = (
    <div
      role="group"
      aria-label={`Từ cần ghép, ${n} chữ`}
      className={`flex min-w-0 max-w-full flex-wrap items-center justify-center gap-[4px] rounded-[22px] border-b-4 border-garden-amber bg-[#fdf3c4] p-1 sm:p-1.5 ${
        long ? "max-sm:basis-full" : ""
      }`}
    >
      {slots.map((_, i) => (
        <button
          key={i}
          ref={(el) => {
            slotRefs.current[i] = el;
          }}
          type="button"
          disabled={locked}
          aria-pressed={!locked ? i === selected : undefined}
          aria-label={slotLabel(i)}
          onClick={() => pressSlot(i)}
          className={slotClass(i)}
        >
          {slots[i] !== null ? byId.get(slots[i] as string) : ""}
        </button>
      ))}
    </div>
  );
  const endMark = (
    <span aria-hidden="true" className="self-end text-3xl font-black leading-none text-garden-ink">
      {track.end}
    </span>
  );
  // DA-01: dấu câu cuối dính với viên cuối (một khối inline-flex) để không rơi xuống dòng riêng.
  let trackItems: React.ReactNode;
  if (!showSentence) {
    trackItems = targetGroup;
  } else if (!track.end) {
    trackItems = (
      <>
        {masks(track.before, "b")}
        {targetGroup}
        {masks(track.after, "a")}
      </>
    );
  } else if (track.after > 0) {
    trackItems = (
      <>
        {masks(track.before, "b")}
        {targetGroup}
        {masks(track.after - 1, "a")}
        <span className="inline-flex shrink-0 items-end gap-1">
          {masks(1, "z")}
          {endMark}
        </span>
      </>
    );
  } else {
    trackItems = (
      <>
        {masks(track.before, "b")}
        <span
          className={`inline-flex min-w-0 max-w-full items-end justify-center gap-1 ${
            long ? "max-sm:basis-full" : ""
          }`}
        >
          {targetGroup}
          {endMark}
        </span>
      </>
    );
  }

  return (
    <div className="eg-ls">
      {/* Thẻ nghe hoặc đề thay thế. Sau khi nộp, phần nghe lại/tranh do khung phản hồi hiển thị. */}
      {/* CR-02: vùng loa/đề thay thế là aria-live để trình đọc màn hình báo đã đổi đề. */}
      {!locked && (
        <div aria-live="polite">
        {audioFallback ? (
          <div className="eg-ls-audio mb-4 flex items-center gap-3 rounded-3xl border-2 border-garden-line bg-garden-mint p-3 sm:gap-4 sm:p-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-garden-line bg-white p-1">
              {/* SVG tĩnh trong /public; dùng img để tránh tối ưu hóa SVG. */}
              {/* Trước khi nộp: tranh trang trí, alt rỗng + aria-hidden vì hintAlt chứa từ
                  đích (CT-01). Kết quả sau khi nộp (ListenSpellResult) mới dùng hintAlt. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={question.hintAsset}
                alt=""
                aria-hidden="true"
                width={72}
                height={72}
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xl font-black text-garden-deep" lang="en">
                {question.readingFallback.promptEn}
              </p>
              <p className="mt-1 text-sm font-semibold text-garden-soil">
                (Đây là bài nhìn tranh thay thế, không phải bài nghe.)
              </p>
            </div>
          </div>
        ) : (
          <div className="eg-ls-audio mb-4 flex flex-col items-center gap-2 rounded-3xl bg-white p-4 shadow-soft">
            <div className="flex flex-wrap items-start justify-center gap-4">
              <AudioButton
                text={question.speechTextEn}
                onUnavailable={onUseFallback}
                variant="round"
              />
              <AudioButton
                text={question.speechTextEn}
                onUnavailable={onUseFallback}
                label="Nghe lại"
                variant="small"
              />
            </div>
            <button
              type="button"
              onClick={onUseFallback}
              className="min-h-[44px] text-base font-bold text-garden-deep underline underline-offset-4"
            >
              Không nghe được? Dùng tranh thay thế
            </button>
          </div>
        )}
        </div>
      )}

      {/* Dòng câu: viên che không có chữ, viên từ đích chứa các ô chữ. */}
      <section
        className="eg-ls-track mb-4 rounded-3xl border-2 border-garden-line bg-white p-3 sm:p-4"
        aria-label={
          showSentence ? `Dòng câu: ${wordCount} từ` : "Ô ghép chữ"
        }
      >
        <div className="flex flex-wrap items-center justify-center gap-2">
          {trackItems}
        </div>
        {!locked && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-[#b45309]" aria-live="polite">
              {selected >= 0 ? `Đang chọn ô số ${selected + 1}` : "Đã điền đủ các ô."}
            </p>
            <button
              type="button"
              onClick={clearLetter}
              disabled={used.size === 0}
              className="min-h-[44px] rounded-full px-3 text-base font-extrabold text-[#c53030] hover:bg-[#fff5f5] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span aria-hidden="true">⌫ </span>Xóa chữ
            </button>
          </div>
        )}
      </section>

      {/* Kho chữ hạt tròn. Hạt đã dùng giữ chỗ, mờ và bị khóa. */}
      {!locked && (
        <div
          className="eg-ls-pool mx-auto flex max-w-md flex-wrap justify-center gap-2 sm:gap-3"
          style={
            {
              "--ls-pool-cols": poolCols,
              "--ls-pool-cols-sm": poolColsSm,
            } as React.CSSProperties
          }
          role="list"
          aria-label="Chữ cái để chọn"
        >
          {tiles.map((t, k) => {
            const isUsed = used.has(t.id);
            return (
              <div role="listitem" key={t.id}>
                <button
                  ref={(el) => {
                    seedRefs.current[k] = el;
                  }}
                  type="button"
                  disabled={isUsed || selected < 0}
                  onClick={() => placeSeed(k)}
                  aria-label={`Chữ ${t.letter}`}
                  className={`eg-press flex h-[52px] w-[52px] items-center justify-center rounded-full border-b-4 text-2xl font-black lowercase transition-colors ${
                    isUsed
                      ? "border-garden-line bg-[#eef2f0] text-[#b8c4bd] shadow-none"
                      : "border-[#86d7a8] bg-garden-mint text-garden-deep hover:bg-white"
                  } disabled:cursor-default`}
                >
                  {t.letter}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
