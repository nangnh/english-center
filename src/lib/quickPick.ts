// Chọn câu cho chế độ luyện nhanh: trộn nhiều dạng câu, ổn định theo seed.
// Module thuần (chỉ import kiểu) để cả app lẫn e2e dùng chung.
import type { QuestionKind } from "@/types";

export interface PickableQuestion {
  id: string;
  kind: QuestionKind;
}

export function seedHash(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/**
 * Lấy n câu, xoay vòng qua các dạng câu để 5 câu không cùng một dạng.
 * - Gom câu theo dạng (giữ thứ tự trong ngân hàng).
 * - Thứ tự dạng và điểm bắt đầu trong mỗi dạng suy ra từ seed -> ổn định.
 * - Thiếu dạng thì lấy tiếp từ các dạng còn câu; không bao giờ lặp câu.
 */
export function pickQuickMixed(
  pool: PickableQuestion[],
  n: number,
  seed: string
): string[] {
  if (pool.length <= n) return pool.map((q) => q.id);
  const h = seedHash(seed);

  const byKind = new Map<QuestionKind, string[]>();
  for (const q of pool) {
    const list = byKind.get(q.kind) ?? [];
    list.push(q.id);
    byKind.set(q.kind, list);
  }

  const kinds = [...byKind.keys()];
  const rotate = h % kinds.length;
  const order = kinds.slice(rotate).concat(kinds.slice(0, rotate));

  // Hàng đợi mỗi dạng, bắt đầu ở vị trí theo seed.
  const queues = order.map((k, ki) => {
    const ids = byKind.get(k)!;
    const start = (h + ki * 7) % ids.length;
    return ids.slice(start).concat(ids.slice(0, start));
  });

  const out: string[] = [];
  while (out.length < n) {
    let progressed = false;
    for (const q of queues) {
      if (out.length >= n) break;
      const id = q.shift();
      if (id !== undefined) {
        out.push(id);
        progressed = true;
      }
    }
    if (!progressed) break;
  }
  return out;
}
