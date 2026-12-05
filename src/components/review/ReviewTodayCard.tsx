"use client";
import Link from "next/link";
import { useMemo } from "react";
import { LESSONS, getQuestion } from "@/data";
import { lessonRoundId } from "@/lib/badges";
import { reviewCardState } from "@/lib/review/card";
import {
  REVIEW_CARD_TITLE,
  REVIEW_DONE_TODAY,
  REVIEW_EMPTY,
  REVIEW_MORE,
  REVIEW_NOW,
  STREAK_CONTINUE,
  STREAK_EMOJI,
  dueCountText,
  reviewMoreAria,
  reviewNowAria,
  streakText,
  studyLessonLink,
} from "@/lib/review/labels";
import { dayKey } from "@/lib/review/day";
import { currentStreak } from "@/lib/review/streak";
import type { Progress } from "@/types";
import { useReviewStore } from "./useReviewStore";

const REVIEW_HREF = "/play/?round=review";
const CARD_LESSONS = LESSONS.map((l) => ({ unit: l.unit, roundId: lessonRoundId(l) }));
const hasQuestion = (id: string): boolean => getQuestion(id) !== undefined;

const REVIEW_BUTTON =
  "eg-press inline-flex min-h-[48px] items-center justify-center rounded-full border-2 border-garden-sun bg-garden-sun px-6 text-lg font-black text-garden-ink shadow-press-soft hover:brightness-95";

/**
 * Thẻ "Ôn tập hôm nay" ở trang chủ (run 2026-12-05-daily-review, T-15).
 * Sổ chỉ đọc sau mount (useReviewStore); trước đó thẻ giữ khung cùng chiều cao,
 * nên HTML server/client đầu giống nhau và bố cục không nhảy.
 */
export function ReviewTodayCard({ progress }: { progress: Pick<Progress, "bestByRound"> }) {
  const { ready, store, nowMs } = useReviewStore();
  const state = useMemo(
    () => (ready ? reviewCardState(store, progress, CARD_LESSONS, nowMs, hasQuestion) : null),
    [ready, store, progress, nowMs],
  );
  const streak = ready ? currentStreak(store, nowMs) : 0;
  const studiedToday = ready && store.streak.lastDay === dayKey(nowMs);

  return (
    <section
      aria-labelledby="review-h"
      className="eg-card flex min-h-[205px] flex-col gap-2 p-4 lg:min-h-[180px] lg:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="review-h" className="flex items-center gap-2 text-xl font-black text-garden-ink lg:text-2xl">
          <span aria-hidden>📖</span> {REVIEW_CARD_TITLE}
        </h2>
        {streak > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-garden-cream px-3 py-1 text-sm font-black text-garden-soil">
            <span aria-hidden>{STREAK_EMOJI}</span> {streakText(streak)}
          </span>
        )}
      </div>
      {streak > 0 && !studiedToday && (
        <p className="text-sm font-bold text-garden-soil">{STREAK_CONTINUE}</p>
      )}

      {state?.kind === "due" && (
        <>
          <p className="text-base font-bold text-garden-soil">{dueCountText(state.count)}</p>
          <div>
            <Link href={REVIEW_HREF} aria-label={reviewNowAria(state.count)} className={REVIEW_BUTTON}>
              {REVIEW_NOW}
            </Link>
          </div>
        </>
      )}

      {state?.kind === "done-today" && (
        <>
          <p className="text-base font-bold text-garden-soil">{REVIEW_DONE_TODAY}</p>
          {state.moreCount > 0 && (
            <div>
              <Link
                href={REVIEW_HREF}
                aria-label={reviewMoreAria(Math.min(5, state.moreCount))}
                className={REVIEW_BUTTON}
              >
                {REVIEW_MORE}
              </Link>
            </div>
          )}
        </>
      )}

      {state?.kind === "empty" && (
        <>
          <p className="text-base font-bold text-garden-soil">{REVIEW_EMPTY}</p>
          <div>
            <Link
              href={`/play/?round=${state.nextLesson.roundId}`}
              className="inline-flex min-h-[44px] items-center font-bold text-garden-deep underline underline-offset-4"
            >
              {studyLessonLink(state.nextLesson.unit)}
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
