"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { GamePlayClient } from "@/components/games/GamePlayClient";

function GameParamBridge() {
  const searchParams = useSearchParams();
  const game = searchParams.get("game") ?? "";
  const lesson = searchParams.get("lesson") ?? "";
  // key: đổi tham số (vd Chơi ngẫu nhiên lần nữa) thì dựng lại màn chơi từ đầu.
  return <GamePlayClient key={`${game}|${lesson}`} gameParam={game} lessonParam={lesson} />;
}

export default function GamePlayPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-2xl px-4 py-8" aria-live="polite">
          <p>Đang chuẩn bị trò chơi…</p>
        </main>
      }
    >
      <GameParamBridge />
    </Suspense>
  );
}
