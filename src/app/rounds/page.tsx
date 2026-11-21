"use client";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { useProgress } from "@/components/useProgress";
import { ROUNDS } from "@/data";
import { computeHomeState, type RoundNode } from "@/lib/home";
import { PASS_SCORE, MAX_ROUND_SCORE } from "@/lib/engine";

export default function RoundsPage() {
  const { ready, progress } = useProgress();
  const { nodes } = computeHomeState(progress, ROUNDS);

  return (
    <main className="mx-auto max-w-3xl px-4 pb-12 pt-5 sm:px-6">
      <PageHeader
        title="Vòng luyện"
        icon="🏆"
        subtitle={`Mỗi vòng có 20 câu trong 30 phút. Đạt ${PASS_SCORE}/${MAX_ROUND_SCORE} điểm để mở vòng tiếp theo.`}
      />

      <ul className="grid gap-4 sm:grid-cols-2">
        {nodes.map((n) => (
          <li key={n.id}>
            {n.state === "locked" ? (
              <div
                aria-disabled
                className="flex min-h-[96px] items-center gap-4 rounded-3xl border-2 border-garden-line bg-white/70 p-5"
              >
                <RoundBody n={n} />
              </div>
            ) : (
              <Link
                href={`/play/?round=${n.id}`}
                aria-label={`${n.title}${
                  n.bestScore !== undefined ? `, điểm tốt nhất ${n.bestScore}` : ""
                }`}
                className={`eg-press flex min-h-[96px] items-center gap-4 rounded-3xl border-2 bg-white p-5 shadow-press-soft hover:bg-garden-mint ${
                  n.state === "current" ? "border-garden-sun" : "border-garden-line"
                }`}
              >
                <RoundBody n={n} />
              </Link>
            )}
          </li>
        ))}
      </ul>

      {!ready && (
        <p className="mt-4 text-sm text-garden-soil" aria-live="polite">
          Đang tải tiến bộ…
        </p>
      )}
    </main>
  );
}

function RoundBody({ n }: { n: RoundNode }) {
  const circle =
    n.state === "done"
      ? "bg-garden-grass text-white"
      : n.state === "current"
      ? "bg-garden-sun text-garden-ink"
      : n.state === "open"
      ? "bg-garden-mint text-garden-deep"
      : "bg-[#d5dde3] text-[#4f5b66]";
  const status =
    n.state === "locked"
      ? "Chưa mở khóa"
      : n.bestScore !== undefined
      ? `Điểm tốt nhất: ${n.bestScore}/${MAX_ROUND_SCORE}`
      : "Chưa làm lần nào";
  return (
    <>
      <span
        aria-hidden
        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-2xl font-black ${circle}`}
      >
        {n.state === "locked" ? "🔒" : n.number}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-xl font-black text-garden-ink">{n.title}</span>
        <span className="text-base font-bold text-garden-soil">{status}</span>
      </span>
      {n.state === "done" && (
        <span className="rounded-full bg-garden-mint px-3 py-1 text-sm font-black text-garden-deep">
          ✓ Đã xong
        </span>
      )}
      {n.state === "current" && (
        <span className="rounded-full bg-garden-sun px-3 py-1 text-sm font-black text-garden-ink">
          Đang học
        </span>
      )}
    </>
  );
}
