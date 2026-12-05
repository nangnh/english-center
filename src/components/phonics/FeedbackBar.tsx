"use client";
// Thanh đáy (P-7, P-8): nút chính + phản hồi đúng/sai/thử lại/giải thích nằm
// ngay trong thanh, không đẩy cao trang. Nút và thông báo tiếng Việt (P-6);
// giải thích tiếng Anh lấy từ dữ liệu (explanationEn), chỉ hiện sau khi chấm.
import { Button } from "@/components/ui/Button";

export type FeedbackMode = "meet" | "choosing" | "retry" | "correct" | "wrong";

export interface FeedbackBarProps {
  mode: FeedbackMode;
  /** Đã chọn tranh chưa (bật "Kiểm tra"). */
  hasSelection: boolean;
  /** explanationEn của câu, chỉ dùng khi mode là correct/wrong. */
  explanationEn?: string;
  onCheck: () => void;
  onNext: () => void;
  /** Câu cuối: nhãn nút "Xem kết quả" thay cho "Tiếp". */
  isLast?: boolean;
}

export const FEEDBACK_VI = {
  next: "Tiếp",
  check: "Kiểm tra",
  seeResult: "Xem kết quả",
  retry: "Chưa đúng. Thử lại nhé!",
  correct: "Đúng rồi!",
  wrong: "Chưa đúng. Xem tranh có dấu ✓ nhé.",
} as const;

export function FeedbackBar({
  mode,
  hasSelection,
  explanationEn,
  onCheck,
  onNext,
  isLast = false,
}: FeedbackBarProps) {
  const graded = mode === "correct" || mode === "wrong";
  const showNext = mode === "meet" || graded;
  const tone =
    mode === "correct"
      ? "border-garden-grass bg-garden-mint"
      : mode === "wrong" || mode === "retry"
        ? "border-garden-amber bg-garden-cream"
        : "border-garden-line bg-white";

  const title =
    mode === "correct"
      ? FEEDBACK_VI.correct
      : mode === "wrong"
        ? FEEDBACK_VI.wrong
        : mode === "retry"
          ? FEEDBACK_VI.retry
          : "";

  return (
    <div
      className={`flex shrink-0 flex-col gap-2 rounded-card border-2 p-2 sm:flex-row sm:items-center sm:gap-3 sm:p-3 ${tone}`}
    >
      <div role="status" aria-live="polite" className="min-w-0 flex-1 empty:hidden">
        {title && <p className="text-lg font-black leading-tight text-garden-ink">{title}</p>}
        {graded && explanationEn && (
          <p lang="en" className="line-clamp-2 text-base font-bold leading-snug text-garden-soil">
            {explanationEn}
          </p>
        )}
      </div>
      {showNext ? (
        <Button type="button" size="lg" onClick={onNext} className="w-full sm:w-auto sm:min-w-[200px]">
          {isLast && graded ? FEEDBACK_VI.seeResult : FEEDBACK_VI.next}
          <span aria-hidden="true">→</span>
        </Button>
      ) : (
        <Button
          type="button"
          size="lg"
          onClick={onCheck}
          disabled={!hasSelection}
          className="w-full sm:w-auto sm:min-w-[200px]"
        >
          {FEEDBACK_VI.check}
        </Button>
      )}
    </div>
  );
}
