"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { LessonCard } from "@/components/LessonCard";
import { PageHeader } from "@/components/PageHeader";
import { WordCard } from "@/components/WordCard";
import { buttonClass } from "@/components/ui/Button";
import { useProgress } from "@/components/useProgress";
import { LESSONS } from "@/data";
import { PASS_SCORE } from "@/lib/engine";
import type { Lesson, Progress } from "@/types";

const roundId = (unit: number) => `lesson-${String(unit).padStart(2, "0")}`;

function isDone(progress: Progress, unit: number): boolean {
  const best = progress.bestByRound[roundId(unit)];
  return !!best && best.score >= PASS_SCORE;
}

export function LessonsClient({ unitParam }: { unitParam: string }) {
  const { progress } = useProgress();
  const unit = Number.parseInt(unitParam, 10);
  const lesson = Number.isFinite(unit)
    ? LESSONS.find((l) => l.unit === unit)
    : undefined;

  if (lesson) return <LessonView lesson={lesson} />;

  const next =
    LESSONS.find((l) => !isDone(progress, l.unit)) ?? LESSONS[0];

  return (
    <main className="mx-auto max-w-3xl px-4 pb-12 pt-5 sm:px-6">
      <PageHeader title="Bài học" icon="📖" subtitle="Học từng từ, rồi luyện tập nhé." />
      {unitParam && (
        <p role="status" className="mb-4 font-bold text-garden-soil">
          Không tìm thấy bài này. Chọn một bài bên dưới nhé.
        </p>
      )}
      {LESSONS.length === 0 ? (
        <p className="eg-card p-6 text-lg font-bold text-garden-soil">
          Bài học sắp có. Bé quay lại sau nhé!
        </p>
      ) : (
        <>
          <Link
            href={`/lessons/?unit=${next.unit}`}
            className={buttonClass("primary", "lg", "mb-5 w-full text-2xl")}
          >
            <span aria-hidden>▶</span> Học bài tiếp theo
          </Link>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4">
            {LESSONS.map((l) => (
              <li key={l.id}>
                <LessonCard lesson={l} done={isDone(progress, l.unit)} />
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}

function LessonView({ lesson }: { lesson: Lesson }) {
  const [index, setIndex] = useState(0);
  const total = lesson.words.length;
  const word = lesson.words[index];
  const rid = roundId(lesson.unit);

  const go = useCallback(
    (d: number) => setIndex((i) => Math.min(total - 1, Math.max(0, i + d))),
    [total]
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  return (
    <main className="mx-auto max-w-xl px-4 pb-12 pt-5 sm:px-6">
      <PageHeader
        title={`Unit ${lesson.unit}: ${lesson.titleEn}`}
        icon="📖"
        backHref="/lessons/"
        backLabel="Bài học"
      />
      {lesson.phonics && (
        <p className="mb-3">
          <span
            lang="en"
            aria-label={`Phonics: ${lesson.phonics}`}
            className="inline-block rounded-full border-2 border-garden-line bg-garden-mint px-4 py-1 text-lg font-black text-garden-ink"
          >
            {phonicsChip(lesson.phonics)}
          </span>
        </p>
      )}
      {word ? (
        <>
          <section aria-label="Word card" aria-live="polite">
            <WordCard key={`${lesson.id}-${index}`} word={word} />
          </section>
          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={index === 0}
              aria-label="Từ trước"
              className="eg-press flex h-14 w-14 items-center justify-center rounded-full border-2 border-garden-line bg-white text-2xl text-garden-deep shadow-press-soft disabled:opacity-40"
            >
              <span aria-hidden>←</span>
            </button>
            <ol className="flex flex-wrap justify-center gap-1.5" aria-label="Trang">
              {lesson.words.map((w, i) => (
                <li
                  key={`${w.en}-${i}`}
                  aria-current={i === index ? "step" : undefined}
                  className={`h-3 rounded-full ${
                    i === index ? "w-6 bg-garden-deep" : "w-3 bg-garden-line"
                  }`}
                />
              ))}
            </ol>
            <button
              type="button"
              onClick={() => go(1)}
              disabled={index === total - 1}
              aria-label="Từ sau"
              className="eg-press flex h-14 w-14 items-center justify-center rounded-full border-2 border-garden-line bg-white text-2xl text-garden-deep shadow-press-soft disabled:opacity-40"
            >
              <span aria-hidden>→</span>
            </button>
          </div>
          <p className="mt-2 text-center text-lg font-black text-garden-ink">
            {index + 1} / {total}
          </p>
        </>
      ) : (
        <p className="eg-card p-6 text-lg font-bold text-garden-soil">
          Bài này chưa có từ.
        </p>
      )}
      <div className="mt-6 flex flex-col gap-3">
        <Link href={`/play/?round=${rid}`} className={buttonClass("primary", "lg", "w-full text-2xl")}>
          <span aria-hidden>🚀</span> Luyện bài này
        </Link>
        <Link href={`/play/?round=quick-${rid}`} className={buttonClass("sun", "lg", "w-full text-xl")}>
          <span aria-hidden>⚡</span> Luyện nhanh 5 câu
        </Link>
      </div>
    </main>
  );
}

/** "p" -> "Pp /p/"; nhóm nhiều chữ như "sh" -> "Sh /sh/". */
function phonicsChip(phonics: string): string {
  const sound = phonics.trim().toLowerCase();
  const upper = sound.charAt(0).toUpperCase() + sound.slice(1);
  return `${upper}${sound.length === 1 ? sound : ""} /${sound}/`;
}
