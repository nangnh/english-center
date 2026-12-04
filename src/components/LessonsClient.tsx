"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { LessonCard } from "@/components/LessonCard";
import { Mascot } from "@/components/Mascot";
import { SoundToggle } from "@/components/SoundToggle";
import { PageHeader } from "@/components/PageHeader";
import { WordCard } from "@/components/WordCard";
import { buttonClass } from "@/components/ui/Button";
import { useProgress } from "@/components/useProgress";
import { LESSONS } from "@/data";
import { lessonRoundId } from "@/lib/badges";
import { PASS_SCORE } from "@/lib/engine";
import { hasPhonicsSet, phonicsLabel } from "@/lib/phonics/labels";
import { getPhonicsBest, loadPhonicsStore, type PhonicsBest } from "@/lib/phonics/storage";
import { getLocalStorageSafe } from "@/lib/storage";
import type { Lesson, Progress } from "@/types";

function isDone(progress: Progress, lesson: Lesson): boolean {
  const best = progress.bestByRound[lessonRoundId(lesson)];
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
    LESSONS.find((l) => !isDone(progress, l)) ?? LESSONS[0];

  return (
    <main className="mx-auto max-w-3xl px-4 pb-4 pt-5 sm:px-6">
      <PageHeader
        title="Bài học"
        icon="📖"
        subtitle="Học từng từ, rồi luyện tập nhé."
        actions={<SoundToggle />}
      />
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
          {/* TD-11 (DA-002): thẻ chào có mascot theo thiết kế B. */}
          <section className="eg-card mb-4 flex items-center gap-4 p-4 sm:p-5">
            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-garden-mint">
              <Mascot className="h-16 w-16" />
            </span>
            <span className="min-w-0">
              <span className="block text-xl font-black text-garden-ink sm:text-2xl">
                Vườn bài học Lớp 2
              </span>
              <span className="mt-1 block text-base font-semibold text-garden-soil">
                Chọn một bài học để bắt đầu nhé! <span aria-hidden>🌱</span>
              </span>
            </span>
          </section>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4">
            {LESSONS.map((l) => (
              <li key={l.id}>
                <LessonCard lesson={l} done={isDone(progress, l)} />
              </li>
            ))}
          </ul>
          {/* CTA dính đáy trên điện thoại (thiết kế B); từ sm trở lên nằm cuối trang để không che thẻ.
              Nằm cuối luồng trang nên khi cuộn hết không che thẻ nào. */}
          <div className="eg-lessons-cta z-20 -mx-4 mt-6 border-t-2 border-garden-line bg-white/95 px-4 pb-3 pt-3 backdrop-blur max-sm:sticky max-sm:bottom-0 sm:mx-0 sm:rounded-3xl sm:border-2 sm:px-6">
            <Link
              href={`/lessons/?unit=${next.unit}`}
              className={buttonClass("sun", "lg", "w-full text-2xl")}
            >
              <span aria-hidden>🚀</span> Học bài tiếp theo <span aria-hidden>→</span>
            </Link>
            <p className="mt-2 text-center text-sm font-semibold text-garden-soil">
              Tiến bộ chỉ lưu trên thiết bị này.
            </p>
          </div>
        </>
      )}
    </main>
  );
}

function LessonView({ lesson }: { lesson: Lesson }) {
  const [index, setIndex] = useState(0);
  const total = lesson.words.length;
  const word = lesson.words[index];
  const rid = lessonRoundId(lesson);
  const sound = phonicsLabel(lesson);
  // S-3: sao tốt nhất của Luyện âm, đọc sau mount để tránh hydration mismatch.
  const [phonicsBest, setPhonicsBest] = useState<PhonicsBest | null>(null);
  useEffect(() => {
    setPhonicsBest(getPhonicsBest(loadPhonicsStore(getLocalStorageSafe()).store, lesson.id));
  }, [lesson.id]);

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
        titleLang="en"
        icon="📖"
        backHref="/lessons/"
        backLabel="Bài học"
        actions={<SoundToggle />}
      />
      {sound && (
        <p className="mb-3">
          <span
            lang="en"
            aria-label={`Sound ${sound}`}
            className="inline-block rounded-full border-2 border-garden-line bg-garden-mint px-4 py-1 text-lg font-black text-garden-ink"
          >
            {sound}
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
        {/* P-2: lối vào luyện âm (/sounds/?unit=N). Chữ đích hiện thẳng, không "/…/" vì không phải ký hiệu phiên âm.
            Nhãn theo C-2/C-14 (vd "qu" cho U5), cùng nhãn với chip âm ở trên. */}
        {sound && hasPhonicsSet(lesson.id) && (
          <Link
            href={`/sounds/?unit=${lesson.unit}`}
            className={buttonClass("secondary", "lg", "w-full text-xl")}
          >
            {/* DA-07: một dòng ở 360px; cụm chữ không bẻ, sao nhỏ hơn và không co. */}
            <span className="whitespace-nowrap">
              <span aria-hidden>🔤</span> Luyện âm <span lang="en">{sound}</span>
            </span>
            {phonicsBest && (
              <span
                aria-label={`Tốt nhất: ${phonicsBest.stars}/3 sao`}
                className="shrink-0 whitespace-nowrap text-lg text-garden-amber"
              >
                {"★".repeat(phonicsBest.stars)}
                <span className="opacity-30">{"★".repeat(3 - phonicsBest.stars)}</span>
              </span>
            )}
          </Link>
        )}
      </div>
    </main>
  );
}
