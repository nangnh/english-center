"use client";
// Màn Luyện âm (run 2026-12-04-phonics-practice, thiết kế B "sound journey").
// Nhận PhonicsSet qua prop, chạy máy trạng thái thuần src/lib/phonics/session.ts:
// Meet (không chấm) → Find → Odd one out → kết quả (P-3: sai lần 1 thử lại,
// không đồng hồ, sao). Chọn tranh rồi "Kiểm tra" (P-8).
// Âm thanh: chỉ qua usePhonicsAudio → playText (MG-01, C-1 = C); không tự phát
// khi đổi bước (P-5). Không phát được → chế độ thay thế, chữ dưới tranh (P-4).
// Bố cục một màn hình, không cuộn ở 360×740 và 1440×760 (P-7).
// Lưu kết quả: KHÔNG import storage ở đây; nơi gọi truyền onComplete (S-1).
import Link from "next/link";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { SoundToggle } from "@/components/SoundToggle";
import { useSettings } from "@/components/useSettings";
import { useReducedMotion } from "@/components/games/useReducedMotion";
import { playCorrectSound, playWrongSound } from "@/lib/sound";
import {
  check,
  createSession,
  currentQueueItem,
  phonicsReducer,
  summary,
  type PhonicsSummary,
} from "@/lib/phonics/session";
import type { SpokenOptions } from "@/lib/phonics/spoken";
import type { PhonicsItem, PhonicsSet } from "@/types/phonics";
import { FeedbackBar, type FeedbackMode } from "./FeedbackBar";
import { PhonicsResult } from "./PhonicsResult";
import { PictureTile, type PictureTileState } from "./PictureTile";
import { SoundCard } from "./SoundCard";
import { StepBar, type PhonicsBarStep } from "./StepBar";
import { usePhonicsAudio } from "./usePhonicsAudio";

/**
 * Chuỗi tiếng Anh KHÔNG có trong dữ liệu (tên bước, lời dẫn bước Meet).
 * Đã duyệt C-8/C-10 (04/12/2026); SoundsClient truyền cùng giá trị qua `labelsEn`.
 */
export const PHONICS_LABELS_EN_DEFAULT = {
  steps: { meet: "Meet", find: "Find", odd: "Odd one out" } as Record<PhonicsBarStep, string>,
  meetPrompt: "Listen and look.",
};

export type PhonicsLabelsEn = typeof PHONICS_LABELS_EN_DEFAULT;

/** Nhãn điều hướng/thông báo tiếng Việt (P-6, P-4). */
export const PHONICS_VI = {
  back: "Về bài học",
  audioFallback: "Không phát được âm thanh. Bé đọc chữ dưới tranh nhé.",
  pictures: "Các tranh",
} as const;

export interface PhonicsCompleteResult {
  lessonId: string;
  stars: PhonicsSummary["stars"];
  correct: number;
  total: number;
}

export interface PhonicsClientProps {
  set: PhonicsSet;
  /** Link nút ← và "Về bài học", vd "/lessons/?unit=1" (P-1). */
  backHref: string;
  /** Chuỗi tiếng Anh đã duyệt (C-8); mặc định PHONICS_LABELS_EN_DEFAULT. */
  labelsEn?: PhonicsLabelsEn;
  /** Đọc to đề (C-10 đã duyệt: không đọc); mặc định không. */
  readPrompts?: boolean;
  /**
   * Gọi một lần khi xong lượt. Nơi gọi lưu kết quả (storage S-1) và trả
   * { isNewBest } nếu có để màn kết quả hiện "Kết quả tốt nhất mới", và
   * `message` (tiếng Việt cho phụ huynh) khi chỉ lưu tạm hoặc đã phục hồi dữ liệu.
   */
  onComplete?: (
    result: PhonicsCompleteResult
  ) => { isNewBest: boolean; message?: string } | void;
}

export function PhonicsClient({
  set,
  backHref,
  labelsEn = PHONICS_LABELS_EN_DEFAULT,
  readPrompts = false,
  onComplete,
}: PhonicsClientProps) {
  const [state, dispatch] = useReducer(phonicsReducer, set, createSession);
  const spokenOptions = useMemo<SpokenOptions>(() => ({ readPrompts }), [readPrompts]);
  const audio = usePhonicsAudio(set, spokenOptions);
  const { soundOn, toggleSound } = useSettings();
  const reducedMotion = useReducedMotion();
  const [isNewBest, setIsNewBest] = useState(false);
  const [storageMessage, setStorageMessage] = useState<string | undefined>(undefined);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const itemsById = useMemo(() => {
    const map = new Map<string, PhonicsItem>();
    set.items.forEach((i) => map.set(i.id, i));
    return map;
  }, [set]);

  const queueItem = currentQueueItem(state);
  const item = queueItem ? itemsById.get(queueItem.id) ?? null : null;

  const barSteps = useMemo<PhonicsBarStep[]>(() => {
    const steps: PhonicsBarStep[] = ["meet"];
    if (set.items.some((i) => i.step === "find")) steps.push("find");
    if (set.items.some((i) => i.step === "odd")) steps.push("odd");
    return steps;
  }, [set]);

  // P-4: chế độ thay thế áp cho câu đang làm (và mọi câu sau); không đổi điểm.
  useEffect(() => {
    if (audio.unavailable && item) dispatch({ type: "AUDIO_FALLBACK", itemId: item.id });
  }, [audio.unavailable, item]);

  // Xong lượt: báo nơi gọi đúng một lần.
  const result = state.step === "done" ? summary(state) : null;
  useEffect(() => {
    if (state.step !== "done" || completedRef.current) return;
    completedRef.current = true;
    const s = summary(state);
    const saved = onCompleteRef.current?.({
      lessonId: set.lessonId,
      stars: s.stars,
      correct: s.correct,
      total: s.total,
    });
    setIsNewBest(Boolean(saved && saved.isNewBest));
    setStorageMessage(saved ? saved.message : undefined);
  }, [state, set.lessonId]);

  const { play: playWord, stop: stopAudio } = audio;
  const handlePlay = useCallback(
    (text: string) => {
      void playWord(text);
    },
    [playWord]
  );

  const handleCheck = useCallback(() => {
    const after = check(state);
    if (after === state) return;
    if (soundOn) {
      const r = queueItem ? after.resultsById[queueItem.id] : undefined;
      if (after.phase === "graded" && r?.correct) playCorrectSound();
      else playWrongSound();
    }
    dispatch({ type: "CHECK" });
  }, [state, soundOn, queueItem]);

  const handleNext = useCallback(() => {
    stopAudio();
    dispatch({ type: "NEXT" });
  }, [stopAudio]);

  const handleRestart = useCallback(() => {
    stopAudio();
    completedRef.current = false;
    setIsNewBest(false);
    setStorageMessage(undefined);
    dispatch({ type: "RESTART", set });
  }, [stopAudio, set]);

  const graded = state.phase === "graded";
  const itemResult = item ? state.resultsById[item.id] : undefined;
  const mode: FeedbackMode =
    state.step === "meet"
      ? "meet"
      : graded
        ? itemResult?.correct
          ? "correct"
          : "wrong"
        : state.phase === "retry"
          ? "retry"
          : "choosing";

  const tileState = (optionId: string): PictureTileState => {
    if (graded && item) {
      if (optionId === item.correctOptionId) return "correct";
      if (optionId === itemResult?.chosenOptionId) return "wrong";
      return "dimmed";
    }
    return state.selectedOptionId === optionId ? "selected" : "idle";
  };

  const isLast = state.index >= state.queue.length - 1;
  const promptSpeakable = item ? readPrompts && audio.canPlay(item.promptEn) : false;
  const optionCount = item?.options.length ?? 0;
  // 3 tranh: 3 cột một hàng (cả 360px); 4 tranh: 2×2 (P-7).
  const gridCols = optionCount === 4 ? "grid-cols-2 grid-rows-2" : "grid-rows-1";

  return (
    <div className="eg-sounds flex h-[100dvh] flex-col overflow-hidden bg-garden-sky">
      <header className="shrink-0 bg-white shadow-soft">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2 px-3 py-1.5">
          <Link
            href={backHref}
            aria-label={PHONICS_VI.back}
            className="eg-press flex h-12 w-12 items-center justify-center rounded-full text-2xl font-black text-garden-deep hover:bg-garden-mint"
          >
            <span aria-hidden="true">←</span>
          </Link>
          <h1 lang="en" className="min-w-0 truncate text-2xl font-black text-garden-deep">
            {set.titleEn}
          </h1>
          <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
        </div>
      </header>

      <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col gap-2 px-3 py-2">
        {audio.unavailable && (
          <p role="alert" className="shrink-0 rounded-2xl bg-garden-cream px-3 py-1 text-base font-bold text-garden-ink">
            {PHONICS_VI.audioFallback}
          </p>
        )}

        {result ? (
          <PhonicsResult
            summary={result}
            titleEn={set.titleEn}
            isNewBest={isNewBest}
            storageMessage={storageMessage}
            onRestart={handleRestart}
            backHref={backHref}
            animate={!reducedMotion}
          />
        ) : (
          <>
            <div className="shrink-0">
              <StepBar current={state.step} labels={labelsEn.steps} steps={barSteps} />
            </div>

            {state.step === "meet" ? (
              <>
                <h2 lang="en" className="shrink-0 text-2xl font-black leading-tight text-garden-ink">
                  {labelsEn.meetPrompt}
                </h2>
                <SoundCard
                  variant="full"
                  sound={set.sound}
                  words={set.meet}
                  onPlay={handlePlay}
                  playingText={audio.playingText}
                  audioUnavailable={audio.unavailable}
                  canPlay={audio.canPlay}
                />
              </>
            ) : item ? (
              <>
                <div className="shrink-0">
                  <SoundCard
                    variant="compact"
                    sound={set.sound}
                    words={set.meet}
                    onPlay={handlePlay}
                    playingText={audio.playingText}
                    audioUnavailable={audio.unavailable}
                    canPlay={audio.canPlay}
                  />
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <h2
                    id={`phonics-prompt-${item.id}`}
                    lang="en"
                    className="min-w-0 flex-1 text-[clamp(1.25rem,3.4dvh,1.875rem)] font-black leading-tight text-garden-ink"
                  >
                    {item.promptEn}
                  </h2>
                  {promptSpeakable && (
                    <button
                      type="button"
                      onClick={() => handlePlay(item.promptEn)}
                      disabled={audio.unavailable}
                      aria-busy={audio.playingText === item.promptEn}
                      aria-label="Nghe đề"
                      className="eg-press flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-garden-deep text-2xl text-white shadow-press disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span aria-hidden="true">🔊</span>
                    </button>
                  )}
                </div>
                <ul
                  aria-labelledby={`phonics-prompt-${item.id}`}
                  className={`grid min-h-0 flex-1 gap-2 ${gridCols}`}
                  style={
                    optionCount === 4
                      ? undefined
                      : { gridTemplateColumns: `repeat(${Math.max(1, optionCount)}, minmax(0, 1fr))` }
                  }
                >
                  {item.options.map((o) => (
                    <PictureTile
                      key={`${item.id}-${o.id}`}
                      option={o}
                      state={tileState(o.id)}
                      showWord={audio.unavailable || graded}
                      locked={graded}
                      shake={
                        !reducedMotion &&
                        state.phase === "retry" &&
                        state.lastWrongOptionId === o.id
                      }
                      onSelect={(id) => dispatch({ type: "SELECT", optionId: id })}
                      onPlay={handlePlay}
                      playing={audio.playingText === o.en}
                      audioUnavailable={audio.unavailable}
                      canPlay={audio.canPlay(o.en)}
                    />
                  ))}
                </ul>
              </>
            ) : null}

            <FeedbackBar
              mode={mode}
              hasSelection={state.selectedOptionId !== null}
              explanationEn={graded ? item?.explanationEn : undefined}
              onCheck={handleCheck}
              onNext={handleNext}
              isLast={isLast}
            />
          </>
        )}
      </main>
    </div>
  );
}
