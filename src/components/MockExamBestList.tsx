"use client";
import type { MockExamResult } from "@/lib/mockExamStorage";
import { formatClock } from "@/components/TimerRing";

interface MockExamBestListProps {
  best: MockExamResult[];
  /** Hiện ngày làm bài (trang tiến bộ). Màn kết quả không cần. */
  showDate?: boolean;
  /** Chữ khi chưa có kết quả. */
  emptyText?: string;
}

function formatDate(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

/** Danh sách các lần thi thử tốt nhất (đã xếp hạng trong mockExamStorage). TD-02. */
export function MockExamBestList({
  best,
  showDate = false,
  emptyText = "Chưa có kết quả được lưu.",
}: MockExamBestListProps) {
  if (best.length === 0) {
    return <p className="mt-2 font-semibold text-garden-soil">{emptyText}</p>;
  }
  return (
    <ol className="mt-3 space-y-2">
      {best.map((r, i) => (
        <li
          key={r.id}
          className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border-2 border-garden-line bg-white px-3 py-1.5 font-bold text-garden-ink"
        >
          <span>
            {i + 1}. {r.score}/{r.maxScore} điểm
            {showDate && (
              <span className="ml-1 text-sm font-semibold text-garden-soil">
                · Đúng {r.correct}/{r.totalQuestions} câu
              </span>
            )}
          </span>
          <span className="text-right text-sm text-garden-soil">
            {formatClock(r.timeMs / 1000)}
            {showDate && <span className="block">{formatDate(r.achievedAtMs)}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
