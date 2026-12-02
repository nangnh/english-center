import type { RoundNode } from "@/lib/home";
import { roundNodeLabel } from "./roundNodeLabel";

// Hàng 8 chấm lộ trình (bố cục mobile B). Chỉ hiển thị, không tương tác:
// lối vào vòng trên mobile là nút chính và link "Chọn vòng khác".
// Trạng thái không chỉ bằng màu: ⭐ đã xong, số to nền vàng = đang học,
// số viền xanh = đã mở, 🔒 = khóa.
// Mỗi chấm chiếm 1/8 bề rộng (flex-1 min-w-0), chấm ≤ 36px nên vừa thẻ ở 320px.

function Dot({ n }: { n: RoundNode }) {
  if (n.state === "locked") {
    return (
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-garden-line text-xs text-garden-soil">
        <span aria-hidden>🔒</span>
      </span>
    );
  }
  if (n.state === "current") {
    return (
      <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-garden-amber bg-garden-sun text-base font-black text-garden-ink shadow-soft ring-2 min-[360px]:h-9 min-[360px]:w-9 min-[360px]:text-lg ring-garden-cream">
        {n.number}
      </span>
    );
  }
  if (n.state === "done") {
    return (
      <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-garden-deep text-sm font-extrabold text-white">
        {n.number}
        <span
          aria-hidden
          className="absolute -right-1 -top-1 text-xs leading-none"
        >
          ⭐
        </span>
      </span>
    );
  }
  return (
    <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-garden-grass bg-white text-sm font-extrabold text-garden-deep">
      {n.number}
    </span>
  );
}

export function RoundDots({ nodes }: { nodes: RoundNode[] }) {
  return (
    <ol
      aria-label="Lộ trình 8 vòng"
      className="flex w-full items-center"
    >
      {nodes.map((n) => (
        <li key={n.id} className="flex min-w-0 flex-1 items-center justify-center">
          <span role="img" aria-label={roundNodeLabel(n)}>
            <Dot n={n} />
          </span>
        </li>
      ))}
    </ol>
  );
}
