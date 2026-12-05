"use client";
import {
  CALENDAR_HEADING,
  WEEKDAY_COLUMNS,
  calendarCellLabel,
  calendarStreakText,
  weekdayIndex,
} from "@/lib/review/labels";
import { currentStreak, last7Days } from "@/lib/review/streak";
import type { ReviewStore } from "@/types/review";

/** Lịch "Chuỗi ngày học" 7 ngày (REQ-10). nowMs lấy sau mount, không gọi Date.now khi render. */
export function StreakCalendar({ store, nowMs }: { store: ReviewStore; nowMs: number }) {
  const days = last7Days(store, nowMs);
  const streak = currentStreak(store, nowMs);
  return (
    <section aria-labelledby="streak-h" className="mt-6">
      <h2 id="streak-h" className="text-2xl font-black">
        {CALENDAR_HEADING}
      </h2>
      <div className="eg-card mt-3 p-4">
        <p className="text-lg font-bold">{calendarStreakText(streak)}</p>
        {/* Mỗi ngày một cột theo thứ thật (T2…CN); thứ tự DOM là cũ → mới. */}
        <ol className="mt-3 grid grid-cols-7 gap-1 sm:gap-2">
          {days.map(({ day, studied }) => {
            const idx = weekdayIndex(day);
            const [, m, d] = day.split("-").map(Number);
            return (
              <li
                key={day}
                style={{ order: idx }}
                className="flex min-w-0 flex-col items-center gap-1"
              >
                <span className="sr-only">{calendarCellLabel(day, studied)}</span>
                <span aria-hidden className="text-sm font-bold text-garden-ink">
                  {WEEKDAY_COLUMNS[idx]}
                </span>
                <span
                  aria-hidden
                  className={`flex h-11 w-full max-w-14 flex-col items-center justify-center rounded-xl border-2 text-sm font-bold text-garden-ink ${
                    studied
                      ? "border-garden-sun bg-garden-sun"
                      : "border-garden-line bg-white"
                  }`}
                >
                  <span>{studied ? "🌸" : "·"}</span>
                  <span className="text-xs">
                    {d}/{m}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
