"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { useProgress } from "@/components/useProgress";
import { computeBadges, leaderboardRows, lessonRoundId } from "@/lib/badges";
import { ROUNDS, LESSONS, getRound } from "@/data";
import { MAX_ROUND_SCORE } from "@/lib/engine";
import { Card } from "@/components/ui/Card";
import { Button, buttonClass } from "@/components/ui/Button";
import { MockExamBestList } from "@/components/MockExamBestList";
import { getLocalStorageSafe } from "@/lib/storage";
import {
  clearMockExamStore,
  loadMockExamStore,
  type MockExamResult,
} from "@/lib/mockExamStorage";
import { clearGamesStore } from "@/lib/games/storage";
import { clearPhonicsStore } from "@/lib/phonics/storage";
import { clearReviewStore } from "@/lib/review/storage";
import { CLEAR_DATA_DESCRIPTION, STORAGE_UNAVAILABLE } from "@/lib/review/labels";
import { useReviewStore } from "@/components/review/useReviewStore";
import { ReviewBookSection } from "@/components/review/ReviewBookSection";
import { StreakCalendar } from "@/components/review/StreakCalendar";

function formatTime(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function ProgressPage() {
  const { ready, progress, mode, message, clearAll } = useProgress();
  const [confirmStep, setConfirmStep] = useState(0);
  const review = useReviewStore();
  // TD-02: kết quả thi thử nằm ở khóa riêng; chỉ đọc sau mount (tránh hydration mismatch).
  const [mockBest, setMockBest] = useState<MockExamResult[] | null>(null);
  useEffect(() => {
    setMockBest(loadMockExamStore(getLocalStorageSafe()).data.best);
  }, []);

  const badges = computeBadges(progress);
  const rows = leaderboardRows(progress);
  const lessonRows = LESSONS.map((l) => {
    const best = progress.bestByRound[lessonRoundId(l)];
    const badge = badges.find((b) => b.id === `lesson-${l.unit}-done`);
    return { id: l.id, titleEn: l.titleEn, best, badge };
  });
  const unlocked = progress.unlockedRoundIds.length;

  function handleClear() {
    if (confirmStep === 0) {
      setConfirmStep(1);
      return;
    }
    clearAll();
    // Q2 (duyệt 29/11/2026): xóa cả kết quả đề thi thử.
    clearMockExamStore(getLocalStorageSafe());
    setMockBest([]);
    // S-3 (run 2026-12-02-game-corner): xóa cả kỷ lục Góc chơi.
    clearGamesStore(getLocalStorageSafe());
    // S-3 (run 2026-12-04-phonics-practice): xóa cả kết quả Luyện âm.
    clearPhonicsStore(getLocalStorageSafe());
    // S-6 (run 2026-12-05-daily-review): xóa cả sổ ôn tập và chuỗi ngày.
    clearReviewStore(getLocalStorageSafe());
    review.reload();
    setConfirmStep(0);
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pb-12 pt-5 sm:px-6">
      <PageHeader title="Tiến bộ" icon="⭐" />

      {!ready && (
        <p className="mt-2" aria-live="polite">
          Đang tải…
        </p>
      )}

      {(mode === "memory" || message) && (
        <Card className="mt-4 !border-garden-sun bg-garden-cream" role="status">
          <p className="text-base">
            {message ??
              "Đang dùng chế độ bộ nhớ tạm. Tiến bộ có thể không được giữ sau khi đóng tab."}
          </p>
        </Card>
      )}

      {review.ready && (review.mode === "memory" || review.message) && (
        <Card className="mt-4 !border-garden-sun bg-garden-cream" role="status">
          <p className="text-base">
            {review.mode === "memory" ? STORAGE_UNAVAILABLE : review.message}
          </p>
        </Card>
      )}

      <Card className="mt-4">
        <p className="text-xl font-black">Tổng quan (trên thiết bị này)</p>
        <ul className="mt-2 space-y-1 text-lg font-semibold">
          <li>Đã mở khóa: {unlocked}/{ROUNDS.length} vòng</li>
          <li>Số lượt đã chơi (gần đây): {progress.attempts.length}</li>
        </ul>
      </Card>

      <section aria-labelledby="badges-h" className="mt-6">
        <h2 id="badges-h" className="text-2xl font-black">
          Huy hiệu
        </h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {badges.map((b) => (
            <li key={b.id}>
              <Card className={b.earned ? "" : "opacity-70"}>
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-3xl ${
                      b.earned ? "bg-garden-sun" : "bg-garden-mint"
                    }`}
                    aria-hidden
                  >
                    {b.earned ? "🌸" : "🌱"}
                  </span>
                  <div>
                    <p className="font-bold">
                      {b.titleVi} {b.earned ? "" : "(chưa đạt)"}
                    </p>
                    <p className="text-sm text-garden-soil">
                      {b.descriptionVi}
                    </p>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="lessons-h" className="mt-6">
        <h2 id="lessons-h" className="text-2xl font-black">
          Bài học
        </h2>
        {lessonRows.length === 0 ? (
          <p className="mt-2 text-base">Chưa có bài học.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {lessonRows.map((r) => (
              <li key={r.id}>
                <Card>
                  <p lang="en" className="text-lg font-bold">
                    {r.titleEn}
                  </p>
                  <p className="text-base">
                    Điểm tốt nhất:{" "}
                    {r.best ? `${r.best.score}/${MAX_ROUND_SCORE}` : "Chưa làm"}
                  </p>
                  {r.badge && (
                    <p className="text-base text-garden-soil">
                      {r.badge.earned ? "🌸 " : "🌱 "}
                      {r.badge.titleVi} {r.badge.earned ? "" : "(chưa đạt)"}
                    </p>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="mock-h" className="mt-6">
        <h2 id="mock-h" className="text-2xl font-black">
          Đề thi thử
        </h2>
        <Card className="mt-3">
          <p className="text-lg font-bold">5 lần tốt nhất</p>
          {mockBest === null ? (
            <p className="mt-2 text-base" aria-live="polite">
              Đang tải…
            </p>
          ) : mockBest.length === 0 ? (
            <div className="mt-2">
              <p className="text-base">Bé chưa làm đề thi thử nào.</p>
              <Link href="/mock-exam/" className={buttonClass("secondary", "md", "mt-3")}>
                Làm đề thi thử
              </Link>
            </div>
          ) : (
            <MockExamBestList best={mockBest} showDate />
          )}
        </Card>
      </section>

      <section aria-labelledby="board-h" className="mt-6">
        <h2 id="board-h" className="text-2xl font-black">
          Bảng thành tích (Trên thiết bị này)
        </h2>
        {rows.length === 0 ? (
          <p className="mt-2 text-base">
            Chưa có điểm nào. Hãy thử một vòng luyện!
          </p>
        ) : (
          <table className="eg-card mt-3 w-full border-separate border-spacing-0 overflow-hidden text-left">
            <thead>
              <tr className="bg-garden-mint [&>th]:px-4">
                <th className="py-2">Vòng</th>
                <th className="py-2">Điểm tốt nhất</th>
                <th className="py-2">Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.roundId} className="[&>td]:border-t [&>td]:border-garden-line [&>td]:px-4">
                  <td className="py-2">
                    {getRound(r.roundId)?.titleVi ?? r.roundId}
                  </td>
                  <td className="py-2">
                    {r.score}/{MAX_ROUND_SCORE}
                  </td>
                  <td className="py-2">{formatTime(r.timeMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {review.ready && (
        <>
          <ReviewBookSection store={review.store} />
          <StreakCalendar store={review.store} nowMs={review.nowMs} />
        </>
      )}

      <section aria-labelledby="reset-h" className="mt-8">
        <h2 id="reset-h" className="text-2xl font-black">
          Dành cho phụ huynh: xóa dữ liệu
        </h2>
        <Card className="mt-3 bg-[#f7fafc]">
          <p className="text-base">
            {CLEAR_DATA_DESCRIPTION}
            {" "}
            Không thể hoàn tác.
          </p>
          <div className="mt-3 flex items-center gap-3">
            <Button
              variant={confirmStep === 1 ? "primary" : "secondary"}
              onClick={handleClear}
            >
              {confirmStep === 0
                ? "Xóa dữ liệu…"
                : "Bấm lần nữa để xác nhận xóa"}
            </Button>
            {confirmStep === 1 && (
              <Button variant="ghost" onClick={() => setConfirmStep(0)}>
                Hủy
              </Button>
            )}
          </div>
        </Card>
      </section>

      <footer className="mt-10 border-t border-garden-line pt-4 text-sm text-garden-soil">
        English Garden là sản phẩm luyện tập độc lập, nội dung và hình ảnh tự
        sáng tác. Không liên kết, không phải bản sao và không được tài trợ bởi
        IOE. Mọi dữ liệu chỉ lưu trên thiết bị này.
      </footer>
    </main>
  );
}
