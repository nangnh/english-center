"use client";
import type { MockExamSummary } from "@/lib/mockExam";
import type { MockExamResult as StoredResult } from "@/lib/mockExamStorage";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Mascot } from "@/components/Mascot";
import { formatClock } from "@/components/TimerRing";

interface MockExamResultProps {
  summary: MockExamSummary;
  previousBestScore: number | null;
  isNewBest: boolean;
  best: StoredResult[];
  encouragement: string;
  saved: boolean;
  onRetry: () => void;
  onExit: () => void;
}

function Bar({ value, max, className }: { value: number; max: number; className: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="h-4 w-full overflow-hidden rounded-full bg-garden-mint" aria-hidden>
      <div className={`h-full rounded-full ${className}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function MockExamResult({
  summary,
  previousBestScore,
  isNewBest,
  best,
  encouragement,
  saved,
  onRetry,
  onExit,
}: MockExamResultProps) {
  const timeout = summary.submitReason === "timeout";
  const max = summary.maxScore;
  const pct = summary.totalQuestions > 0 ? Math.round((summary.correct / summary.totalQuestions) * 100) : 0;
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <Card className="text-center">
        <Mascot className="mx-auto h-28 w-28" />
        <p className="mx-auto mt-2 inline-flex min-h-[32px] items-center rounded-full bg-garden-mint px-3 text-sm font-extrabold text-garden-deep">
          {timeout ? "Hết giờ làm bài" : "Đã nộp bài"}
        </p>
        <h1 className="mt-2 text-3xl font-black text-garden-ink" lang="en">
          {timeout ? "Time's up! " : ""}{encouragement}
        </h1>
        {isNewBest && summary.score > 0 && (
          <p className="mt-2 text-lg font-extrabold text-garden-deep">🌟 Điểm cao nhất của bé!</p>
        )}
      </Card>

      <Card className="mt-4" aria-labelledby="mock-result-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="mock-result-title" className="text-xl font-black text-garden-ink">
            🏆 Kết quả của bé
          </h2>
          <span className="rounded-full bg-garden-cream px-3 py-1 text-sm font-extrabold text-garden-ink">
            {pct}% câu đúng
          </span>
        </div>

        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-black text-garden-ink">● Lần này</span>
            <span className="text-2xl font-black text-garden-deep">
              {summary.score}/{max} điểm
            </span>
          </div>
          <Bar value={summary.score} max={max} className="bg-garden-deep" />
          <p className="mt-1 text-sm font-semibold text-garden-soil">
            Đúng {summary.correct}/{summary.totalQuestions} câu · Đã làm {summary.answered} câu · Thời gian{" "}
            {formatClock(summary.timeMs / 1000)}
          </p>
        </div>

        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-black text-garden-ink">● Tốt nhất trước đó</span>
            <span className="text-2xl font-black text-garden-amber">
              {previousBestScore === null ? "Chưa có" : `${previousBestScore}/${max} điểm`}
            </span>
          </div>
          <Bar value={previousBestScore ?? 0} max={max} className="bg-garden-sun" />
        </div>

        <p className="mt-4 rounded-xl bg-garden-mint/60 px-3 py-2 text-center font-bold text-garden-ink">
          📱 Bảng điểm chỉ lưu trên thiết bị này
          {!saved && " (chưa lưu được kết quả lần này)"}
        </p>
      </Card>

      <Card className="mt-4">
        <h2 className="text-xl font-black text-garden-ink">5 lần tốt nhất</h2>
        {best.length === 0 ? (
          <p className="mt-2 font-semibold text-garden-soil">Chưa có kết quả được lưu.</p>
        ) : (
          <ol className="mt-3 space-y-2">
            {best.map((r, i) => (
              <li
                key={r.id}
                className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border-2 border-garden-line bg-white px-3 py-1.5 font-bold text-garden-ink"
              >
                <span>
                  {i + 1}. {r.score}/{r.maxScore} điểm
                </span>
                <span className="text-sm text-garden-soil">{formatClock(r.timeMs / 1000)}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <div className="mt-6 flex flex-col gap-3">
        <Button size="lg" onClick={onRetry} className="w-full">
          ↺ Làm lại
        </Button>
        <Button variant="secondary" onClick={onExit} className="w-full">
          Về trang chủ
        </Button>
      </div>
    </main>
  );
}
