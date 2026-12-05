"use client";
// Trang /sounds/?unit=N (run 2026-12-04-phonics-practice, T-12).
// unit → bộ âm (src/data/phonics.ts); sai → thông báo tiếng Việt + link về bài học.
// Xong lượt: lưu kết quả tốt nhất bằng khóa riêng (S-1 = b), trả isNewBest và
// thông báo lưu tạm/phục hồi cho phụ huynh (CR-05), hiện ở màn kết quả.
import Link from "next/link";
import { useCallback, useMemo } from "react";
import { useReviewStore } from "@/components/review/useReviewStore";
import { buttonClass } from "@/components/ui/Button";
import { getPhonicsSet } from "@/data/phonics";
import { phonicsLabel } from "@/lib/phonics/labels";
import { loadPhonicsStore, savePhonicsResult } from "@/lib/phonics/storage";
import { getLocalStorageSafe } from "@/lib/storage";
import type { PhonicsSet } from "@/types/phonics";
import {
  PhonicsClient,
  type PhonicsCompleteResult,
  type PhonicsLabelsEn,
} from "./PhonicsClient";

/** Chuỗi tiếng Anh đã duyệt ở GATE-CONTENT (C-8, 04/12/2026). Chỉ hiển thị, không đọc to. */
export const PHONICS_LABELS_EN: PhonicsLabelsEn = {
  steps: { meet: "Meet", find: "Find", odd: "Odd one out" },
  meetPrompt: "Listen and look.",
};

export function parseUnitParam(unitParam: string): number | null {
  const s = unitParam.trim();
  if (!/^\d{1,2}$/.test(s)) return null;
  return Number.parseInt(s, 10);
}

export function SoundsClient({ unitParam }: { unitParam: string }) {
  const unit = parseUnitParam(unitParam);
  const rawSet = unit === null ? undefined : getPhonicsSet(unit);

  // Thẻ âm hiển thị đúng nhãn C-2 (vd "qu", src/lib/phonics/labels.ts);
  // `sound` chỉ dùng để hiển thị trong PhonicsClient.
  const set = useMemo<PhonicsSet | undefined>(
    () =>
      rawSet
        ? { ...rawSet, sound: phonicsLabel({ id: rawSet.lessonId, phonics: rawSet.sound }) }
        : undefined,
    [rawSet]
  );

  const { markStudied } = useReviewStore();

  const handleComplete = useCallback((r: PhonicsCompleteResult) => {
    const kv = getLocalStorageSafe();
    // Đọc trước khi ghi để biết dữ liệu cũ có hỏng (đã phục hồi) hay không.
    const before = loadPhonicsStore(kv);
    const saved = savePhonicsResult(kv, {
      lessonId: r.lessonId,
      stars: r.stars,
      correct: r.correct,
      total: r.total,
      achievedAtMs: Date.now(),
    });
    // Ghi rơi về bộ nhớ tạm: đọc lại để lấy thông báo "chỉ giữ tạm".
    const message =
      saved.mode === "memory" ? (loadPhonicsStore(kv).message ?? before.message) : before.message;
    // Hoàn thành một lượt Luyện âm tính là ngày học cho chuỗi (P-14); không ghi sổ ôn tập.
    markStudied();
    return { isNewBest: saved.isNewBest, message };
  }, [markStudied]);

  if (!set) {
    return (
      <main className="mx-auto max-w-xl px-4 py-8 sm:px-6">
        <p role="alert" className="eg-card mb-4 p-5 text-lg font-bold text-garden-soil">
          Không tìm thấy bài luyện âm này. Bé chọn một bài học nhé.
        </p>
        <Link href="/lessons/" className={buttonClass("primary", "lg", "w-full text-xl")}>
          <span aria-hidden>📖</span> Về bài học
        </Link>
      </main>
    );
  }

  return (
    <PhonicsClient
      key={set.lessonId}
      set={set}
      backHref={`/lessons/?unit=${set.unit}`}
      labelsEn={PHONICS_LABELS_EN}
      onComplete={handleComplete}
    />
  );
}
