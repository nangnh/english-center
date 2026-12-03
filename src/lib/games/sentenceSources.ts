// Câu nguồn của trò luyện câu (Xếp câu nhanh, Câu thiếu từ), theo GATE-CONTENT C-1…C-5b.
// src/data/game-sentences.json chỉ chứa tham chiếu đã duyệt; văn bản câu đọc nguyên văn
// từ LESSON_QUESTIONS theo trường nguồn. Không viết câu mới.
import type { GameId, LessonId } from "@/types/games";
import { LESSON_QUESTIONS } from "@/data";
import gameSentencesJson from "@/data/game-sentences.json";

/** Trò dùng câu nguồn. */
export type SentenceGameId = Extract<GameId, "quick-sentences" | "missing-word">;

/** Trường nguồn: thẻ `words` + `endPunctuation` (sentence-builder) hoặc `explanationEn`. */
export type SentenceField = "words+endPunctuation" | "explanationEn";

/** Một tham chiếu đã duyệt trong game-sentences.json. */
export interface GameSentenceRef {
  sourceQuestionId: string;
  field: SentenceField;
  lessonId: LessonId;
  games: SentenceGameId[];
  blankWord: string;
}

/** Câu nguồn đã dựng. */
export interface BuiltSentenceSource {
  sourceQuestionId: string;
  lessonId: LessonId;
  text: string;
  blankWord: string;
}

export const GAME_SENTENCE_REFS: readonly GameSentenceRef[] =
  gameSentencesJson as unknown as GameSentenceRef[];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Số lần `word` xuất hiện trong `text` theo ranh giới từ, không phân biệt hoa/thường. */
function countWord(text: string, word: string): number {
  const re = new RegExp(`(?<![\\p{L}\\p{N}'’-])${escapeRegExp(word)}(?![\\p{L}\\p{N}'’-])`, "giu");
  return [...text.matchAll(re)].length;
}

function readText(ref: GameSentenceRef, q: Record<string, unknown>): string {
  if (ref.field === "words+endPunctuation") {
    const words = q.words;
    const end = q.endPunctuation;
    if (
      !Array.isArray(words) ||
      words.length === 0 ||
      !words.every((w) => typeof w === "string" && w.length > 0) ||
      typeof end !== "string" ||
      end.length === 0
    ) {
      throw new Error(`game-sentences: ${ref.sourceQuestionId} thiếu words/endPunctuation`);
    }
    return `${(words as string[]).join(" ")}${end}`;
  }
  if (ref.field === "explanationEn") {
    const text = q.explanationEn;
    if (typeof text !== "string" || text.trim().length === 0) {
      throw new Error(`game-sentences: ${ref.sourceQuestionId} thiếu explanationEn`);
    }
    return text;
  }
  throw new Error(`game-sentences: ${ref.sourceQuestionId} có trường nguồn lạ "${String(ref.field)}"`);
}

/** Dựng một câu nguồn từ tham chiếu. Ném lỗi nếu id/trường thiếu, lệch bài hoặc từ che không xuất hiện đúng một lần. */
export function buildSentenceSource(ref: GameSentenceRef): BuiltSentenceSource {
  const q = LESSON_QUESTIONS.find((x) => x.id === ref.sourceQuestionId);
  if (!q) throw new Error(`game-sentences: không có câu ${ref.sourceQuestionId}`);
  if (q.lessonId !== ref.lessonId) {
    throw new Error(
      `game-sentences: ${ref.sourceQuestionId} thuộc ${String(q.lessonId)}, không phải ${ref.lessonId}`,
    );
  }
  const text = readText(ref, q as unknown as Record<string, unknown>);
  const n = countWord(text, ref.blankWord);
  if (n !== 1) {
    throw new Error(
      `game-sentences: "${ref.blankWord}" xuất hiện ${n} lần trong ${ref.sourceQuestionId} ("${text}")`,
    );
  }
  return { sourceQuestionId: ref.sourceQuestionId, lessonId: ref.lessonId, text, blankWord: ref.blankWord };
}

let cache: BuiltSentenceSource[] | null = null;

/** Mọi câu nguồn đã dựng (theo thứ tự trong game-sentences.json). */
function allBuilt(): BuiltSentenceSource[] {
  if (!cache) cache = GAME_SENTENCE_REFS.map(buildSentenceSource);
  return cache;
}

/** Câu nguồn của trò `game` thuộc các bài `lessonIds` (giữ thứ tự dữ liệu). */
export function sourcesFor(game: GameId, lessonIds: readonly string[]): BuiltSentenceSource[] {
  const wanted = new Set(lessonIds);
  const built = allBuilt();
  return GAME_SENTENCE_REFS.flatMap((ref, i) =>
    (ref.games as readonly GameId[]).includes(game) && wanted.has(ref.lessonId) ? [built[i]] : [],
  );
}

/** Các bài có ít nhất một câu cho trò `game` (vd Xếp câu nhanh không có lesson-13, C-2). */
export function lessonsWithSentences(game: GameId): LessonId[] {
  const out: LessonId[] = [];
  for (const ref of GAME_SENTENCE_REFS) {
    if ((ref.games as readonly GameId[]).includes(game) && !out.includes(ref.lessonId)) {
      out.push(ref.lessonId);
    }
  }
  return out;
}
