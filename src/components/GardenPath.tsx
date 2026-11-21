import Link from "next/link";
import type { RoundNode } from "@/lib/home";
import { MAX_ROUND_SCORE } from "@/lib/engine";

// Lộ trình 8 vòng: hàng trên 1→4, hàng dưới 5→8, nối bằng đường chấm.
// Trạng thái thể hiện bằng biểu tượng + chữ, không chỉ bằng màu.

const ROW_H = 132; // chiều cao mỗi hàng (px): nút 72 + nhãn
const GAP = 28; // khoảng giữa hai hàng
const NODE_CY = 36; // tâm nút tính từ đỉnh hàng

function stateLabel(n: RoundNode): string {
  switch (n.state) {
    case "done":
      return "Đã xong";
    case "current":
      return "Đang học";
    case "open":
      return "Đã mở";
    case "locked":
      return "Khóa";
  }
}

function NodeCircle({ n }: { n: RoundNode }) {
  const icon =
    n.state === "done" ? "🌸" : n.state === "locked" ? "🔒" : "🌱";
  const tone =
    n.state === "done"
      ? "bg-garden-grass text-white border-white"
      : n.state === "current"
      ? "bg-garden-sun text-garden-ink border-white"
      : n.state === "open"
      ? "bg-white text-garden-deep border-garden-grass"
      : "bg-[#d5dde3] text-[#4f5b66] border-white";
  return (
    <span className="relative flex h-[60px] w-[60px] items-center justify-center sm:h-[72px] sm:w-[72px]">
      {n.state === "current" && (
        <span
          aria-hidden
          className="absolute -inset-1.5 rounded-full border-4 border-garden-sun motion-safe:animate-pulse-ring"
        />
      )}
      <span
        className={`relative flex h-[60px] w-[60px] flex-col sm:h-[72px] sm:w-[72px] items-center justify-center rounded-full border-4 shadow-soft ${tone}`}
      >
        <span aria-hidden className="text-lg leading-none">
          {icon}
        </span>
        <span className="text-xl font-black leading-tight">{n.number}</span>
      </span>
    </span>
  );
}

function NodeCaption({ n }: { n: RoundNode }) {
  return (
    <span className="mt-2 flex flex-col items-center gap-0.5 text-center">
      {n.bestScore !== undefined && n.state !== "locked" && (
        <span className="whitespace-nowrap rounded-full border border-garden-line bg-white px-1.5 py-0.5 text-[11px] font-extrabold text-garden-deep sm:px-2 sm:text-xs">
          {n.state === "done" ? "✓ " : ""}
          {n.bestScore}/{MAX_ROUND_SCORE}
        </span>
      )}
      <span
        className={
          n.state === "current"
            ? "whitespace-nowrap rounded-full bg-garden-sun px-2 py-0.5 text-[11px] font-black text-garden-ink sm:text-xs"
            : `whitespace-nowrap text-xs font-bold ${
                n.state === "locked" ? "text-[#5b6770]" : "text-garden-deep"
              }`
        }
      >
        {stateLabel(n)}
      </span>
    </span>
  );
}

export function GardenPath({ nodes }: { nodes: RoundNode[] }) {
  const rows = [nodes.slice(0, 4), nodes.slice(4, 8)];
  const height = ROW_H * 2 + GAP;
  const y1 = NODE_CY;
  const y2 = ROW_H + GAP + NODE_CY;
  const yMid = ROW_H + GAP / 2;

  return (
    <div className="relative" style={{ height }}>
      {/* Đường chấm nối 1→4, vòng xuống, nối 5→8 (chạy qua khoảng trống giữa hai hàng). */}
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox={`0 0 100 ${height}`}
        preserveAspectRatio="none"
      >
        <path
          d={`M12.5 ${y1} H87.5 C97 ${y1} 97 ${yMid} 87.5 ${yMid} H12.5 C3 ${yMid} 3 ${y2} 12.5 ${y2} H87.5`}
          fill="none"
          stroke="#7cc49a"
          strokeWidth="4"
          strokeDasharray="10 9"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {rows.map((row, ri) => (
        <ol
          key={ri}
          start={ri * 4 + 1}
          className="relative grid grid-cols-4"
          style={{ height: ROW_H, marginTop: ri === 1 ? GAP : 0 }}
          aria-label={ri === 0 ? "Vòng 1 đến 4" : "Vòng 5 đến 8"}
        >
          {row.map((n) => {
            const desc = `${n.title}, ${stateLabel(n).toLowerCase()}${
              n.bestScore !== undefined
                ? `, điểm tốt nhất ${n.bestScore}/${MAX_ROUND_SCORE}`
                : ""
            }`;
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
                    className="eg-press flex flex-col items-center rounded-3xl"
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
      ))}
    </div>
  );
}
