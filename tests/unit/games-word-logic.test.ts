// T-10 (REQ-9, REQ-10, REQ-11): pool từ, Lật thẻ, Nghe và tìm. Dữ liệu thật từ src/data.
import { describe, it, expect } from "vitest";
import { LESSONS } from "@/data";
import { createInitialProgress } from "@/lib/storage";
import { lessonRoundId } from "@/lib/badges";
import {
  DEFAULT_LESSON_ID,
  LESSON_IDS_IN_ORDER,
  learnedLessonIds,
  poolOf,
  resolveSelection,
  wordsOf,
  areConfusable,
} from "@/lib/games/lessonPool";
import {
  MAX_FACE_UP,
  buildBoard,
  createPairsState,
  dealBoard,
  flipCard,
  hideMismatch,
  isFaceUp,
  pickBoardWords,
  type PairsState,
} from "@/lib/games/pairs";
import { judge, nextItem, listenFindItemId } from "@/lib/games/listenFind";
import type { GameWord, LessonId } from "@/types/games";

const ALL_IDS = LESSONS.map((l) => l.id as LessonId);
const SEEDS = ["s1", "s2", "s3", "abc", "tom", "42", "x", "y", "z", "seed-final"];

function lessonWord(lessonId: string, en: string) {
  return LESSONS.find((l) => l.id === lessonId)?.words.find((w) => w.en === en);
}

/** Từ của game phải là đúng một từ thật trong bài nguồn, tranh/alt khớp chính từ đó. */
function expectRealWord(w: GameWord) {
  const src = lessonWord(w.lessonId, w.en);
  expect(src, `${w.lessonId}/${w.en}`).toBeDefined();
  expect(w.asset).toBe(src!.asset);
  expect(w.alt).toBe(src!.alt);
}

function progressWithLessons(ids: string[]) {
  const p = createInitialProgress();
  for (const id of ids) {
    p.bestByRound[lessonRoundId({ id })] = { score: 10, timeMs: 1000, achievedAtMs: 1 };
  }
  return p;
}

describe("lessonPool", () => {
  it("dữ liệu thật: 16 bài theo thứ tự Unit", () => {
    expect(LESSON_IDS_IN_ORDER.length).toBe(LESSONS.length);
    expect(LESSON_IDS_IN_ORDER[0]).toBe("lesson-01");
    expect(new Set(LESSON_IDS_IN_ORDER).size).toBe(LESSONS.length);
  });

  it("tiến bộ mới → Trộn = [lesson-01]", () => {
    const p = createInitialProgress();
    expect(learnedLessonIds(p)).toEqual([]);
    expect(DEFAULT_LESSON_ID).toBe("lesson-01");
    expect(resolveSelection("mix", p)).toEqual(["lesson-01"]);
    const pool = poolOf(resolveSelection("mix", p));
    expect(pool.map((w) => w.en)).toEqual(LESSONS.find((l) => l.id === "lesson-01")!.words.map((w) => w.en));
  });

  it("tiến bộ chỉ có vòng thi (không có bài học) → vẫn lesson-01", () => {
    const p = createInitialProgress();
    p.bestByRound["round-1"] = { score: 200, timeMs: 1, achievedAtMs: 1 };
    expect(resolveSelection("mix", p)).toEqual(["lesson-01"]);
  });

  it("có lượt lesson-03 + lesson-07 → Trộn chỉ từ 2 bài đó (không cần đạt điểm)", () => {
    const p = progressWithLessons(["lesson-07", "lesson-03"]);
    p.bestByRound[lessonRoundId({ id: "lesson-03" })].score = 0;
    expect(resolveSelection("mix", p)).toEqual(["lesson-03", "lesson-07"]);
    const pool = poolOf(resolveSelection("mix", p));
    const expected = ["lesson-03", "lesson-07"].flatMap((id) =>
      LESSONS.find((l) => l.id === id)!.words.map((w) => w.en)
    );
    expect(pool.map((w) => w.en).sort()).toEqual([...new Set(expected)].sort());
    for (const w of pool) {
      expect(["lesson-03", "lesson-07"]).toContain(w.lessonId);
      expectRealWord(w);
    }
  });

  it("chọn một bài → đúng bài đó; bài không tồn tại → []", () => {
    const p = progressWithLessons(["lesson-05"]);
    expect(resolveSelection("lesson-09", p)).toEqual(["lesson-09"]);
    expect(resolveSelection("lesson-99", p)).toEqual([]);
    expect(wordsOf("lesson-99")).toEqual([]);
  });

  it("eligible lọc bài cho trò; lesson-01 không được phép → bài được phép đầu tiên", () => {
    const p = createInitialProgress();
    const onlyFrom5 = (id: LessonId) => Number(id.slice(7)) >= 5;
    expect(resolveSelection("mix", p, undefined, { eligible: onlyFrom5 })).toEqual(["lesson-05"]);
    expect(resolveSelection("lesson-02", p, undefined, { eligible: onlyFrom5 })).toEqual([]);
  });

  it("mọi từ của mọi bài khớp words[].en, tranh khớp asset/alt của chính từ", () => {
    for (const lesson of LESSONS) {
      const ws = wordsOf(lesson.id);
      expect(ws.map((w) => w.en)).toEqual(lesson.words.map((w) => w.en));
      for (const w of ws) {
        expect(w.lessonId).toBe(lesson.id);
        expectRealWord(w);
      }
    }
  });

  it("poolOf bỏ từ trùng chữ", () => {
    const pool = poolOf([...ALL_IDS, ...ALL_IDS]);
    expect(new Set(pool.map((w) => w.en)).size).toBe(pool.length);
  });

  it("bike/riding là cặp dễ nhầm; cùng file tranh cũng dễ nhầm", () => {
    const bike = poolOf(ALL_IDS).find((w) => w.en === "bike");
    const riding = poolOf(ALL_IDS).find((w) => w.en === "riding");
    expect(bike).toBeDefined();
    expect(riding).toBeDefined();
    expect(areConfusable(bike!, riding!)).toBe(true);
    const a: GameWord = { lessonId: "lesson-01", en: "a", asset: "/x.svg", alt: "x" };
    const b: GameWord = { lessonId: "lesson-02", en: "b", asset: "/x.svg", alt: "x" };
    expect(areConfusable(a, b)).toBe(true);
    expect(areConfusable(a, a)).toBe(false);
  });
});

function boardsToCheck(): { label: string; state: PairsState }[] {
  const out: { label: string; state: PairsState }[] = [];
  for (const id of ALL_IDS) {
    out.push({ label: id, state: buildBoard(poolOf([id]), id, "seed", 0) });
  }
  const mixPool = poolOf(ALL_IDS);
  SEEDS.forEach((s, i) => out.push({ label: `mix:${s}`, state: buildBoard(mixPool, "mix", s, i) }));
  return out;
}

describe("Lật thẻ (pairs)", () => {
  it("mỗi từ đúng một thẻ chữ + một thẻ tranh; từ/tranh thật; không có cặp dễ nhầm", () => {
    for (const { label, state } of boardsToCheck()) {
      expect(state.cards.length, label).toBeGreaterThan(0);
      const keys = [...new Set(state.cards.map((c) => c.pairKey))];
      expect(state.cards.length, label).toBe(keys.length * 2);
      for (const k of keys) {
        const cs = state.cards.filter((c) => c.pairKey === k);
        expect(cs.map((c) => c.face).sort(), label).toEqual(["picture", "word"]);
        for (const c of cs) {
          expect(c.word.en).toBe(k);
          expectRealWord(c.word);
        }
      }
      expect(new Set(state.cards.map((c) => c.cardId)).size).toBe(state.cards.length);
      const words = keys.map((k) => state.cards.find((c) => c.pairKey === k)!.word);
      for (let i = 0; i < words.length; i++)
        for (let j = i + 1; j < words.length; j++)
          expect(areConfusable(words[i], words[j]), `${label}: ${words[i].en}/${words[j].en}`).toBe(false);
    }
  });

  it("một bài: dùng mọi từ của bài (lesson-13 có 4 cặp)", () => {
    for (const lesson of LESSONS) {
      const words = pickBoardWords(poolOf([lesson.id]), lesson.id as LessonId, "s");
      expect(words.map((w) => w.en).sort()).toEqual(lesson.words.map((w) => w.en).sort());
    }
  });

  it("Trộn: 4 cặp khác nhau khi pool đủ; dealBoard bỏ từ trùng", () => {
    const pool = poolOf(ALL_IDS);
    for (const s of SEEDS) expect(pickBoardWords(pool, "mix", s).length).toBe(4);
    const w = wordsOf("lesson-01")[0];
    expect(dealBoard([w, w], "s").length).toBe(2);
  });

  it("X+X (chữ + tranh) khớp, giữ mở, không lật lại", () => {
    const state0 = buildBoard(poolOf(["lesson-01"]), "lesson-01", "s", 0);
    const key = state0.cards[0].pairKey;
    const wordId = `${key}:word`;
    const picId = `${key}:picture`;
    const a = flipCard(state0, wordId);
    expect(a.result.kind).toBe("first");
    const b = flipCard(a.state, picId);
    expect(b.result).toEqual({ kind: "match", word: expect.objectContaining({ en: key }) });
    expect(b.state.faceUp).toEqual([]);
    expect(b.state.matched.sort()).toEqual([picId, wordId].sort());
    expect(isFaceUp(b.state, wordId)).toBe(true);
    expect(isFaceUp(b.state, picId)).toBe(true);
    // Thẻ đã khớp không lật lại.
    const c = flipCard(b.state, wordId);
    expect(c.result.kind).toBe("ignored");
    expect(c.state).toBe(b.state);
  });

  it("X+Y không khớp; không lật quá 2; hideMismatch úp lại", () => {
    const s0 = buildBoard(poolOf(["lesson-01"]), "lesson-01", "s", 0);
    const keys = [...new Set(s0.cards.map((c) => c.pairKey))];
    const [x, y, z] = keys;
    const a = flipCard(s0, `${x}:word`);
    const b = flipCard(a.state, `${y}:picture`);
    expect(b.result.kind).toBe("mismatch");
    expect(b.state.faceUp.length).toBe(MAX_FACE_UP);
    expect(b.state.matched).toEqual([]);
    // Thẻ thứ 3 bị bỏ qua.
    const c = flipCard(b.state, `${z}:word`);
    expect(c.result.kind).toBe("ignored");
    expect(c.state.faceUp.length).toBe(2);
    const hidden = hideMismatch(b.state);
    expect(hidden.faceUp).toEqual([]);
    expect(isFaceUp(hidden, `${x}:word`)).toBe(false);
  });

  it("hai thẻ chữ cùng từ không có (mỗi mặt một thẻ); lật lại thẻ đang mở bị bỏ qua", () => {
    const s0 = buildBoard(poolOf(["lesson-02"]), "lesson-02", "s", 0);
    const id = s0.cards[0].cardId;
    const a = flipCard(s0, id);
    expect(flipCard(a.state, id).result.kind).toBe("ignored");
    expect(flipCard(a.state, "not-a-card").result.kind).toBe("ignored");
  });

  it("tìm hết cặp → boardCleared; bàn rỗng đã xong", () => {
    let s = buildBoard(poolOf(["lesson-13"]), "lesson-13", "s", 0);
    for (const k of new Set(s.cards.map((c) => c.pairKey))) {
      s = flipCard(s, `${k}:picture`).state;
      s = flipCard(s, `${k}:word`).state;
    }
    expect(s.boardCleared).toBe(true);
    expect(s.matched.length).toBe(8);
    expect(flipCard(s, s.cards[0].cardId).result.kind).toBe("ignored");
    expect(createPairsState([]).boardCleared).toBe(true);
  });
});

describe("Nghe và tìm (listen-find)", () => {
  function checkItem(pool: GameWord[], seed: string, prev?: string | null) {
    const item = nextItem(pool, seed, prev)!;
    expect(item).not.toBeNull();
    const n = item.options.length;
    expect(n).toBeGreaterThanOrEqual(3);
    expect(n).toBeLessThanOrEqual(4);
    // Đúng một tranh đúng.
    expect(item.options.filter((o) => judge(item, o)).length).toBe(1);
    expect(item.options.filter((o) => o.en === item.target.en).length).toBe(1);
    // Nhiễu khác nhau, khác đích, cùng bài, tranh không trùng/dễ nhầm.
    expect(new Set(item.options.map((o) => o.en)).size).toBe(n);
    expect(new Set(item.options.map((o) => o.asset)).size).toBe(n);
    for (const o of item.options) {
      expect(o.lessonId).toBe(item.target.lessonId);
      expectRealWord(o);
      if (o.en !== item.target.en) expect(areConfusable(o, item.target)).toBe(false);
    }
    expect(pool.some((w) => w.en === item.target.en)).toBe(true);
    return item;
  }

  it("mỗi bài, nhiều seed: đúng một tranh đúng, nhiễu khác nhau cùng bài, 3–4 tranh", () => {
    for (const id of ALL_IDS) for (const s of SEEDS) checkItem(poolOf([id]), s);
  });

  it("Trộn nhiều bài: nhiễu vẫn cùng bài với từ đích", () => {
    const pool = poolOf(["lesson-03", "lesson-07"]);
    for (const s of SEEDS) checkItem(pool, s);
    const all = poolOf(ALL_IDS);
    for (const s of SEEDS) checkItem(all, s);
  });

  it("câu kế tiếp không trùng câu trước khi pool > 1 từ", () => {
    const pool = poolOf(["lesson-01"]);
    let prev: string | null = null;
    for (const s of SEEDS) {
      const item = checkItem(pool, s, prev);
      if (prev) expect(item.itemId).not.toBe(prev);
      expect(item.itemId).toBe(listenFindItemId(item.target));
      prev = item.itemId;
    }
  });

  it("judge: tranh đích đúng, tranh nhiễu sai, chuỗi en cũng chấm", () => {
    const item = nextItem(poolOf(["lesson-04"]), "s")!;
    for (const o of item.options) expect(judge(item, o)).toBe(o.en === item.target.en);
    expect(judge(item, item.target.en)).toBe(true);
    expect(judge(item, "nope")).toBe(false);
    expect(judge(item, { ...item.target, asset: "/other.svg" })).toBe(false);
  });

  it("pool rỗng → null", () => {
    expect(nextItem([], "s")).toBeNull();
  });
});
