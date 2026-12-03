"use client";
// Màn chơi Góc chơi (REQ-5..11, 14, 15, 17): đếm ngược 3-2-1 → chơi 60 giây → kết thúc.
// - Tham số sai → thông báo tiếng Việt + link về /games/.
// - Trò câu: câu nguồn đã duyệt từ sentenceSources (GATE-CONTENT C-1…C-5b), chỉ bài hợp lệ.
// - Tạm dừng (pause 'user'), tab ẩn (useGameClock), đang phát (useGameAudio) đều dừng giờ.
//   Lúc đang đọc, bàn Lật thẻ và Nghe và tìm bị khóa (CR-01) để giờ đứng không thành giờ chơi thêm.
// - Hết giờ → lưu kỷ lục (storage.ts, khóa riêng), màn kết thúc; "Chơi lại" cùng trò + cùng bài.
// - Bố cục không cuộn (architecture.no_scroll): h-[100dvh], flex, vùng chơi co theo màn hình.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameId, GameRunState, GameWord, LessonSelection } from "@/types/games";
import { isGameId, isLessonSelection } from "@/types/games";
import { SoundToggle } from "@/components/SoundToggle";
import { useSettings } from "@/components/useSettings";
import { useProgress } from "@/components/useProgress";
import { buttonClass } from "@/components/ui/Button";
import { getLocalStorageSafe } from "@/lib/storage";
import { getGameEntry, isLessonEligible, lessonsFor } from "@/lib/games/catalog";
import { poolOf, resolveSelection } from "@/lib/games/lessonPool";
import { TRACK_NODES } from "@/lib/games/rules";
import { applyAnswer, createRunState, starsFor } from "@/lib/games/scoring";
import { sourcesFor, type BuiltSentenceSource } from "@/lib/games/sentenceSources";
import { saveGameResult } from "@/lib/games/storage";
import { GAME_CONTROLS_VI, GAME_NAMES_EN, GAME_PROMPTS_EN } from "@/lib/games/strings";
import { ComboBadge } from "./ComboBadge";
import { CountdownOverlay } from "./CountdownOverlay";
import { GameClock } from "./GameClock";
import { GameResult } from "./GameResult";
import { ListenFindBoard } from "./ListenFindBoard";
import { MissingWordBoard } from "./MissingWordBoard";
import { PairsBoard } from "./PairsBoard";
import { PauseOverlay } from "./PauseOverlay";
import { QuickSentencesBoard } from "./QuickSentencesBoard";
import { RaceStrip } from "./RaceStrip";
import { useGameAudio } from "./useGameAudio";
import { useGameClock } from "./useGameClock";
import { useReducedMotion } from "./useReducedMotion";

const HUB_HREF = "/games/";
/** "Go!" hiện ngắn sau nhịp 1. */
const GO_SHOW_MS = 700;

interface GamePlayClientProps {
  gameParam: string;
  lessonParam: string;
}

type Parsed =
  | { ok: true; game: GameId; selection: LessonSelection }
  | { ok: false };

function parseParams(gameParam: string, lessonParam: string): Parsed {
  if (!isGameId(gameParam) || !isLessonSelection(lessonParam)) return { ok: false };
  if (lessonParam !== "mix" && !lessonsFor(gameParam).some((o) => o.id === lessonParam)) {
    return { ok: false };
  }
  return { ok: true, game: gameParam, selection: lessonParam };
}

/** Khung chung: một màn hình, không cuộn trang. */
function Screen({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex h-[100dvh] w-full max-w-5xl flex-col gap-2 overflow-hidden px-3 py-2 sm:gap-3 sm:px-5 sm:py-3">
      {children}
    </main>
  );
}

function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <Screen>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <section className="eg-card flex w-full max-w-md flex-col items-center gap-4 p-6 text-center" role="status">
          <h1 className="text-2xl font-black text-garden-ink">{title}</h1>
          {children}
          <Link href={HUB_HREF} className={buttonClass("primary", "lg")}>
            <span aria-hidden="true">←</span> {GAME_CONTROLS_VI.backToHub}
          </Link>
        </section>
      </div>
    </Screen>
  );
}

export function GamePlayClient({ gameParam, lessonParam }: GamePlayClientProps) {
  const parsed = useMemo(() => parseParams(gameParam, lessonParam), [gameParam, lessonParam]);

  if (!parsed.ok) {
    return (
      <Notice title={GAME_CONTROLS_VI.invalidParams}>
        <p className="text-lg text-garden-soil">Bé quay lại Góc chơi để chọn trò nhé.</p>
      </Notice>
    );
  }
  return <GameRun game={parsed.game} selection={parsed.selection} />;
}

function newSeed(game: GameId, selection: LessonSelection, attempt: number): string {
  return `${game}:${selection}:${attempt}:${Math.floor(Math.random() * 1e9)}`;
}

function hasUserActivation(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  // Trình duyệt không hỗ trợ API: coi như đã có thao tác (vào từ nút Bắt đầu ở Góc chơi).
  return ua ? ua.hasBeenActive : true;
}

interface EndState {
  score: number;
  correct: number;
  stars: 1 | 2 | 3;
  newRecord: boolean;
}

const isSentenceGame = (game: GameId) => game === "quick-sentences" || game === "missing-word";

function GameRun({ game, selection }: { game: GameId; selection: LessonSelection }) {
  const reducedMotion = useReducedMotion();
  const { soundOn, toggleSound, ready: settingsReady } = useSettings();
  const { ready: progressReady, progress } = useProgress();
  const clock = useGameClock();
  const { snapshot, start, pause, resume, getPlayElapsedMs } = clock;
  const audio = useGameAudio({ pause, resume, soundOn });
  const { stop: stopAudio, play: playAudio, feedback } = audio;

  const [attempt, setAttempt] = useState(0);
  const [seed, setSeed] = useState<string | null>(null);
  const [run, setRun] = useState<GameRunState>(() => createRunState());
  const runRef = useRef(run);
  const [needsStart, setNeedsStart] = useState(false);
  const [showGo, setShowGo] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [end, setEnd] = useState<EndState | null>(null);
  /** Mốc tính tốc độ cho Lật thẻ: lúc Go! hoặc lần khớp trước. Giờ chơi đứng lúc đọc từ
   *  (pause 'audio') và bàn bị khóa, nên tốc độ thực chất tính từ lúc đọc xong. */
  const pairsMarkRef = useRef(0);

  // Bài dùng cho lượt: Trộn = bài đã học hợp lệ cho trò; chưa có thì bài hợp lệ đầu tiên.
  const lessonIds = useMemo(() => {
    if (!progressReady) return [];
    return resolveSelection(selection, progress, game, {
      eligible: (id) => isLessonEligible(game, id),
    });
  }, [progressReady, progress, selection, game]);
  const pool: GameWord[] = useMemo(
    () => (isSentenceGame(game) ? [] : poolOf(lessonIds)),
    [game, lessonIds]
  );
  const sentences: BuiltSentenceSource[] = useMemo(
    () => (isSentenceGame(game) ? sourcesFor(game, lessonIds) : []),
    [game, lessonIds]
  );
  /** Số mục chơi được (từ cho trò từ, câu cho trò câu). */
  const contentCount = isSentenceGame(game) ? sentences.length : pool.length;

  const beginRun = useCallback(
    (nextAttempt: number) => {
      const fresh = createRunState();
      runRef.current = fresh;
      setRun(fresh);
      setEnd(null);
      setUserPaused(false);
      pairsMarkRef.current = 0;
      setSeed(newSeed(game, selection, nextAttempt));
      setAttempt(nextAttempt);
      setNeedsStart(false);
      start();
    },
    [game, selection, start]
  );

  // Sau mount: vào từ nút Bắt đầu (đã có thao tác) thì đếm ngược ngay; mở thẳng link thì
  // cần một chạm "Bắt đầu" để trình duyệt cho phát tiếng.
  const startedRef = useRef(false);
  useEffect(() => {
    if (!progressReady || !settingsReady || startedRef.current || contentCount === 0) return;
    startedRef.current = true;
    if (hasUserActivation()) beginRun(0);
    else setNeedsStart(true);
  }, [progressReady, settingsReady, contentCount, beginRun]);

  // "Go!" ngắn khi chuyển countdown → running.
  const prevPhase = useRef(snapshot.phase);
  useEffect(() => {
    const was = prevPhase.current;
    prevPhase.current = snapshot.phase;
    if (was === "countdown" && snapshot.phase === "running") {
      setShowGo(true);
      pairsMarkRef.current = getPlayElapsedMs();
      const id = window.setTimeout(() => setShowGo(false), GO_SHOW_MS);
      return () => window.clearTimeout(id);
    }
  }, [snapshot.phase, getPlayElapsedMs]);

  // Hết giờ → dừng tiếng, lưu kết quả đúng một lần cho mỗi lượt.
  const savedAttemptRef = useRef<number | null>(null);
  useEffect(() => {
    if (snapshot.phase !== "ended" || savedAttemptRef.current === attempt) return;
    savedAttemptRef.current = attempt;
    stopAudio();
    setShowGo(false);
    const r = runRef.current;
    const saved = saveGameResult(getLocalStorageSafe(), {
      game,
      selection,
      score: r.score,
      correct: r.correctCount,
      achievedAtMs: Date.now(),
    });
    setEnd({
      score: r.score,
      correct: r.correctCount,
      stars: starsFor(game, r.correctCount),
      newRecord: saved.isNewRecord,
    });
  }, [snapshot.phase, attempt, game, selection, stopAudio]);

  const answer = useCallback(
    (correct: boolean, responseMs: number) => {
      const out = applyAnswer(runRef.current, { correct, responseMs });
      runRef.current = out.state;
      setRun(out.state);
      feedback(correct);
    },
    [feedback]
  );

  const onPairsAnswer = useCallback(
    (correct: boolean) => {
      const nowMs = getPlayElapsedMs();
      answer(correct, correct ? nowMs - pairsMarkRef.current : Number.NaN);
      if (correct) pairsMarkRef.current = nowMs;
    },
    [answer, getPlayElapsedMs]
  );

  const onMatch = useCallback(
    (word: GameWord) => {
      if (soundOn) void playAudio(word.en);
    },
    [soundOn, playAudio]
  );

  /** CR-05: đóng lớp phủ (Tiếp tục/Esc) thì trả focus về nút ⏸ sau khi nút bật lại,
   *  không để focus rơi về <body>. */
  const pauseButtonRef = useRef<HTMLButtonElement>(null);
  const refocusPauseRef = useRef(false);
  const doPause = useCallback(() => {
    pause("user");
    setUserPaused(true);
  }, [pause]);
  const doResume = useCallback(() => {
    resume("user");
    refocusPauseRef.current = true;
    setUserPaused(false);
  }, [resume]);
  useEffect(() => {
    if (userPaused || !refocusPauseRef.current) return;
    refocusPauseRef.current = false;
    const btn = pauseButtonRef.current;
    if (btn && !btn.disabled) btn.focus();
  }, [userPaused]);

  const phase = snapshot.phase;
  const running = phase === "running";
  const blocked = snapshot.pauseReasons.includes("user") || snapshot.pauseReasons.includes("hidden");
  const active = running && !blocked;
  const canPause = (phase === "countdown" || running) && !userPaused;
  const name = GAME_NAMES_EN[game];
  const loading = !progressReady || !settingsReady;

  if (!loading && contentCount === 0) {
    return <Notice title={GAME_CONTROLS_VI.invalidParams} />;
  }

  return (
    <Screen>
      {/* Thanh trên gọn */}
      <header className="flex shrink-0 items-center gap-2">
        <Link
          href={HUB_HREF}
          aria-label={GAME_CONTROLS_VI.backToHub}
          title={GAME_CONTROLS_VI.backToHub}
          className="eg-press flex h-12 shrink-0 items-center justify-center gap-1 rounded-full border-2 border-garden-line bg-white px-3 text-xl font-black text-garden-deep shadow-press-soft hover:bg-garden-mint"
        >
          <span aria-hidden="true">←</span>
          <span aria-hidden="true" className="hidden text-base sm:inline">
            {GAME_CONTROLS_VI.backToHub}
          </span>
        </Link>
        {/* Màn hẹp: bỏ icon trang trí, cho tối đa 2 dòng để tên trò không bị cắt (DA-02). */}
        <h1
          lang="en"
          className="line-clamp-2 min-w-0 flex-1 break-words text-center text-base font-black leading-tight text-garden-ink sm:text-2xl"
        >
          <span aria-hidden="true" className="hidden sm:inline">
            {getGameEntry(game).icon}{" "}
          </span>
          {name}
        </h1>
        <button
          ref={pauseButtonRef}
          type="button"
          onClick={doPause}
          disabled={!canPause}
          aria-label={GAME_CONTROLS_VI.pause}
          title={GAME_CONTROLS_VI.pause}
          className="eg-press flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-garden-sun bg-white text-xl font-black text-garden-amber shadow-press-sun disabled:opacity-40"
        >
          <span aria-hidden="true">⏸</span>
        </button>
        <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-2 sm:gap-3 lg:flex-row">
        {/* Thẻ trạng thái: vòng giờ, điểm, combo, dải đua */}
        <section
          aria-label="Trạng thái lượt chơi"
          className="eg-card flex shrink-0 flex-col gap-1 px-3 py-2 sm:px-4 lg:w-72 lg:justify-center lg:gap-4 lg:py-5"
        >
          <div className="flex items-center gap-2 sm:gap-3 lg:flex-col lg:gap-4">
            <GameClock
              remainingSeconds={snapshot.remainingSeconds}
              isLow={snapshot.isLow}
              reducedMotion={reducedMotion}
              className="lg:scale-125"
            />
            <p className="flex items-center gap-1 rounded-full bg-garden-cream px-3 py-1.5 text-xl font-black tabular-nums text-garden-ink shadow-press-sun">
              <span aria-hidden="true">⭐</span>
              <span className="sr-only">Điểm: </span>
              {run.score}
            </p>
            <ComboBadge multiplier={run.multiplier} reducedMotion={reducedMotion} className="ml-auto lg:ml-0" />
          </div>
          <RaceStrip correctCount={run.correctCount} totalNodes={TRACK_NODES[game]} reducedMotion={reducedMotion} />
        </section>

        {/* Thẻ chơi: đề một dòng + bàn chơi co theo màn hình */}
        <section
          aria-label={name}
          className="eg-card relative flex min-h-0 flex-1 flex-col gap-2 p-2 sm:gap-3 sm:p-4"
        >
          {end ? (
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <GameResult
                score={end.score}
                correct={end.correct}
                stars={end.stars}
                newRecord={end.newRecord}
                onPlayAgain={() => beginRun(attempt + 1)}
                hubHref={HUB_HREF}
                reducedMotion={reducedMotion}
                className="max-w-md !border-0 !shadow-none"
              />
            </div>
          ) : (
            <>
              <p lang="en" className="shrink-0 truncate text-center text-lg font-extrabold text-garden-deep sm:text-xl">
                {GAME_PROMPTS_EN[game]}
              </p>
              <div className="min-h-0 flex-1">
                {seed && pool.length > 0 && game === "pairs" && (
                  <PairsBoard
                    key={seed}
                    pool={pool}
                    selection={selection}
                    seed={seed}
                    active={active}
                    reading={audio.playing}
                    reducedMotion={reducedMotion}
                    onAnswer={onPairsAnswer}
                    onMatch={onMatch}
                  />
                )}
                {seed && pool.length > 0 && game === "listen-find" && (
                  <ListenFindBoard
                    key={seed}
                    pool={pool}
                    seed={seed}
                    active={active}
                    autoPlay={soundOn}
                    reducedMotion={reducedMotion}
                    audio={audio}
                    getPlayElapsedMs={getPlayElapsedMs}
                    onAnswer={answer}
                  />
                )}
                {seed && sentences.length > 0 && game === "quick-sentences" && (
                  <QuickSentencesBoard
                    key={seed}
                    sources={sentences}
                    seed={seed}
                    active={active}
                    speakOnCorrect={soundOn}
                    reducedMotion={reducedMotion}
                    audio={audio}
                    getPlayElapsedMs={getPlayElapsedMs}
                    onAnswer={answer}
                  />
                )}
                {seed && sentences.length > 0 && game === "missing-word" && (
                  <MissingWordBoard
                    key={seed}
                    sources={sentences}
                    seed={seed}
                    active={active}
                    speakOnCorrect={soundOn}
                    reducedMotion={reducedMotion}
                    audio={audio}
                    getPlayElapsedMs={getPlayElapsedMs}
                    onAnswer={answer}
                  />
                )}
              </div>
              <CountdownOverlay step={snapshot.countdownStep} showGo={showGo} reducedMotion={reducedMotion} />
              {(needsStart || loading) && (
                <div className="absolute inset-0 z-30 flex items-center justify-center rounded-card bg-garden-sky/90">
                  {needsStart ? (
                    <button
                      type="button"
                      onClick={() => beginRun(0)}
                      className={buttonClass("primary", "lg", "text-2xl")}
                    >
                      {GAME_CONTROLS_VI.start}
                    </button>
                  ) : (
                    <p aria-live="polite" className="text-lg font-bold text-garden-soil">
                      Đang chuẩn bị trò chơi…
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <PauseOverlay open={userPaused} onResume={doResume} hubHref={HUB_HREF} />
    </Screen>
  );
}
