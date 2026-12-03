"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { GameId } from "@/types/games";
import { PageHeader } from "@/components/PageHeader";
import { SoundToggle } from "@/components/SoundToggle";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { getLocalStorageSafe } from "@/lib/storage";
import { bestStarsForGame, loadGamesStore, type GamesLoadResult } from "@/lib/games/storage";
import { GAME_CATALOG, gamePlayHref } from "@/lib/games/catalog";
import { GAME_CONTROLS_VI, GAME_KIND_LABELS_VI } from "@/lib/games/strings";
import { GameRoad } from "./GameRoad";
import { GameSheet } from "./GameSheet";
import { RaceKart } from "./RaceKart";

// Sao chưa đạt: xám đậm, tương phản ≥3:1 trên nền trắng/mint (DA-04).
function StationStars({ count }: { count: 0 | 1 | 2 | 3 }) {
  return (
    <span aria-hidden className="text-lg tracking-wide">
      {[1, 2, 3].map((n) => (
        <span key={n} className={n <= count ? "text-garden-amber" : "text-[#7b8a82]"}>
          ★
        </span>
      ))}
    </span>
  );
}

// Hub Góc chơi: thẻ "Hôm nay chơi gì?", đường đua 4 trạm, bottom sheet chọn bài.
export function GamesHubClient() {
  const router = useRouter();
  // Đọc kỷ lục chỉ sau mount (tránh lệch hydration).
  const [loaded, setLoaded] = useState<GamesLoadResult | null>(null);
  const [openGame, setOpenGame] = useState<GameId | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setLoaded(loadGamesStore(getLocalStorageSafe()));
  }, []);

  function openSheet(game: GameId, el: HTMLButtonElement) {
    triggerRef.current = el;
    setOpenGame(game);
  }

  function closeSheet() {
    setOpenGame(null);
    // Trả focus về trạm đã mở sheet.
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function playRandom() {
    const pick = GAME_CATALOG[Math.floor(Math.random() * GAME_CATALOG.length)];
    router.push(gamePlayHref(pick.id, "mix"));
  }

  const store = loaded?.store ?? null;

  return (
    <main className="mx-auto max-w-3xl px-4 pb-12 pt-5 sm:px-6">
      <PageHeader title={GAME_CONTROLS_VI.hubTitle} icon="🎮" actions={<SoundToggle />} />

      {loaded?.message && (
        <Card className="mt-2 !border-garden-sun bg-garden-cream" role="status">
          <p className="text-base">{loaded.message}</p>
        </Card>
      )}

      <Card className="mt-4 text-center">
        <h2 className="text-2xl font-black text-garden-ink">{GAME_CONTROLS_VI.hubQuestion}</h2>
        <Button variant="sun" size="lg" className="mt-4 w-full whitespace-nowrap !px-4 sm:w-auto sm:!px-8" onClick={playRandom}>
          <span aria-hidden>🎲</span> {GAME_CONTROLS_VI.randomPlay}
        </Button>
      </Card>

      <section aria-labelledby="road-h" className="relative mt-6">
        <h2 id="road-h" className="sr-only">
          Chọn trò chơi
        </h2>
        <GameRoad className="pointer-events-none absolute inset-0 h-full w-full" />
        <ol className="relative flex flex-col gap-8 py-6">
          {GAME_CATALOG.map((g, i) => {
            const stars = store ? bestStarsForGame(store, g.id) : 0;
            const right = i % 2 === 1;
            return (
              <li key={g.id} className={`flex ${right ? "justify-end" : "justify-start"}`}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={openGame === g.id}
                  onClick={(e) => openSheet(g.id, e.currentTarget)}
                  className="eg-press eg-card flex min-h-[88px] w-[85%] items-center gap-3 p-4 text-left hover:bg-garden-mint sm:w-[60%]"
                >
                  <span
                    aria-hidden
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-garden-meadow text-3xl"
                  >
                    {g.icon}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="text-sm font-bold text-garden-soil">
                      {GAME_KIND_LABELS_VI[g.kind]}
                    </span>
                    <span lang="en" className="text-xl font-black text-garden-ink">
                      {g.nameEn}
                    </span>
                    <StationStars count={stars} />
                    <span className="sr-only">
                      {store ? `Sao tốt nhất: ${stars} trên 3` : "Đang tải kỷ lục"}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="relative flex justify-center">
          <RaceKart className="h-16 w-20" />
        </div>
      </section>

      {openGame && <GameSheet game={openGame} store={store} onClose={closeSheet} />}
    </main>
  );
}
