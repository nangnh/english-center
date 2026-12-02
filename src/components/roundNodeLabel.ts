import type { RoundNode } from "@/lib/home";
import { MAX_ROUND_SCORE } from "@/lib/engine";

// Nhãn trạng thái và aria-label dùng chung cho GardenPath (desktop) và RoundDots (mobile).

export function roundStateLabel(n: RoundNode): string {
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

export function roundNodeLabel(n: RoundNode): string {
  return `${n.title}, ${roundStateLabel(n).toLowerCase()}${
    n.bestScore !== undefined
      ? `, điểm tốt nhất ${n.bestScore}/${MAX_ROUND_SCORE}`
      : ""
  }`;
}
