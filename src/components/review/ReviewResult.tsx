"use client";
import { Button } from "@/components/ui/Button";
import {
  GO_HOME,
  REVIEW_FINISHED,
  REVIEW_MORE,
  firstTryText,
  graduatedText,
  reviewMoreAria,
} from "@/lib/review/labels";

interface ReviewResultProps {
  /** Số câu đúng ngay lần đầu. */
  firstTryCorrect: number;
  /** Tổng số câu của lượt. */
  total: number;
  /** Số câu đã ra khỏi sổ trong lượt này. */
  graduated: number;
  /** Số câu còn ôn được hôm nay (0 thì ẩn "Ôn thêm"). */
  moreCount: number;
  onHome: () => void;
  onMore: () => void;
}

/** Màn kết thúc lượt ôn (C-8). Không âm thanh mới, không điều hướng /results/. */
export function ReviewResult({
  firstTryCorrect,
  total,
  graduated,
  moreCount,
  onHome,
  onMore,
}: ReviewResultProps) {
  return (
    <div className="eg-play flex min-h-screen flex-col items-center justify-center bg-garden-sky px-4 py-6">
      <main className="eg-card w-full max-w-md p-6 text-center" aria-labelledby="review-done-h">
        <span aria-hidden className="text-5xl">
          🌟
        </span>
        <h1 id="review-done-h" className="mt-2 text-3xl font-black text-garden-ink">
          {REVIEW_FINISHED}
        </h1>
        <div className="mt-3 space-y-1 text-lg font-bold text-garden-soil">
          {firstTryCorrect > 0 && <p>{firstTryText(firstTryCorrect, total)}</p>}
          {graduated > 0 && <p>{graduatedText(graduated)}</p>}
        </div>
        <div className="mt-5 flex flex-col gap-3">
          {moreCount > 0 && (
            <Button
              size="lg"
              variant="sun"
              onClick={onMore}
              aria-label={reviewMoreAria(Math.min(moreCount, 5))}
              className="w-full"
            >
              {REVIEW_MORE}
            </Button>
          )}
          <Button size="lg" variant={moreCount > 0 ? "secondary" : "primary"} onClick={onHome} className="w-full">
            {GO_HOME}
          </Button>
        </div>
      </main>
    </div>
  );
}
