"use client";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Answer, Attempt } from "@/types";
import { getQuestion } from "@/data";
import {
  engineReducer,
  remainingSeconds,
  totalScore,
  isExpired,
  currentStage,
  STAGE_SIZE,
} from "@/lib/engine";
import {
  buildAttempt,
  nextRoundIdOf,
  resolvePlayParam,
  type ResolvedPlay,
} from "@/lib/session";
import { useProgress } from "@/components/useProgress";
import {
  finalizeRoundAttempt,
  upsertAttempt,
  setActiveAttempt,
} from "@/lib/storage";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Timer } from "@/components/Timer";
import { QuestionRenderer } from "@/components/QuestionRenderer";
import { Confetti } from "@/components/Confetti";
import { AudioButton } from "@/components/AudioButton";
import { ListenSpellResult } from "@/components/ListenSpellResult";
import { ProgressDots } from "@/components/ProgressDots";
import { SoundToggle } from "@/components/SoundToggle";
import { useSettings } from "@/components/useSettings";
import { getBrowserSpeechEnv, cancelSpeech } from "@/lib/speech";
import { autoSpeakText, cardListenText, enLang, replayText } from "@/lib/keyword";
import {
  sentenceText,
  isNonsenseOrder,
  SENTENCE_NONSENSE_WARNING,
} from "@/lib/sentence";
import { QUESTION_KIND_LABELS_VI } from "@/types";
import { playCorrectSound, playWrongSound, pickEncouragement } from "@/lib/sound";
import {
  playEncouragement,
  playText,
  stopCurrent,
  type AudioEnv,
  type AudioManifest,
} from "@/lib/audio";
import { getAudioManifest } from "@/lib/audioManifest";
import { useReviewStore } from "@/components/review/useReviewStore";
import { ReviewResult } from "@/components/review/ReviewResult";
import { firstTryOutcome, matchingWrongPairs, studyActivityFor } from "@/lib/review/recorder";
import { pickReviewIds, dueCount, REVIEW_BATCH_SIZE } from "@/lib/review/pick";
import { recordWrong } from "@/lib/review/book";
import {
  GO_HOME,
  REVIEW_NONE_LEFT,
  REVIEW_PLAY_TITLE,
  reviewProgressPill,
} from "@/lib/review/labels";

interface PlayClientProps {
  param: string;
}

export function PlayClient({ param }: PlayClientProps) {
  const router = useRouter();
  const { ready, progress, update } = useProgress();
  const { soundOn, toggleSound } = useSettings();
  // Lượt ôn (/play/?round=review): Attempt chỉ sống trong bộ nhớ, không bao giờ vào
  // progress (attempts, bestByRound, activeAttemptId) và không điều hướng /results/.
  const isReview = param === "review";
  const resolved: ResolvedPlay | null = useMemo(
    () => (isReview ? null : resolvePlayParam(param)),
    [param, isReview]
  );
  const rv = useReviewStore();
  const [reviewPhase, setReviewPhase] = useState<"loading" | "empty" | "active">("loading");
  const [reviewStats, setReviewStats] = useState({ correct: 0, graduated: 0 });

  const [attempt, dispatch] = useReducer(
    (state: Attempt | null, action: Parameters<typeof engineReducer>[1] | { type: "SET"; attempt: Attempt | null }) => {
      if (action.type === "SET") return action.attempt;
      if (!state) return state;
      return engineReducer(state, action);
    },
    null
  );

  const [draft, setDraft] = useState<Answer | undefined>(undefined);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const persistedRef = useRef(false);
  const [confetti, setConfetti] = useState(false);
  const [encouragement, setEncouragement] = useState<string | null>(null);
  // Đang hiện lời mời "Thử lại" sau khi sai lần 1 (chưa chấm điểm câu).
  const [retryPrompt, setRetryPrompt] = useState(false);
  // Đang hiện cảnh báo nhẹ "xếp đúng ngữ pháp nhưng vô nghĩa" (sentence-builder).
  // Chỉ là trạng thái UI: không chấm, không ghi vào Attempt, không lưu.
  const [nonsenseWarning, setNonsenseWarning] = useState(false);
  // Đếm số lần hiện cảnh báo: đổi key để vùng role=status đọc lại khi lặp lại.
  const [nonsenseCount, setNonsenseCount] = useState(0);
  const inputFocusRef = useRef<HTMLDivElement | null>(null);

  // AudioEnv cho câu động viên được dựng LAZILY (chỉ khi trả lời sai), giống
  // AudioButton: manifest tải một lần qua getAudioManifest() rồi cache trong ref.
  // Không tạo HTMLAudioElement nào khi mở trang (R5.5).
  const encouragementEnvRef = useRef<AudioEnv | null>(null);
  const encouragementManifestRef = useRef<AudioManifest | null>(null);

  // Phát lời động viên tiếng Anh bản ngữ theo kiểu "fire-and-forget":
  // dựng AudioEnv lazily (await getAudioManifest một lần) rồi gọi playEncouragement
  // (non-blocking, nuốt mọi lỗi/PlayOutcome). KHÔNG await từ caller và KHÔNG đổi
  // trạng thái câu hỏi theo kết quả — phiên học tiếp diễn bất kể PlayOutcome (R8.4).
  // AudioEnv dùng chung cho lời động viên và phần tự đọc khi đổi câu.
  const getAudioEnv = useCallback(async (): Promise<AudioEnv> => {
    let env = encouragementEnvRef.current;
    if (!env) {
      if (!encouragementManifestRef.current) {
        encouragementManifestRef.current = await getAudioManifest();
      }
      env = {
        manifest: encouragementManifestRef.current,
        createAudio: (src: string) => new Audio(src),
        speechEnv: getBrowserSpeechEnv(),
        now: () => Date.now(),
      };
      encouragementEnvRef.current = env;
    }
    return env;
  }, []);

  const speakEncouragement = useCallback((encouragementText: string) => {
    void (async () => {
      try {
        const env = await getAudioEnv();
        // playEncouragement là non-blocking và không ném (R8.2, R8.3, R8.4).
        playEncouragement(env, encouragementText);
      } catch {
        // Nuốt mọi lỗi dựng env — không bao giờ làm gián đoạn phiên học (R8.4).
      }
    })();
  }, [getAudioEnv]);

  // Khởi tạo lượt sau khi tiến bộ sẵn sàng (resume nếu còn lượt vòng dở).
  useEffect(() => {
    if (!ready || !resolved || attempt) return;
    const existing =
      resolved.mode === "round" && progress.activeAttemptId
        ? progress.attempts.find(
            (a) =>
              a.id === progress.activeAttemptId &&
              a.roundId === resolved.roundId &&
              a.status === "playing"
          )
        : undefined;
    const now = Date.now();
    if (existing) {
      // Resume: nếu đã hết hạn thì kết thúc ngay một lần.
      const resumed = isExpired(existing, now)
        ? engineReducer(existing, { type: "TICK", nowMs: now })
        : existing;
      dispatch({ type: "SET", attempt: resumed });
    } else {
      const fresh = buildAttempt(resolved, now);
      dispatch({ type: "SET", attempt: fresh });
      // Đăng ký là lượt đang hoạt động (chỉ chế độ vòng).
      if (fresh.mode === "round") {
        update(setActiveAttempt(upsertAttempt(progress, fresh), fresh.id));
      }
    }
  }, [ready, resolved, attempt, progress, update]);

  // Lượt ôn: chọn câu từ sổ sau khi nạp, dựng Attempt trong bộ nhớ (không lưu).
  useEffect(() => {
    if (!isReview || !rv.ready || reviewPhase !== "loading" || attempt) return;
    const now = Date.now();
    const ids = pickReviewIds(
      rv.store.entries,
      (id) => getQuestion(id) !== undefined,
      now,
      REVIEW_BATCH_SIZE
    );
    if (ids.length === 0) {
      setReviewPhase("empty");
      return;
    }
    dispatch({
      type: "SET",
      attempt: buildAttempt(
        { mode: "quick", questionIds: ids, titleVi: REVIEW_PLAY_TITLE },
        now
      ),
    });
    setReviewPhase("active");
  }, [isReview, rv.ready, rv.store, reviewPhase, attempt]);

  // Lượt ôn kết thúc: chỉ ghi sổ ôn tập (ngày học + đã ôn hôm nay), không đụng progress.
  const reviewDoneRef = useRef(false);
  const { markReviewDone, markStudied, recordWrongAnswer, update: updateReview, recordOutcome } = rv;
  useEffect(() => {
    if (!isReview || !attempt || attempt.status !== "finished" || reviewDoneRef.current) return;
    reviewDoneRef.current = true;
    markReviewDone();
  }, [isReview, attempt, markReviewDone]);

  // Đồng hồ tick mỗi giây cho chế độ vòng.
  useEffect(() => {
    if (!attempt || attempt.mode !== "round" || attempt.status !== "playing") {
      return;
    }
    const t = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      dispatch({ type: "TICK", nowMs: now });
    }, 1000);
    return () => clearInterval(t);
  }, [attempt]);

  // Kiểm tra lại khi tab hiển thị trở lại.
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === "visible") {
        const now = Date.now();
        setNowMs(now);
        dispatch({ type: "TICK", nowMs: now });
      }
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  // Cảnh báo trước khi rời trang khi đang làm bài vòng.
  useEffect(() => {
    function beforeUnload(e: BeforeUnloadEvent) {
      if (attempt && attempt.mode === "round" && attempt.status === "playing") {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [attempt]);

  // Khi lượt kết thúc: lưu kết quả + cập nhật best/unlock đúng một lần.
  useEffect(() => {
    // Lượt ôn không bao giờ vào progress hay /results/ (xem effect riêng ở trên).
    if (isReview) return;
    if (!attempt || attempt.status !== "finished" || persistedRef.current) {
      return;
    }
    persistedRef.current = true;
    if (attempt.mode === "round" && attempt.roundId) {
      const nextId = nextRoundIdOf(attempt.roundId);
      update(finalizeRoundAttempt(progress, attempt, nextId));
    } else {
      update(setActiveAttempt(upsertAttempt(progress, attempt), null));
    }
    // Ngày học (P-14): chỉ vòng bài học và luyện nhanh theo bài; ghi sau lưu tiến bộ cũ.
    if (studyActivityFor(param, attempt.mode)) markStudied();
    router.push(`/results/?attempt=${attempt.id}`);
  }, [isReview, attempt, progress, update, router, param, markStudied]);

  const current = attempt
    ? getQuestion(attempt.questionIds[attempt.currentIndex])
    : undefined;
  const isSubmitted = Boolean(
    attempt && current && attempt.evaluationsById[current.id]
  );
  const evaluation =
    attempt && current ? attempt.evaluationsById[current.id] : undefined;
  const audioFallback = Boolean(
    attempt && current && attempt.audioFallbackIds.includes(current.id)
  );

  const currentId = current?.id;

  // Khi câu mới hiển thị (chưa nộp): tự phát từ khóa (trừ listening) và
  // auto-focus ô nhập nếu có. Reset hiệu ứng/lời động viên.
  useEffect(() => {
    setRetryPrompt(false);
    setNonsenseWarning(false);
    if (!current || isSubmitted) return;
    setConfetti(false);
    setEncouragement(null);

    // Auto-focus ô nhập đầu tiên (fill/spell-fill) không gây giật bố cục.
    const node = inputFocusRef.current?.querySelector<HTMLInputElement>(
      "input[type='text']"
    );
    if (node) {
      try {
        node.focus({ preventScroll: true });
      } catch {
        node.focus();
      }
    }

    // Tự phát từ khóa tiếng Anh (trừ listening); trình duyệt có thể chặn.
    // Đi qua playText như nút Nghe: mp3 tạo sẵn (giọng Aria) trước, thiếu/lỗi mới
    // dùng Web Speech. Trước đây gọi thẳng speak() nên luôn ra giọng trình duyệt
    // (vd "Albert" trên Chrome macOS) — lỗi 29/11/2026.
    if (soundOn) {
      const text = autoSpeakText(current);
      if (text) {
        void (async () => {
          try {
            await playText(await getAudioEnv(), text);
          } catch {
            // bị chặn/không có giọng -> im lặng, không lỗi
          }
        })();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  // Hủy phát khi rời trang.
  useEffect(() => {
    return () => {
      cancelSpeech(getBrowserSpeechEnv());
      const env = encouragementEnvRef.current;
      if (env) stopCurrent(env);
    };
  }, []);

  // Sau khi nộp: đưa khung phản hồi vào tầm nhìn (khung nằm ngay dưới các ô
  // đáp án nên bé vẫn thấy đáp án đúng được đánh dấu).
  const feedbackRef = useRef<HTMLDivElement | null>(null);
  // Nút "Kiểm tra" của màn này; sentence-builder gọi focusCheck khi ghép xong (CR-10).
  const checkButtonRef = useRef<HTMLButtonElement | null>(null);
  const focusCheck = useCallback(() => {
    const btn = checkButtonRef.current;
    if (!btn || btn.disabled) return false;
    btn.focus();
    return true;
  }, []);
  // CR-01: listen-spell vừa điền đủ ô (chuyển từ còn trống sang đủ, cùng một câu) thì
  // focus sang "Kiểm tra", để Enter tiếp theo nộp bài thay vì trả chữ ở ô cuối.
  // Effect của cha chạy sau effect của renderer nên ghi đè focus ô cuối.
  // Lần đầu thấy câu (vd khôi phục lượt đang làm) thì không giành focus.
  const lsFullRef = useRef<{ qid: string; full: boolean } | null>(null);
  const lsFull =
    draft?.kind === "listen-spell" &&
    draft.slots.length > 0 &&
    draft.slots.every((s) => s !== null);
  useEffect(() => {
    const prev = lsFullRef.current;
    lsFullRef.current = currentId ? { qid: currentId, full: lsFull } : null;
    if (!lsFull || isSubmitted || !prev || prev.qid !== currentId || prev.full) return;
    focusCheck();
  }, [lsFull, currentId, isSubmitted, focusCheck]);

  useEffect(() => {
    if (!isSubmitted && !retryPrompt) return;
    const el = feedbackRef.current;
    if (!el || typeof el.scrollIntoView !== "function") return;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [isSubmitted, retryPrompt, currentId]);

  const persistPlaying = useCallback(
    (next: Attempt) => {
      if (next.mode === "round") {
        update(upsertAttempt(progress, next));
      }
    },
    [progress, update]
  );

  const handleSubmit = useCallback(() => {
    if (!attempt || !current || !draft) return;
    // REQ-7: listen-spell còn ô trống thì không nộp.
    if (draft.kind === "listen-spell" && draft.slots.some((s) => s === null)) return;
    // Cách xếp "đúng ngữ pháp nhưng vô nghĩa" đã duyệt: cảnh báo nhẹ, trả thẻ về.
    // KHÔNG gọi engine (không answersById/retryIds/evaluation), KHÔNG lưu,
    // không âm thanh sai, không đọc to -> không tính lượt sai, không trừ điểm.
    if (
      current.kind === "sentence-builder" &&
      draft.kind === "sentence-builder" &&
      isNonsenseOrder(current, draft.order)
    ) {
      setDraft(undefined);
      setNonsenseWarning(true);
      setNonsenseCount((n) => n + 1);
      return;
    }
    setNonsenseWarning(false);
    const next = engineReducer(attempt, {
      type: "SUBMIT_ANSWER",
      questionId: current.id,
      answer: draft,
      question: current,
    });
    dispatch({ type: "SET", attempt: next });
    persistPlaying(next);

    // Sổ ôn tập (P-1, P-4, P-8): chỉ lần chấm đầu của câu; thêm sau hành vi cũ, không đổi chấm.
    const outcome = firstTryOutcome(attempt, next, current.id);
    if (outcome) {
      if (isReview) {
        if (outcome === "first-correct") {
          const graduated = recordOutcome(current.id, "first-correct");
          setReviewStats((st) => ({
            correct: st.correct + 1,
            graduated: st.graduated + (graduated ? 1 : 0),
          }));
        } else {
          const focus = matchingWrongPairs(current, draft);
          const qid = current.id;
          const now = Date.now();
          updateReview((s) => {
            const w = recordWrong(s, qid, now, focus);
            return { ...w, entries: { ...w.entries, [qid]: { ...w.entries[qid], lastReviewedAtMs: now } } };
          });
        }
      } else if (outcome === "wrong") {
        recordWrongAnswer(current.id, matchingWrongPairs(current, draft));
      }
    }

    // Phản hồi tương tác sau khi chấm.
    const result = next.evaluationsById[current.id];
    if (!result) {
      // Sai lần 1: engine chưa chấm -> mời bé làm lại, KHÔNG lộ đáp án.
      setConfetti(false);
      setDraft(undefined);
      setRetryPrompt(true);
      const encouragementText = pickEncouragement(
        current.id.length + attempt.currentIndex
      );
      setEncouragement(encouragementText);
      if (soundOn) playWrongSound();
      // Phát câu động viên tiếng Anh bản ngữ cho ĐÚNG chuỗi đang hiển thị
      // (non-blocking, không await, không đổi trạng thái câu hỏi theo kết quả — R8.2/R8.4).
      speakEncouragement(encouragementText);
    } else if (result.correct) {
      setRetryPrompt(false);
      setConfetti(true);
      setEncouragement(null);
      if (soundOn) playCorrectSound();
    } else {
      // Sai lần 2: hiện đáp án đúng và giải thích, không còn mời "try again".
      setRetryPrompt(false);
      setConfetti(false);
      setEncouragement(null);
      if (soundOn) playWrongSound();
    }
  }, [
    attempt,
    current,
    draft,
    persistPlaying,
    soundOn,
    speakEncouragement,
    isReview,
    recordOutcome,
    recordWrongAnswer,
    updateReview,
  ]);

  // Sau cảnh báo vô nghĩa: nút "Kiểm tra" bị khóa (draft rỗng) nên đưa focus
  // về thẻ đầu tiên của kho từ để người dùng bàn phím không mất vị trí.
  useEffect(() => {
    if (nonsenseCount === 0) return;
    const first = inputFocusRef.current?.querySelector<HTMLButtonElement>(
      "[data-sb-bank] button:not(:disabled)"
    );
    first?.focus();
  }, [nonsenseCount]);

  // Tạm khóa vùng trả lời (kể cả bàn phím) khi đang mời "Thử lại".
  useEffect(() => {
    const el = inputFocusRef.current;
    if (!el) return;
    if (retryPrompt) el.setAttribute("inert", "");
    else el.removeAttribute("inert");
  }, [retryPrompt]);

  const handleRetry = useCallback(() => {
    setRetryPrompt(false);
    // Đưa con trỏ về ô nhập (fill/spell-fill) để bé gõ lại ngay; dạng không có
    // ô nhập thì focus nút đầu tiên còn bấm được trong vùng trả lời (đã bỏ inert).
    requestAnimationFrame(() => {
      const area = inputFocusRef.current;
      // Bé đã tự đưa focus vào vùng trả lời (vd chọn hạt chữ) thì không giật lại.
      if (area && area.contains(document.activeElement)) return;
      const node =
        area?.querySelector<HTMLInputElement>("input[type='text']") ??
        area?.querySelector<HTMLButtonElement>("button:not(:disabled)");
      node?.focus();
    });
  }, []);

  const handleNext = useCallback(() => {
    if (!attempt) return;
    const isLast = attempt.currentIndex >= attempt.questionIds.length - 1;
    if (isLast) {
      const finished = engineReducer(attempt, {
        type: "FINISH",
        nowMs: Date.now(),
      });
      dispatch({ type: "SET", attempt: finished });
      return;
    }
    const next = engineReducer(attempt, { type: "NEXT" });
    dispatch({ type: "SET", attempt: next });
    persistPlaying(next);
    setDraft(undefined);
  }, [attempt, persistPlaying]);

  const handleUseFallback = useCallback(() => {
    if (!attempt || !current) return;
    const next = engineReducer(attempt, {
      type: "USE_AUDIO_FALLBACK",
      questionId: current.id,
    });
    dispatch({ type: "SET", attempt: next });
    persistPlaying(next);
  }, [attempt, current, persistPlaying]);

  const handleExit = useCallback(() => {
    if (isReview) {
      // Không có lượt dở cần giữ: thoát thẳng về trang chủ.
      router.push("/");
      return;
    }
    const ok =
      attempt && attempt.mode === "round" && attempt.status === "playing"
        ? window.confirm(
            "Bạn đang làm bài. Thoát ra sẽ tạm dừng lượt này. Bạn có chắc không?"
          )
        : true;
    if (ok) router.push(attempt?.mode === "round" ? "/rounds" : "/topics");
  }, [attempt, router, isReview]);

  const handleReviewMore = useCallback(() => {
    reviewDoneRef.current = false;
    setReviewStats({ correct: 0, graduated: 0 });
    setDraft(undefined);
    setRetryPrompt(false);
    setConfetti(false);
    setReviewPhase("loading");
    dispatch({ type: "SET", attempt: null });
  }, []);

  if (isReview && reviewPhase === "empty") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-8">
        <Card>
          <p className="text-lg font-bold">{REVIEW_NONE_LEFT}</p>
          <Button className="mt-4" onClick={() => router.push("/")}>
            {GO_HOME}
          </Button>
        </Card>
      </main>
    );
  }

  if (!isReview && !resolved) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-8">
        <Card>
          <p className="text-lg">Không tìm thấy bài này.</p>
          <Button className="mt-4" onClick={() => router.push("/")}>
            Về trang chủ
          </Button>
        </Card>
      </main>
    );
  }

  if (isReview && attempt && attempt.status === "finished") {
    return (
      <ReviewResult
        firstTryCorrect={reviewStats.correct}
        total={attempt.questionIds.length}
        graduated={reviewStats.graduated}
        moreCount={dueCount(rv.store.entries, (id) => getQuestion(id) !== undefined, rv.nowMs || Date.now())}
        onHome={() => router.push("/")}
        onMore={handleReviewMore}
      />
    );
  }

  if (!attempt || !current) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-8" aria-live="polite">
        <p>Đang chuẩn bị bài…</p>
      </main>
    );
  }

  const remaining = remainingSeconds(attempt, nowMs);
  const index = attempt.currentIndex;
  const totalQ = attempt.questionIds.length;
  const stageSize = Math.min(STAGE_SIZE, totalQ);
  const posInStage = index % stageSize;
  const progressLabel = `Câu ${index + 1}/${totalQ}${
    attempt.mode === "round"
      ? ` · Chặng ${currentStage(attempt) + 1}/${Math.ceil(totalQ / STAGE_SIZE)}`
      : ""
  }`;
  const cardListen = cardListenText(current);
  // CT-01: listen-spell ở đề thay thế: tiêu đề là chỉ dẫn của đề thay thế ("Look and spell.").
  const promptTitle =
    current.kind === "listen-spell" && audioFallback
      ? current.readingFallback.promptEn
      : current.promptEn;
  const promptImage =
    current.kind === "choice" || current.kind === "fill"
      ? current.promptImage
      : undefined;
  const replay = isSubmitted ? replayText(current) : null;
  // Dạng có khối kết quả riêng (câu lớn + nút nghe): không hiện nút "Nghe lại" chung.
  const ownResultBlock =
    current.kind === "sentence-builder" || current.kind === "listen-spell";
  // listen-spell nghe-câu: explanationEn chính là câu nguồn, đã hiện ở khối kết quả.
  const hideExplanation =
    current.kind === "sentence-builder" ||
    (current.kind === "listen-spell" &&
      current.explanationEn?.trim() === current.speechTextEn.trim());
  const correct = evaluation?.correct === true;
  const isLast = index >= totalQ - 1;

  return (
    <div className="eg-play flex min-h-screen flex-col bg-garden-sky">
      <Confetti show={confetti} />

      {/* Thanh trên: Thoát · hạt tiến độ · âm thanh; hàng phụ: điểm + đồng hồ */}
      {/* Điện thoại: hàng 1 = Thoát · hạt · âm thanh, hàng 2 = điểm + giờ.
          Từ sm: một hàng duy nhất. */}
      <header className="z-30 rounded-b-[28px] sm:sticky sm:top-0 border-b-2 border-garden-line bg-white/95 shadow-sm backdrop-blur">
        <div className="eg-play-bar mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-3 py-2 sm:flex-nowrap sm:px-5 sm:py-2.5">
          <button
            type="button"
            onClick={handleExit}
            aria-label="Thoát bài"
            className="eg-press order-1 flex h-12 min-w-12 items-center justify-center gap-1.5 rounded-full border-2 border-garden-line bg-white px-3 font-extrabold text-garden-ink shadow-press-soft hover:bg-garden-mint"
          >
            <span aria-hidden className="text-xl text-garden-deep">
              ←
            </span>
            <span className="hidden sm:inline">Thoát</span>
          </button>
          <div className="order-2 flex flex-1 justify-center">
            <ProgressDots
              current={posInStage}
              size={stageSize}
              answeredInStage={posInStage + (isSubmitted ? 1 : 0)}
              label={progressLabel}
            />
          </div>
          <div className="order-4 flex w-full items-center justify-center gap-2 sm:order-3 sm:w-auto">
            {isReview ? (
              <>
                <span className="text-base font-black text-garden-ink">{REVIEW_PLAY_TITLE}</span>
                <span className="inline-flex h-10 items-center rounded-full border-2 border-garden-sun/70 bg-garden-cream px-3 text-base font-black text-garden-ink sm:h-12">
                  {reviewProgressPill(index + 1, totalQ)}
                </span>
              </>
            ) : (
            <span className="inline-flex h-10 items-center gap-1 rounded-full border-2 border-garden-sun/70 bg-garden-cream px-3 text-base font-black text-garden-ink sm:h-12">
              <span className="sr-only">Điểm: </span>⭐ {totalScore(attempt)}
            </span>
            )}
            {!isReview && attempt.mode === "round" && <Timer seconds={remaining} />}
          </div>
          <SoundToggle
            soundOn={soundOn}
            onToggle={toggleSound}
            className="order-3 sm:order-4"
          />
        </div>
      </header>

      <main className="eg-play-main mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-5 sm:px-5">
        {/* Thẻ đề bài */}
        <section className="eg-card eg-q-card mb-5 p-5 sm:p-6" aria-labelledby="q-prompt">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-garden-mint px-3 py-1 text-sm font-extrabold text-garden-deep">
                {QUESTION_KIND_LABELS_VI[current.kind]}
              </span>
              <h1
                id="q-prompt"
                lang={enLang(promptTitle)}
                className={`eg-q-title mt-3 leading-snug text-garden-ink ${
                  promptImage
                    ? "eg-q-title--pic text-xl font-extrabold sm:text-2xl"
                    : "text-2xl font-black sm:text-3xl"
                }`}
              >
                {promptTitle ?? current.promptVi}
              </h1>
              {(current.kind === "choice" ||
                current.kind === "picture-choice" ||
                (current.kind === "fill" && current.promptImage)) && (
                <p
                  className={`eg-q-en mt-2 ${
                    promptImage
                      ? "eg-q-en--pic text-3xl font-black text-garden-deep sm:text-4xl"
                      : "text-lg font-bold text-garden-soil"
                  }`}
                  lang={enLang(current.questionEn)}
                >
                  {current.questionEn}
                </p>
              )}
            </div>
            {/* TD-04: giữ nút Nghe ở thẻ đề cả sau khi nộp (cùng với "Nghe lại"). */}
            {cardListen && (
              <AudioButton key={current.id} text={cardListen} variant="round" />
            )}
          </div>
          {promptImage && (
            <div className="eg-q-imgwrap mt-4 flex justify-center">
              <div
                className={`eg-q-img${
                  isSubmitted || retryPrompt ? "" : " eg-q-img--idle"
                } flex h-32 w-32 items-center justify-center rounded-3xl border-2 border-garden-line bg-garden-mint/60 p-3 sm:h-52 sm:w-52 sm:p-4`}
              >
                {/* SVG tĩnh trong /public; dùng img để tránh tối ưu hóa SVG. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={promptImage.asset}
                  alt={promptImage.alt}
                  width={176}
                  height={176}
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
          )}
        </section>

        {/* Vùng trả lời */}
        {/* Khi đang mời "Thử lại": làm mờ và tạm khóa vùng trả lời (inert)
            để bé bấm "Thử lại" trước; không đánh dấu đáp án đúng. */}
        <div
          ref={inputFocusRef}
          className={`eg-answers pb-4 transition-opacity ${
            retryPrompt ? "pointer-events-none opacity-50" : ""
          }`}
          aria-hidden={retryPrompt || undefined}
        >
          <QuestionRenderer
            question={current}
            draft={draft}
            onDraftChange={setDraft}
            locked={isSubmitted}
            correct={evaluation?.correct}
            audioFallback={audioFallback}
            onUseFallback={handleUseFallback}
            onSentenceComplete={focusCheck}
          />
        </div>
      </main>

      {/* Khung dưới: trước khi nộp là thanh "Kiểm tra"; chỉ dính đáy màn hình
          khi bé đã chọn/nhập đáp án (TD-06: chưa chọn thì không che đáp án A, B
          trên điện thoại; lúc đó nút cũng đang khóa). Sau khi nộp là khung phản
          hồi nằm ngay dưới đáp án (không che ô đúng). */}
      <div
        ref={feedbackRef}
        className={`eg-feedback z-20 mt-2 w-full scroll-mb-4 ${
          isSubmitted || retryPrompt ? "pb-6" : draft ? "sticky bottom-0" : ""
        }`}
      >
        <div
          className={`eg-feedback-box max-w-3xl border-2 px-4 pb-5 pt-4 sm:px-6 ${
            retryPrompt
              ? "rounded-[32px] border-garden-sun/60 bg-gradient-to-r from-garden-cream via-[#fffdf5] to-garden-cream shadow-soft"
              : !isSubmitted
              ? "rounded-t-[32px] border-b-0 border-garden-line bg-white/95 shadow-[0_-12px_28px_-12px_rgba(26,46,36,0.18)]"
              : correct
              ? "rounded-[32px] border-garden-grass/40 bg-gradient-to-r from-garden-mint via-white to-garden-mint shadow-soft"
              : "rounded-[32px] border-garden-sun/60 bg-gradient-to-r from-garden-cream via-[#fffdf5] to-garden-cream shadow-soft"
          } ${isSubmitted || retryPrompt ? "mx-4 sm:mx-auto" : "mx-auto"}`}
        >
          {retryPrompt && (
            <div className="eg-fb-row mb-4 flex items-start gap-4" aria-live="polite">
              <span
                aria-hidden
                className="eg-fb-icon flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-garden-sun text-3xl shadow-md"
              >
                🌱
              </span>
              <div className="min-w-0 flex-1">
                <p className="eg-fb-title text-2xl font-black text-garden-ink">Chưa đúng, bé thử lại nhé!</p>
                {encouragement && (
                  <p
                    className="mt-1 inline-block rounded-full border border-garden-sun bg-white/70 px-3 py-0.5 text-base font-extrabold text-garden-amber"
                    lang="en"
                  >
                    {encouragement}
                  </p>
                )}
                <p className="mt-1 text-base font-semibold text-garden-soil">
                  Bé còn 1 lần nữa. Làm đúng vẫn được đủ điểm.
                </p>
              </div>
            </div>
          )}
          {isSubmitted && (
            <div className="eg-fb-row mb-4 flex items-start gap-4" aria-live="polite">
              <span
                aria-hidden
                className={`eg-fb-icon flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-3xl shadow-md ${
                  correct ? "bg-garden-deep text-white" : "bg-garden-sun"
                }`}
              >
                {correct ? "✓" : "🌼"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="eg-fb-title text-2xl font-black text-garden-ink">
                  {correct ? "Tuyệt vời! 🌟" : "Cùng xem lại nhé"}
                </p>
                {!correct && encouragement && (
                  <p
                    className="mt-1 inline-block rounded-full border border-garden-sun bg-white/70 px-3 py-0.5 text-base font-extrabold text-garden-amber"
                    lang="en"
                  >
                    {encouragement}
                  </p>
                )}
                {/* sentence-builder: explanationEn chính là câu đích, đã hiện ở khung câu lớn bên dưới. */}
                {!hideExplanation && (
                  <p
                    className="eg-fb-text mt-1 text-lg font-semibold text-garden-ink"
                    lang={enLang(current.explanationEn)}
                  >
                    {current.explanationEn ?? current.explanationVi}
                  </p>
                )}
                {replay && !ownResultBlock && (
                  <div className="mt-2">
                    <AudioButton
                      key={`replay-${current.id}`}
                      text={replay}
                      label="Nghe lại"
                      variant="small"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
          {isSubmitted && current.kind === "sentence-builder" && (
            // Chỉ hiện sau khi câu đã được chấm (đúng, hoặc sai lần 2) để không lộ đáp án.
            <div className="eg-fb-sentence mb-4 flex flex-col items-center gap-3 rounded-3xl border-2 border-garden-line bg-white px-4 py-4 text-center">
              <p
                className="text-3xl font-black leading-snug text-garden-ink sm:text-4xl"
                lang="en"
              >
                {sentenceText(current)}
              </p>
              {replay && (
                <div className="[&_button]:h-16 [&_button]:w-16">
                  <AudioButton
                    key={`sentence-${current.id}`}
                    text={replay}
                    label="Listen"
                    labelLang="en"
                    variant="round"
                  />
                </div>
              )}
            </div>
          )}
          {isSubmitted && current.kind === "listen-spell" && (
            // Chỉ hiện sau khi câu đã được chấm (đúng, hoặc sai lần 2): mở câu và tranh.
            <ListenSpellResult
              key={`ls-result-${current.id}`}
              question={current}
              correct={evaluation?.correct === true}
            />
          )}
          {retryPrompt ? (
            <Button size="lg" variant="sun" onClick={handleRetry} className="w-full">
              ↺ Thử lại
            </Button>
          ) : !isSubmitted ? (
            <>
              {current.kind === "sentence-builder" && (
                // Vùng status luôn có sẵn; nội dung gắn key theo lần hiện để
                // trình đọc màn hình đọc lại khi cảnh báo lặp. Không tự đọc to.
                <div role="status" aria-live="polite">
                  {nonsenseWarning && (
                    <div
                      key={nonsenseCount}
                      className="eg-fb-nonsense mb-3 flex items-center gap-3 rounded-3xl border-2 border-garden-sun/60 bg-garden-cream px-4 py-3"
                    >
                      <span aria-hidden className="text-3xl">
                        🙂
                      </span>
                      <p className="text-xl font-extrabold text-garden-ink" lang="en">
                        {SENTENCE_NONSENSE_WARNING}
                      </p>
                    </div>
                  )}
                </div>
              )}
              <Button
                size="lg"
                onClick={handleSubmit}
                disabled={
                  !draft ||
                  (draft.kind === "listen-spell" && draft.slots.some((s) => s === null))
                }
                className="w-full"
                ref={checkButtonRef}
              >
                Kiểm tra
              </Button>
            </>
          ) : (
            <Button size="lg" onClick={handleNext} className="w-full">
              {isLast ? "Xem kết quả" : "Tiếp theo →"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
