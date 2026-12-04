"use client";
// Thanh 3 bước Meet / Find / Odd one out (thiết kế B): bước xong có ✓,
// bước hiện tại tô xanh đậm (aria-current="step"), bước sau mờ. Một dòng;
// mỗi bước rộng theo nội dung (DA-05: đủ "3 Odd one out" ở 360px), không cắt chữ.
import type { PhonicsStep } from "@/types/phonics";

export type PhonicsBarStep = Exclude<PhonicsStep, "done">;

export interface StepBarProps {
  current: PhonicsStep;
  /** Tên bước tiếng Anh (đã duyệt C-8), truyền từ PhonicsClient. */
  labels: Record<PhonicsBarStep, string>;
  /** Ẩn bước không có câu (vd bộ âm chưa có Odd one out). */
  steps?: PhonicsBarStep[];
}

const ORDER: PhonicsStep[] = ["meet", "find", "odd", "done"];

export function StepBar({ current, labels, steps = ["meet", "find", "odd"] }: StepBarProps) {
  const currentIdx = ORDER.indexOf(current);
  return (
    <nav aria-label="Các bước">
      <ol className="flex items-stretch gap-1 rounded-full border-2 border-garden-line bg-white p-1">
        {steps.map((step, i) => {
          const idx = ORDER.indexOf(step);
          const done = idx < currentIdx;
          const active = idx === currentIdx;
          const tone = active
            ? "bg-garden-deep text-white"
            : done
              ? "bg-garden-mint text-garden-deep"
              : "text-garden-soil";
          return (
            <li
              key={step}
              aria-current={active ? "step" : undefined}
              className={`flex min-h-[36px] flex-auto items-center justify-center gap-1 rounded-full px-2 text-center text-sm font-extrabold leading-tight sm:text-base ${tone}`}
            >
              <span aria-hidden="true">{done ? "✓" : `${i + 1}`}</span>
              <span lang="en" className="whitespace-nowrap">
                {labels[step]}
              </span>
              {done && <span className="sr-only">(đã xong)</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
