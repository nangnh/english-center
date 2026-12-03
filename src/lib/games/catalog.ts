// Danh mục 4 trò của Góc chơi. Tên trò lấy từ strings.ts (chờ GATE-CONTENT).
// lessonsFor(game): trò từ = mọi bài; trò câu = bài có câu nguồn đã duyệt (C-1, C-2).
import type { GameId, GameKind, LessonId } from "@/types/games";
import { GAME_IDS } from "@/types/games";
import { LESSONS } from "@/data";
import { lessonsWithSentences } from "./sentenceSources";
import { GAME_NAMES_EN } from "./strings";

export interface GameCatalogEntry {
  id: GameId;
  /** Tên trò tiếng Anh (từ strings.ts). */
  nameEn: string;
  kind: GameKind;
  /** Icon trang trí (aria-hidden). */
  icon: string;
}

const KIND: Readonly<Record<GameId, GameKind>> = {
  pairs: "word",
  "listen-find": "word",
  "quick-sentences": "sentence",
  "missing-word": "sentence",
};

const ICON: Readonly<Record<GameId, string>> = {
  pairs: "🃏",
  "listen-find": "👂",
  "quick-sentences": "🧩",
  "missing-word": "✏️",
};

/** 4 trò theo thứ tự trạm trên đường đua. */
export const GAME_CATALOG: readonly GameCatalogEntry[] = GAME_IDS.map((id) => ({
  id,
  nameEn: GAME_NAMES_EN[id],
  kind: KIND[id],
  icon: ICON[id],
}));

export function getGameEntry(game: GameId): GameCatalogEntry {
  return GAME_CATALOG.find((g) => g.id === game) ?? GAME_CATALOG[0];
}

/** Một bài chọn được trong sheet: unit và titleEn là dữ liệu thật từ lessons.json. */
export interface GameLessonOption {
  id: LessonId;
  unit: number;
  titleEn: string;
}

const ALL_LESSON_OPTIONS: readonly GameLessonOption[] = [...LESSONS]
  .sort((a, b) => a.unit - b.unit)
  .map((l) => ({ id: l.id as LessonId, unit: l.unit, titleEn: l.titleEn }));

/** C-2: Xếp câu nhanh không có lesson-13 (ẩn bài này khỏi trò). */
const HIDDEN_LESSONS: Readonly<Partial<Record<GameId, readonly LessonId[]>>> = {
  "quick-sentences": ["lesson-13"],
};

const optionsCache = new Map<GameId, readonly GameLessonOption[]>();

/**
 * Các bài chơi được cho một trò (theo thứ tự Unit).
 * - Trò từ: mọi bài.
 * - Trò câu: chỉ bài có câu nguồn cho trò đó (lessonsWithSentences); Xếp câu nhanh ẩn lesson-13.
 */
export function lessonsFor(game: GameId): readonly GameLessonOption[] {
  const cached = optionsCache.get(game);
  if (cached) return cached;
  let out: readonly GameLessonOption[] = ALL_LESSON_OPTIONS;
  if (KIND[game] === "sentence") {
    const withSentences = new Set<string>(lessonsWithSentences(game));
    const hidden = HIDDEN_LESSONS[game] ?? [];
    out = ALL_LESSON_OPTIONS.filter((o) => withSentences.has(o.id) && !hidden.includes(o.id));
  }
  optionsCache.set(game, out);
  return out;
}

/** Bài `lessonId` có chơi được ở trò `game` không (dùng làm `eligible` cho resolveSelection). */
export function isLessonEligible(game: GameId, lessonId: string): boolean {
  return lessonsFor(game).some((o) => o.id === lessonId);
}

/** Nhãn bài: "Unit {unit}: {titleEn}". */
export function lessonLabel(option: Pick<GameLessonOption, "unit" | "titleEn">): string {
  return `Unit ${option.unit}: ${option.titleEn}`;
}

/** URL màn chơi (site tĩnh, trailingSlash). */
export function gamePlayHref(game: GameId, selection: string): string {
  return `/games/play/?game=${encodeURIComponent(game)}&lesson=${encodeURIComponent(selection)}`;
}
