"use client";
// Màn kết quả cuối lượt luyện âm: điểm, sao (P-3), "Làm lại", "Về bài học".
// Nhãn tiếng Việt (P-6). Không cuộn (P-7).
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Button, buttonClass } from "@/components/ui/Button";
import type { PhonicsSummary } from "@/lib/phonics/session";

export interface PhonicsResultProps {
  summary: PhonicsSummary;
  /** Tiêu đề bộ âm (titleEn từ dữ liệu). */
  titleEn: string;
  /** Kết quả tốt nhất mới (do nơi lưu trả về, S-1); không có thì không hiện. */
  isNewBest?: boolean;
  /** Thông báo lưu trữ cho phụ huynh (bộ nhớ tạm / đã phục hồi), CR-05. */
  storageMessage?: string;
  onRestart: () => void;
  backHref: string;
  /** Chuyển động nảy sao; false khi prefers-reduced-motion. */
  animate: boolean;
}

export function PhonicsResult({
  summary,
  titleEn,
  isNewBest = false,
  storageMessage,
  onRestart,
  backHref,
  animate,
}: PhonicsResultProps) {
  const { stars, correct, total, score, maxScore } = summary;
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Nút "Xem kết quả" biến mất khi sang màn này: đưa focus về tiêu đề để
  // người dùng bàn phím/trình đọc màn hình không bị mất vị trí.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  return (
    <section
      aria-labelledby="phonics-result-title"
      className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 rounded-card border-2 border-garden-line bg-white p-4 text-center"
    >
      <h2
        ref={headingRef}
        tabIndex={-1}
        id="phonics-result-title" className="text-2xl font-black text-garden-deep">
        <span>Hoàn thành: </span>
        <span lang="en">{titleEn}</span>
      </h2>
      <p
        className="flex gap-2 text-[clamp(2.5rem,10dvh,4.5rem)] leading-none"
        role="img"
        aria-label={`${stars} trên 3 sao`}
      >
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            aria-hidden="true"
            className={`${n <= stars ? "text-garden-sun" : "text-garden-line"} ${animate && n <= stars ? "eg-game-burst" : ""}`}
            style={animate ? { animationDelay: `${(n - 1) * 150}ms` } : undefined}
          >
            ★
          </span>
        ))}
      </p>
      <p className="text-xl font-extrabold text-garden-ink">
        Đúng {correct}/{total} câu · {score}/{maxScore} điểm
      </p>
      {isNewBest && (
        <p role="status" className="rounded-full bg-garden-mint px-4 py-1 text-lg font-black text-garden-deep">
          Kết quả tốt nhất mới!
        </p>
      )}
      {storageMessage && (
        <p
          role="status"
          className="max-w-md rounded-2xl border-2 border-garden-sun bg-garden-cream px-3 py-1 text-base font-bold text-garden-ink"
        >
          {storageMessage}
        </p>
      )}
      <div className="flex w-full max-w-md flex-col gap-2 sm:flex-row">
        <Button type="button" size="lg" onClick={onRestart} className="w-full">
          Làm lại
        </Button>
        <Link href={backHref} className={buttonClass("secondary", "lg", "w-full")}>
          Về bài học
        </Link>
      </div>
    </section>
  );
}
