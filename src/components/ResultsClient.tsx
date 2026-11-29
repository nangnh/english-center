"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useProgress } from "@/components/useProgress";
import { getQuestion } from "@/data";
import { totalScore, MAX_ROUND_SCORE, isPass } from "@/lib/engine";
import { nextRoundIdOf } from "@/lib/session";
import { Card } from "@/components/ui/Card";
import { Button, buttonClass } from "@/components/ui/Button";
import { Mascot } from "@/components/Mascot";
import { enLang } from "@/lib/keyword";

function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m} phút ${s} giây`;
}

export function ResultsClient({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const { ready, progress } = useProgress();

  if (!ready) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-8" aria-live="polite">
        <p>Đang tải kết quả…</p>
      </main>
    );
  }

  const attempt = progress.attempts.find((a) => a.id === attemptId);
  if (!attempt) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-8">
        <Card>
          <p className="text-lg">Không tìm thấy kết quả này.</p>
          <Button className="mt-4" onClick={() => router.push("/")}>
            Về trang chủ
          </Button>
        </Card>
      </main>
    );
  }

  const score = totalScore(attempt);
  const correctCount = Object.values(attempt.evaluationsById).filter(
    (e) => e.correct
  ).length;
  const total = attempt.questionIds.length;
  const durationMs =
    (attempt.endedAtMs ?? attempt.startedAtMs) - attempt.startedAtMs;
  const passed = isPass(attempt);
  const nextId = attempt.roundId ? nextRoundIdOf(attempt.roundId) : undefined;

  const retryHref =
    attempt.mode === "round"
      ? `/play/?round=${attempt.roundId}`
      : attempt.topic
      ? `/play/?round=quick-${attempt.topic}`
      : "/topics";

  return (
    <main className="mx-auto max-w-2xl px-4 pb-12 pt-6">
      <Card className="flex flex-col items-center p-7 text-center">
        <span className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-garden-line bg-garden-mint">
          <Mascot className="h-20 w-20" />
        </span>
        <h1 className="mt-4 text-3xl font-black text-garden-deep">
          {attempt.mode === "round" ? "Kết quả vòng" : "Kết quả luyện nhanh"}
        </h1>
        <p className="mt-3 text-6xl font-black text-garden-ink">
          {score}
          {attempt.mode === "round" && (
            <span className="text-2xl text-garden-soil">/{MAX_ROUND_SCORE}</span>
          )}
        </p>
        <p className="mt-2 text-lg font-bold text-garden-soil">
          Đúng {correctCount}/{total} câu · {formatDuration(durationMs)}
        </p>
        {attempt.mode === "round" && (
          <p
            className={`mt-3 rounded-full px-4 py-1.5 text-lg font-black ${
              passed
                ? "bg-garden-mint text-garden-deep"
                : "bg-garden-cream text-garden-ink"
            }`}
            aria-live="polite"
          >
            {passed
              ? nextId
                ? "Tuyệt vời! Bạn đã mở khóa vòng tiếp theo 🎉"
                : "Tuyệt vời! Bạn đã hoàn thành vòng cuối 🌟"
              : "Chưa đạt 150 điểm. Luyện lại để mở vòng sau nhé!"}
          </p>
        )}

        <div className="mt-6 flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
          {attempt.mode === "round" && passed && nextId ? (
            <>
              <Link href={`/play/?round=${nextId}`} className={buttonClass("primary", "lg")}>
                Vòng tiếp theo →
              </Link>
              <Link href={retryHref} className={buttonClass("sun", "lg")}>
                Luyện lại
              </Link>
            </>
          ) : (
            <Link href={retryHref} className={buttonClass("primary", "lg")}>
              Luyện lại
            </Link>
          )}
          <Link href="/progress" className={buttonClass("secondary", "lg")}>
            Xem tiến bộ
          </Link>
          <Link href="/" className={buttonClass("ghost", "lg")}>
            Trang chủ
          </Link>
        </div>
      </Card>

      <h2 className="mt-8 text-2xl font-black">Xem lại từng câu</h2>
      <ol className="mt-3 space-y-3">
        {attempt.questionIds.map((qid, i) => {
          const q = getQuestion(qid);
          const evalRes = attempt.evaluationsById[qid];
          if (!q) return null;
          const answered = Boolean(evalRes);
          const correct = evalRes?.correct ?? false;
          return (
            <li key={qid}>
              <Card
                className={`!rounded-3xl !p-4 ${
                  correct ? "!border-garden-grass/60" : "!border-garden-sun bg-garden-cream"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-black">Câu {i + 1}</span>
                  <span
                    className={`rounded-full px-3 py-0.5 text-sm font-black ${
                      correct ? "bg-garden-mint text-garden-deep" : "bg-white text-garden-ink"
                    }`}
                  >
                    {!answered ? "Bỏ trống" : correct ? "Đúng ✅" : "Xem lại 🌼"}
                  </span>
                </div>
                <p className="mt-1 text-base" lang={enLang(q.promptEn)}>
                  {q.promptEn ?? q.promptVi}
                </p>
                <p className="mt-1 text-base text-garden-soil" lang={enLang(q.explanationEn)}>
                  {q.explanationEn ?? q.explanationVi}
                </p>
              </Card>
            </li>
          );
        })}
      </ol>
    </main>
  );
}
