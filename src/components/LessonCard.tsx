import Link from "next/link";
import type { Lesson } from "@/types";

export function LessonCard({ lesson, done }: { lesson: Lesson; done: boolean }) {
  return (
    <Link
      href={`/lessons/?unit=${lesson.unit}`}
      className="eg-press flex min-h-[132px] flex-col justify-between gap-2 rounded-3xl border-2 border-garden-line bg-white p-4 shadow-press-soft hover:bg-garden-mint"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-sm font-black uppercase text-garden-soil">
          Unit {lesson.unit}
        </span>
        {done && (
          <span aria-label="Đã hoàn thành" className="text-lg">
            ⭐
          </span>
        )}
      </span>
      <span className="text-xl font-black leading-tight text-garden-ink">
        {lesson.titleEn}
      </span>
      <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-garden-deep">
        <span className="rounded-full bg-garden-mint px-2 py-0.5">{lesson.phonics}</span>
        <span className="text-garden-soil">{lesson.words.length} words</span>
      </span>
    </Link>
  );
}
