"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getLocalStorageSafe, type KeyValueStore } from "@/lib/storage";
import { recordReviewOutcome, recordWrong } from "@/lib/review/book";
import { dayKey } from "@/lib/review/day";
import { markStudyDay } from "@/lib/review/streak";
import {
  REVIEW_STORAGE_KEY,
  createEmptyReviewStore,
  loadReviewStore,
  updateReviewStore,
  type ReviewStorageMode,
} from "@/lib/review/storage";
import type { ReviewOutcome, ReviewStore } from "@/types/review";

export interface UseReviewStore {
  /** false trước khi mount và nạp xong (tránh hydration mismatch). */
  ready: boolean;
  store: ReviewStore;
  mode: ReviewStorageMode;
  /** Thông báo tiếng Việt cho phụ huynh (bộ nhớ tạm hoặc đã phục hồi). */
  message?: string;
  /** Thời điểm (ms) lúc nạp/ghi gần nhất; 0 trước khi ready. Dùng để tính ngày, không gọi Date.now khi render. */
  nowMs: number;
  /** Đọc–gộp–ghi tùy ý (updateReviewStore). */
  update: (fn: (s: ReviewStore) => ReviewStore) => ReviewStore;
  /** Ghi một câu sai (lượt học thường). */
  recordWrongAnswer: (qid: string, focusPairIds?: readonly string[]) => void;
  /** Ghi kết quả một câu trong lượt ôn; trả true nếu câu ra khỏi sổ. */
  recordOutcome: (qid: string, outcome: ReviewOutcome) => boolean;
  /** Đánh dấu hôm nay là ngày học (cập nhật chuỗi). */
  markStudied: () => void;
  /** Đánh dấu xong lượt ôn hôm nay (cũng tính là ngày học). */
  markReviewDone: () => void;
  reload: () => void;
}

export function useReviewStore(): UseReviewStore {
  const [ready, setReady] = useState(false);
  const [store, setStore] = useState<ReviewStore>(() => createEmptyReviewStore());
  const [mode, setMode] = useState<ReviewStorageMode>("persistent");
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [nowMs, setNowMs] = useState(0);
  const kvRef = useRef<KeyValueStore | null>(null);

  const reload = useCallback(() => {
    kvRef.current = getLocalStorageSafe();
    const res = loadReviewStore(kvRef.current);
    setStore(res.store);
    setMode(res.mode);
    setMessage(res.message);
    setNowMs(Date.now());
    setReady(true);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // Tab khác ghi cùng khóa thì nạp lại.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === REVIEW_STORAGE_KEY) reload();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [reload]);

  const update = useCallback((fn: (s: ReviewStore) => ReviewStore): ReviewStore => {
    const res = updateReviewStore(kvRef.current, fn);
    setStore(res.store);
    setMode(res.mode);
    if (res.mode === "memory") {
      setMessage(loadReviewStore(kvRef.current).message);
    }
    setNowMs(Date.now());
    return res.store;
  }, []);

  const recordWrongAnswer = useCallback(
    (qid: string, focusPairIds?: readonly string[]) => {
      const now = Date.now();
      update((s) => recordWrong(s, qid, now, focusPairIds));
    },
    [update],
  );

  const recordOutcome = useCallback(
    (qid: string, outcome: ReviewOutcome): boolean => {
      const now = Date.now();
      let graduated = false;
      update((s) => {
        const r = recordReviewOutcome(s, qid, outcome, now);
        graduated = r.graduated;
        return r.store;
      });
      return graduated;
    },
    [update],
  );

  const markStudied = useCallback(() => {
    const now = Date.now();
    update((s) => markStudyDay(s, now));
  }, [update]);

  const markReviewDone = useCallback(() => {
    const now = Date.now();
    update((s) => ({ ...markStudyDay(s, now), lastReviewDoneDay: dayKey(now) }));
  }, [update]);

  return {
    ready,
    store,
    mode,
    message,
    nowMs,
    update,
    recordWrongAnswer,
    recordOutcome,
    markStudied,
    markReviewDone,
    reload,
  };
}
