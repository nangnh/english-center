import Link from "next/link";
import type { RoundNode } from "@/lib/home";
import { MAX_ROUND_SCORE } from "@/lib/engine";
import { roundNodeLabel, roundStateLabel } from "@/components/roundNodeLabel";

// Lộ trình 8 vòng cho bố cục desktop (≥ 1024px): một hàng 8 vòng tròn nối bằng
// một đường nền phía sau, nhãn dưới mỗi vòng. Trạng thái thể hiện bằng ký hiệu
// + chữ (⭐ đã xong, 🔒 khóa), không chỉ bằng màu.

function NodeCircle({ n }: { n: RoundNode }) {
  const tone =
    n.state === "done"
      ? "bg-garden-deep text-white border-white"
      : n.state === "current"
      ? "bg-garden-sun text-garden-ink border-white"
      : n.state === "open"
      ? "bg-white text-garden-deep border-garden-grass"
      : "bg-garden-line text-garden-soil border-white";
  return (
    <span className="relative flex h-[60px] w-[60px] items-center justify-center">
      {n.state === "current" && (
        <span
          aria-hidden
          className="absolute -inset-1.5 rounded-full border-4 border-garden-sun motion-safe:animate-pulse-ring"
        />
      )}
      <span
        className={`relative flex h-[60px] w-[60px] items-center justify-center rounded-full border-4 shadow-soft ${tone}`}
      >
        <span className="text-2xl font-black leading-none">{n.number}</span>
      </span>
    </span>
  );
}

function NodeCaption({ n }: { n: RoundNode }) {
  const icon =
    n.state === "done" ? "⭐" : n.state === "current" ? "🌱" : n.state === "locked" ? "🔒" : "";
  const tone =
    n.state === "current"
      ? "bg-garden-sun text-garden-ink font-black"
      : n.state === "done"
      ? "bg-garden-mint text-garden-deep font-extrabold"
      : n.state === "open"
      ? "text-garden-deep font-bold"
      : "text-garden-soil font-bold";
  return (
    <span className="mt-2 flex flex-col items-center gap-1 text-center">
      <span
        className={`flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${tone}`}
      >
        {icon && <span aria-hidden>{icon}</span>}
        {roundStateLabel(n)}
      </span>
      {n.bestScore !== undefined && n.state !== "locked" && (
        <span className="whitespace-nowrap rounded-full border border-garden-line bg-white px-2 py-0.5 text-xs font-extrabold text-garden-deep">
          {n.bestScore}/{MAX_ROUND_SCORE}
        </span>
      )}
    </span>
  );
}

export function GardenPath({ nodes }: { nodes: RoundNode[] }) {
  return (
    <div className="relative">
      {/* Đường nền nối tâm vòng 1 → vòng cuối, nằm sau các vòng (tâm cao 30px). */}
      <span
        aria-hidden
        className="pointer-events-none absolute left-[6.25%] right-[6.25%] top-[28px] h-1 rounded-full bg-garden-line"
      />
      <ol className="relative grid grid-cols-8 gap-1" aria-label="Lộ trình 8 vòng">
        {nodes.map((n) => {
          const desc = roundNodeLabel(n);
          return (
            <li key={n.id} className="flex justify-center">
              {n.state === "locked" ? (
                <span
                  className="flex flex-col items-center"
                  role="img"
                  aria-label={desc}
                >
                  <NodeCircle n={n} />
                  <NodeCaption n={n} />
                </span>
              ) : (
                <Link
                  href={`/play/?round=${n.id}`}
                  className="eg-press flex min-h-[44px] min-w-[44px] flex-col items-center rounded-3xl px-1"
                  aria-label={desc}
                >
                  <NodeCircle n={n} />
                  <NodeCaption n={n} />
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
