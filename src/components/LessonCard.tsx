import Link from "next/link";
import { phonicsLabel } from "@/lib/phonics/labels";
import type { Lesson } from "@/types";

// TD-11 (DA-002): thẻ pastel theo thiết kế B, xoay vòng 4 màu theo unit.
// Màu số/chữ trên nền pastel đều đạt tương phản AA (≥4.5:1).
const THEMES = [
  { card: "bg-[#e6fffa] border-[#b2ebdc]", num: "text-garden-deep", icon: "🌿" },
  { card: "bg-[#e3f0fc] border-[#bfdcf5]", num: "text-[#0b5394]", icon: "☁️" },
  { card: "bg-[#fff6cc] border-[#f3e29a]", num: "text-[#7a4a00]", icon: "☀️" },
  { card: "bg-[#ffe4ea] border-[#f8c3cf]", num: "text-[#9b2c2c]", icon: "🌸" },
] as const;

export function LessonCard({ lesson, done }: { lesson: Lesson; done: boolean }) {
  const theme = THEMES[(lesson.unit - 1 + THEMES.length) % THEMES.length];
  // CR-02/CT-01: cùng nhãn âm với trang bài (vd "qu" ở U5), không "/…/".
  const sound = phonicsLabel(lesson);
  return (
    <Link
      href={`/lessons/?unit=${lesson.unit}`}
      className={`eg-press relative flex h-full min-h-[168px] flex-col gap-2 overflow-hidden rounded-3xl border-2 p-3 shadow-press-soft sm:p-4 ${theme.card}`}
    >
      <span className="flex items-start justify-between gap-2">
        <span className={`text-4xl font-black leading-none ${theme.num}`}>
          <span className="sr-only">Unit </span>
          {lesson.unit}
        </span>
        {done ? (
          <span
            aria-label="Đã hoàn thành"
            className="rounded-full bg-white/80 px-2 py-0.5 text-lg"
          >
            ⭐
          </span>
        ) : (
          <span aria-hidden className="rounded-full bg-white/70 px-2 py-0.5 text-lg">
            {theme.icon}
          </span>
        )}
      </span>
      <span
        lang="en"
        className="text-base font-black leading-tight text-garden-ink min-[400px]:text-lg sm:text-xl"
      >
        {lesson.titleEn}
      </span>
      <span className="mt-auto flex flex-wrap items-center gap-1.5 text-sm font-bold text-garden-ink">
        {sound && (
          <span lang="en" className="rounded-full bg-white/80 px-2.5 py-0.5">
            {sound}
          </span>
        )}
        <span className="rounded-full bg-white/80 px-2.5 py-0.5">
          <span aria-hidden>🌱 </span>
          {lesson.words.length} từ mới
        </span>
      </span>
    </Link>
  );
}
