"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Answer, Question } from "@/types";
import { examPool } from "@/lib/session";
import mockConfig from "@/data/mock-exam.json";
import {
  answerQuestion,
  compareToBest,
  createMockExam,
  mockEncouragement,
  pickMockQuestions,
  remainingMs,
  resolveConfig,
  submitMockExam,
  summarizeMockExam,
  tickMockExam,
  type MockExamState,
  type MockExamSummary,
} from "@/lib/mockExam";
import {
  addMockExamResult,
  getBestScore,
  loadMockExamStore,
  saveMockExamStore,
  type MockExamResult as StoredResult,
} from "@/lib/mockExamStorage";
import { getLocalStorageSafe } from "@/lib/storage";
import { cardListenText, enLang } from "@/lib/keyword";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { QuestionRenderer } from "@/components/QuestionRenderer";
import { AudioButton } from "@/components/AudioButton";
import { TimerRing } from "@/components/TimerRing";
import { MockExamResult } from "@/components/MockExamResult";
import { SoundToggle } from "@/components/SoundToggle";
import { useSettings } from "@/components/useSettings";
import { useReviewStore } from "@/components/review/useReviewStore";
import { mockExamWrongIds } from "@/lib/review/recorder";
import { recordWrong } from "@/lib/review/book";
import { getAudioManifest } from "@/lib/audioManifest";
import { playEncouragement, playText, stopCurrent, type AudioEnv } from "@/lib/audio";
import { cancelSpeech, getBrowserSpeechEnv } from "@/lib/speech";

/**
 * TD-16: phát lời khen ở màn kết quả (mp3 tạo sẵn, thiếu thì Web Speech). Không chặn,
 * không ném lỗi; trình duyệt chặn tự phát (vd hết giờ, bé không bấm gì) thì im lặng.
 */
function playResultEncouragement(text: string): void {
  void (async () => {
    try {
      const manifest = await getAudioManifest();
      playEncouragement(
        {
          manifest,
          createAudio: (src: string) => new Audio(src),
          speechEnv: getBrowserSpeechEnv(),
          now: () => Date.now(),
        },
        text
      );
    } catch {
      // im lặng: không phát được cũng không ảnh hưởng kết quả
    }
  })();
}

const CONFIG = resolveConfig({
  questionCount: mockConfig.questionCount,
  durationSeconds: mockConfig.durationMinutes * 60,
  bestKeep: mockConfig.bestKeep,
});

interface ResultState {
  summary: MockExamSummary;
  previousBestScore: number | null;
  isNewBest: boolean;
  best: StoredResult[];
  encouragement: string;
  saved: boolean;
}

// Mốc đọc cho trình đọc màn hình (không đọc mỗi giây).
function announcement(remainingSec: number, totalSec: number): string {
  if (remainingSec <= 10) return "Còn 10 giây";
  if (remainingSec <= 30) return "Còn 30 giây";
  if (remainingSec <= 60) return "Còn 1 phút";
  if (remainingSec <= 300 && totalSec > 300) return "Còn 5 phút";
  return "";
}

export function MockExamClient() {
  const router = useRouter();
  const { soundOn, toggleSound } = useSettings();
  const { update: updateReview } = useReviewStore();
  // Đọc trong effect lưu kết quả (chỉ phụ thuộc [exam]) mà không làm effect chạy lại.
  const soundOnRef = useRef(soundOn);
  soundOnRef.current = soundOn;
  const [phase, setPhase] = useState<"loading" | "empty" | "playing" | "result">("loading");
  const [runKey, setRunKey] = useState(0);
  const [exam, setExam] = useState<MockExamState | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<Answer | undefined>(undefined);
  const [nowMs, setNowMs] = useState(0);
  const [fallbackIds, setFallbackIds] = useState<string[]>([]);
  const [result, setResult] = useState<ResultState | null>(null);
  const finalizedRef = useRef<string | null>(null);

  // Chọn câu ngẫu nhiên chỉ sau mount (tránh hydration mismatch).
  useEffect(() => {
    const pool = examPool();
    if (pool.length === 0) {
      setPhase("empty");
      return;
    }
    const now = Date.now();
    const picked = pickMockQuestions(pool, CONFIG.questionCount, `mock-${now}-${runKey}`);
    setQuestions(picked);
    setExam(
      createMockExam({
        id: `mock-${now}`,
        questionIds: picked.map((q) => q.id),
        nowMs: now,
        config: CONFIG,
      })
    );
    setIndex(0);
    setDraft(undefined);
    setFallbackIds([]);
    setResult(null);
    setNowMs(now);
    setPhase("playing");
  }, [runKey]);

  const status = exam?.status;

  // Đồng hồ: cập nhật mỗi giây và tự nộp khi hết giờ.
  useEffect(() => {
    if (status !== "playing") return;
    const tick = () => {
      const now = Date.now();
      setNowMs(now);
      setExam((e) => (e ? tickMockExam(e, now) : e));
    };
    const t = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [status]);

  // Khi đã nộp: lưu đúng một lần và chuyển sang màn kết quả.
  useEffect(() => {
    if (!exam || exam.status !== "submitted" || finalizedRef.current === exam.id) return;
    finalizedRef.current = exam.id;
    const summary = summarizeMockExam(exam);
    const store = getLocalStorageSafe();
    const loaded = loadMockExamStore(store).data;
    const previousBestScore = getBestScore(loaded);
    const cmp = compareToBest(summary, previousBestScore);
    const next = addMockExamResult(
      loaded,
      summary,
      { id: exam.id, achievedAtMs: exam.endedAtMs ?? Date.now() },
      CONFIG
    );
    const saved = saveMockExamStore(store, next);
    // Sổ ôn tập (P-2): chỉ câu đã trả lời mà sai, kể cả nộp do hết giờ. Không đánh dấu ngày học (P-14).
    const wrongIds = mockExamWrongIds(exam);
    if (wrongIds.length > 0) {
      const at = exam.endedAtMs ?? Date.now();
      updateReview((st) => wrongIds.reduce((acc, qid) => recordWrong(acc, qid, at), st));
    }
    const ratio = summary.totalQuestions > 0 ? summary.correct / summary.totalQuestions : 0;
    const encouragement = mockEncouragement(ratio);
    setResult({
      summary,
      previousBestScore,
      isNewBest: cmp.isNewBest,
      best: next.best,
      encouragement,
      saved,
    });
    setPhase("result");
    // Chỉ đọc lời khen (đã có mp3), không đọc "Time's up!" (không có mp3).
    if (soundOnRef.current) playResultEncouragement(encouragement);
  }, [exam, updateReview]);

  // Cảnh báo trước khi rời trang khi đang thi.
  useEffect(() => {
    if (status !== "playing") return;
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [status]);

  const current = questions[index];
  const currentId = current?.id;
  // Đổi câu: nạp lại đáp án đã chốt (nếu có).
  useEffect(() => {
    setDraft(currentId && exam ? exam.answersById[currentId] : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  // Tự đọc câu hỏi một lần mỗi khi vào câu (cùng văn bản với nút "Nghe").
  // Theo MG-01: đi qua playText (mp3 trước, Web Speech khi thiếu/lỗi), không gọi speak().
  // Trình duyệt chặn tự phát thì im lặng; bé vẫn bấm "Nghe" được.
  // Câu nghe (listening-choice): chỉ tự phát LẦN ĐẦU vào câu (người dùng duyệt 01/12/2026,
  // riêng đề thi thử); vào lại thì bé bấm "Nghe". Chế độ câu đọc thay thế thì không phát.
  const audioEnvRef = useRef<AudioEnv | null>(null);
  const autoPlayedListeningRef = useRef<Set<string>>(new Set());
  const fallbackIdsRef = useRef(fallbackIds);
  fallbackIdsRef.current = fallbackIds;
  useEffect(() => {
    if (status === "playing") return;
    autoPlayedListeningRef.current = new Set();
  }, [status]);
  useEffect(() => {
    if (!current || status !== "playing" || !soundOnRef.current) return;
    let text = cardListenText(current);
    if (
      !text &&
      current.kind === "listening-choice" &&
      !fallbackIdsRef.current.includes(current.id) &&
      !autoPlayedListeningRef.current.has(current.id)
    ) {
      autoPlayedListeningRef.current.add(current.id);
      text = current.speechTextEn;
    }
    if (!text) return;
    let cancelled = false;
    void (async () => {
      try {
        let env = audioEnvRef.current;
        if (!env) {
          env = {
            manifest: await getAudioManifest(),
            createAudio: (src: string) => new Audio(src),
            speechEnv: getBrowserSpeechEnv(),
            now: () => Date.now(),
          };
          audioEnvRef.current = env;
        }
        if (!cancelled) await playText(env, text);
      } catch {
        // bị chặn/không có giọng -> im lặng
      }
    })();
    return () => {
      cancelled = true;
    };
    // Chỉ chạy khi đổi câu hoặc bắt đầu/kết thúc lượt thi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId, status]);

  // Dừng tiếng khi nộp bài hoặc rời trang.
  useEffect(() => {
    if (status === "playing") return;
    const env = audioEnvRef.current;
    if (env) {
      stopCurrent(env);
      cancelSpeech(env.speechEnv);
    }
  }, [status]);
  useEffect(() => {
    return () => {
      const env = audioEnvRef.current;
      if (env) {
        stopCurrent(env);
        cancelSpeech(env.speechEnv);
      }
    };
  }, []);

  const total = questions.length;
  const remainingSec = exam ? Math.ceil(remainingMs(exam, nowMs) / 1000) : 0;
  const live = useMemo(
    () => announcement(remainingSec, CONFIG.durationSeconds),
    [remainingSec]
  );

  const commit = useCallback(() => {
    if (!exam || !current || !draft) return;
    setExam(answerQuestion(exam, current, draft, Date.now()));
    if (index < total - 1) setIndex(index + 1);
  }, [exam, current, draft, index, total]);

  const [dialog, setDialog] = useState<"submit" | "exit" | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  const openDialog = useCallback((kind: "submit" | "exit") => {
    openerRef.current = document.activeElement as HTMLElement | null;
    setDialog(kind);
  }, []);

  const closeDialog = useCallback(() => {
    setDialog(null);
    // Gỡ inert của nền ngay để trả focus được (cleanup của hộp thoại chạy sau).
    document.querySelectorAll("[data-dialog-inert]").forEach((n) => n.removeAttribute("inert"));
    const el = openerRef.current;
    if (el && el.isConnected) el.focus();
  }, []);

  const confirmSubmit = useCallback(() => {
    // submitMockExam tự đổi thành "timeout" nếu đã quá giờ trong lúc hộp thoại mở.
    setDialog(null);
    setExam((e) => (e ? submitMockExam(e, Date.now(), "manual") : e));
  }, []);

  const confirmExit = useCallback(() => {
    setDialog(null);
    router.push("/");
  }, [router]);

  const submit = useCallback(() => openDialog("submit"), [openDialog]);
  const exit = useCallback(() => {
    if (status === "playing") openDialog("exit");
    else router.push("/");
  }, [router, status, openDialog]);

  const retry = useCallback(() => {
    finalizedRef.current = null;
    setDialog(null);
    setPhase("loading");
    setRunKey((k) => k + 1);
  }, []);

  // Đề tự nộp (hết giờ) khi hộp thoại đang mở: đóng hộp thoại để lượt sau không hiện lại.
  useEffect(() => {
    if (status !== "playing") setDialog(null);
  }, [status]);

  if (phase === "loading") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-8" aria-live="polite">
        <p className="font-bold">Đang chuẩn bị đề thi thử…</p>
      </main>
    );
  }

  if (phase === "empty") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-8">
        <Card className="text-center">
          <h1 className="text-2xl font-black text-garden-ink">Đề thi thử</h1>
          <p className="mt-3 text-lg font-semibold text-garden-soil">
            Chưa có câu hỏi cho đề thi thử. Bé hãy học các bài trước nhé!
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Button onClick={() => router.push("/lessons/")}>Đi tới Bài học</Button>
            <Button variant="secondary" onClick={() => router.push("/")}>
              Về trang chủ
            </Button>
          </div>
        </Card>
      </main>
    );
  }

  if (phase === "result" && result) {
    return (
      <div className="bg-garden-sky min-h-screen">
        <MockExamResult
          {...result}
          onRetry={retry}
          onExit={() => router.push("/")}
        />
      </div>
    );
  }

  if (!exam || !current) return null;

  const promptImage =
    current.kind === "choice" || current.kind === "fill" ? current.promptImage : undefined;
  const cardListen = cardListenText(current);
  const answeredCount = Object.keys(exam.answersById).length;
  const unansweredCount = total - answeredCount;

  return (
    <div className="flex min-h-screen flex-col bg-garden-sky">
      <header className="border-b-2 border-garden-line bg-white/95 shadow-sm">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-2 lg:max-w-6xl lg:px-4">
          <button
            type="button"
            onClick={exit}
            aria-label="Thoát đề thi thử"
            className="eg-press flex h-12 min-w-12 items-center justify-center gap-1.5 rounded-full border-2 border-garden-line bg-white px-3 font-extrabold text-garden-ink shadow-press-soft hover:bg-garden-mint"
          >
            <span aria-hidden className="text-xl text-garden-deep">←</span>
            <span>Thoát</span>
          </button>
          <p className="text-lg font-black text-garden-ink">Đề thi thử</p>
          {/* TD-12: nút loa như thiết kế B, dùng chung cài đặt âm thanh của màn làm bài. */}
          <SoundToggle soundOn={soundOn} onToggle={toggleSound} />
        </div>
      </header>

      {/* Desktop (lg+): 2 cột, danh sách câu + Nộp bài neo ở cột phải (sticky). Mobile: 1 cột như cũ. */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-4 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="inline-flex min-h-[44px] items-center rounded-full bg-white px-4 text-base font-black text-garden-ink shadow-sm">
              Câu {index + 1} / {total}
            </p>
            <TimerRing remainingSeconds={remainingSec} totalSeconds={CONFIG.durationSeconds} />
          </div>
          <p className="sr-only" role="status" aria-live="polite">
            {live}
          </p>

          <section className="eg-card mb-4 p-5" aria-labelledby="mock-prompt">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h1
                  id="mock-prompt"
                  lang={enLang(current.promptEn)}
                  className="text-2xl font-black leading-snug text-garden-ink"
                >
                  {current.promptEn ?? current.promptVi}
                </h1>
                {(current.kind === "choice" || current.kind === "picture-choice" || current.kind === "fill") && (
                  <p className="mt-2 text-xl font-bold text-garden-deep" lang={enLang(current.questionEn)}>
                    {current.questionEn}
                  </p>
                )}
              </div>
              {cardListen && <AudioButton key={current.id} text={cardListen} variant="round" />}
            </div>
            {promptImage && (
              <div className="mt-4 flex justify-center">
                <div className="flex h-40 w-40 items-center justify-center rounded-3xl border-2 border-garden-line bg-garden-mint/60 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={promptImage.asset} alt={promptImage.alt} className="h-full w-full object-contain" />
                </div>
              </div>
            )}
          </section>

          <div className="pb-4">
            <QuestionRenderer
              question={current}
              draft={draft}
              onDraftChange={setDraft}
              locked={false}
              audioFallback={fallbackIds.includes(current.id)}
              onUseFallback={() => setFallbackIds((ids) => [...ids, current.id])}
            />
          </div>

          <Button
            size="lg"
            onClick={commit}
            disabled={!draft}
            className="w-full disabled:bg-garden-deep/70 disabled:text-white disabled:opacity-100"
          >
            {exam.answersById[current.id] ? "Đổi đáp án" : "Chốt đáp án"}
          </Button>
          {!draft && (
            <p className="mt-2 text-center text-sm font-bold text-garden-soil">Chọn một đáp án trước nhé</p>
          )}
        </div>

        <nav
          aria-label="Danh sách câu hỏi"
          className="mt-5 rounded-[28px] bg-white p-3 shadow-sm lg:sticky lg:top-4 lg:mt-0"
        >
          <ol className="flex flex-wrap justify-center gap-1">
            {questions.map((q, i) => {
              const done = Boolean(exam.answersById[q.id]);
              const isCur = i === index;
              return (
                <li key={q.id}>
                  <button
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-current={isCur ? "step" : undefined}
                    aria-label={`Câu ${i + 1}${done ? ", đã làm" : ", chưa làm"}`}
                    className={`flex h-11 w-11 items-center justify-center rounded-full text-sm font-black tabular-nums ${
                      isCur
                        ? "bg-garden-deep text-white ring-4 ring-garden-grass/40"
                        : done
                        ? "bg-garden-grass text-white"
                        : "border-2 border-dashed border-[#a9bdb1] bg-white text-garden-ink"
                    }`}
                  >
                    {done && !isCur ? "✓" : i + 1}
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-center text-sm font-bold text-garden-soil">
            Đã làm {answeredCount}/{total} câu
          </p>
          <Button variant="sun" size="lg" onClick={submit} className="mt-3 w-full">
            Nộp bài ▷
          </Button>
        </nav>
        <div className="h-6 lg:col-span-2" />
      </main>
      {dialog && (
        <ConfirmDialog
          title={dialog === "submit" ? "Nộp bài?" : "Thoát đề thi?"}
          message={
            dialog === "submit"
              ? unansweredCount > 0
                ? `Còn ${unansweredCount} câu chưa làm. Nộp luôn nhé?`
                : "Bé đã làm hết rồi. Nộp bài nhé?"
              : "Thoát sẽ bỏ bài thi này."
          }
          confirmLabel={dialog === "submit" ? "Nộp bài" : "Thoát"}
          cancelLabel={dialog === "submit" ? "Làm tiếp" : "Ở lại"}
          onConfirm={dialog === "submit" ? confirmSubmit : confirmExit}
          onCancel={closeDialog}
        />
      )}
    </div>
  );
}

function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
    // Nền ngoài hộp thoại: inert + aria-hidden; gỡ lại khi đóng.
    const changed: Array<{ el: Element; ariaHidden: string | null; inert: boolean }> = [];
    let node: Element | null = overlayRef.current;
    while (node && node !== document.body) {
      const parent: Element | null = node.parentElement;
      if (!parent) break;
      for (const sib of Array.from(parent.children)) {
        if (sib === node) continue;
        changed.push({
          el: sib,
          ariaHidden: sib.getAttribute("aria-hidden"),
          inert: sib.hasAttribute("inert"),
        });
        sib.setAttribute("inert", "");
        if (!changed[changed.length - 1].inert) sib.setAttribute("data-dialog-inert", "");
        sib.setAttribute("aria-hidden", "true");
      }
      node = parent;
    }
    return () => {
      for (const c of changed) {
        if (!c.inert) {
          c.el.removeAttribute("inert");
          c.el.removeAttribute("data-dialog-inert");
        }
        if (c.ariaHidden === null) c.el.removeAttribute("aria-hidden");
        else c.el.setAttribute("aria-hidden", c.ariaHidden);
      }
    };
  }, []);
  const onOverlayMouseDown = (e: React.MouseEvent) => {
    if (e.target === overlayRef.current) {
      e.preventDefault();
      cancelRef.current?.focus();
    }
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onCancel();
      return;
    }
    if (e.key === "Tab") {
      const btns = boxRef.current?.querySelectorAll<HTMLButtonElement>("button");
      if (!btns || btns.length === 0) return;
      const first = btns[0];
      const last = btns[btns.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onKeyDown={onKeyDown}
      onMouseDown={onOverlayMouseDown}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mock-dialog-title"
        aria-describedby="mock-dialog-desc"
        className="eg-card w-full max-w-sm p-5 text-center"
      >
        <h2 id="mock-dialog-title" className="text-2xl font-black text-garden-ink">
          {title}
        </h2>
        <p id="mock-dialog-desc" className="mt-2 text-lg font-semibold text-garden-soil">
          {message}
        </p>
        <div className="mt-4 flex flex-col gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="eg-press min-h-[48px] rounded-full border-2 border-garden-line bg-white px-4 text-lg font-extrabold text-garden-ink"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="eg-press min-h-[48px] rounded-full bg-garden-deep px-4 text-lg font-extrabold text-white"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
