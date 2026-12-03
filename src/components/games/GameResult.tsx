"use client";
// Màn kết thúc lượt: "Time's up!", điểm, số đúng, sao 1–3, "New record!" khi có,
// nút "Chơi lại" lớn nhất (focus sẵn) và link "Về Góc chơi".
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { buttonClass } from "@/components/ui/Button";
import { GAME_CONTROLS_VI, GAME_LINES_EN } from "@/lib/games/strings";

interface GameResultProps {
  score: number;
  correct: number;
  stars: 1 | 2 | 3;
  newRecord: boolean;
  onPlayAgain: () => void;
  hubHref?: string;
  reducedMotion?: boolean;
  className?: string;
}

export function GameResult({
  score,
  correct,
  stars,
  newRecord,
  onPlayAgain,
  hubHref = "/games/",
  reducedMotion = true,
  className = "",
}: GameResultProps) {
  const againRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  useEffect(() => {
    againRef.current?.focus();
  }, []);

  return (
    <section
      aria-labelledby={titleId}
      className={`eg-card flex w-full flex-col items-center gap-3 p-4 text-center sm:p-6 ${className}`}
    >
      <h2 id={titleId} lang="en" className="text-3xl font-black text-garden-deep">
        {GAME_LINES_EN.timesUp}
      </h2>
      <p className="flex gap-1 text-4xl" role="img" aria-label={`${stars}/3 sao`}>
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            aria-hidden="true"
            className={`${n <= stars ? "" : "opacity-25 grayscale"} ${
              !reducedMotion && n <= stars ? "eg-game-burst" : ""
            }`}
            style={!reducedMotion && n <= stars ? { animationDelay: `${(n - 1) * 0.15}s` } : undefined}
          >
            ⭐
          </span>
        ))}
      </p>
      <dl className="grid w-full max-w-xs grid-cols-2 gap-2">
        <div className="rounded-bubble bg-garden-cream px-3 py-2">
          <dt className="text-sm font-bold text-garden-soil">Điểm</dt>
          <dd className="text-3xl font-black tabular-nums text-garden-ink">{score}</dd>
        </div>
        <div className="rounded-bubble bg-garden-mint px-3 py-2">
          <dt className="text-sm font-bold text-garden-soil">Đúng</dt>
          <dd className="text-3xl font-black tabular-nums text-garden-ink">{correct}</dd>
        </div>
      </dl>
      {newRecord && (
        <p
          lang="en"
          role="status"
          className={`rounded-full bg-garden-sun px-4 py-1 text-xl font-black text-garden-ink ${
            reducedMotion ? "" : "eg-game-pop"
          }`}
        >
          <span aria-hidden="true">🏆 </span>
          {GAME_LINES_EN.newRecord}
        </p>
      )}
      <div className="flex w-full max-w-xs flex-col gap-2">
        <button
          ref={againRef}
          type="button"
          onClick={onPlayAgain}
          className={buttonClass("primary", "lg", "w-full text-2xl")}
        >
          {GAME_CONTROLS_VI.playAgain}
        </button>
        <Link href={hubHref} className={buttonClass("secondary", "md", "w-full")}>
          {GAME_CONTROLS_VI.backToHub}
        </Link>
      </div>
    </section>
  );
}
