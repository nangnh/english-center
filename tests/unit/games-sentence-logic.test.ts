// T-15 (REQ-12, REQ-13): logic Xếp câu nhanh + Câu thiếu từ trên CÂU GIẢ và BÀI GIẢ.
// Không phụ thuộc dữ liệu thật: LESSONS được thay bằng bài giả (vi.mock "@/data").
import { describe, it, expect, vi } from "vitest";

const FAKE = vi.hoisted(() => {
  const w = (en: string) => ({ en, asset: `/illustrations/fake-${en}.svg`, alt: `fake picture of ${en}` });
  return {
    lessons: [
      { id: "lesson-02", unit: 2, titleEn: "Fake A", phonics: "b", words: ["bike", "kite", "ball", "doll", "yo-yos"].map(w) },
      { id: "lesson-11", unit: 11, titleEn: "Fake B", phonics: "r", words: ["riding", "running", "singing"].map(w) },
    ],
  };
});

vi.mock("@/data", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/data")>();
  return { ...orig, LESSONS: FAKE.lessons };
});

import {
  assemble,
  buildTiles,
  dedupeSentences,
  isCorrectOrder,
  nextSentence,
  toQuickSentenceItem,
  tokenize,
  type SentenceDeckState,
  type SentenceSource,
} from "@/lib/games/quickSentences";
import {
  MISSING_WORD_OPTION_COUNT,
  buildMissingWordItem,
  fill,
  isCorrectChoice,
  maskSentence,
  missingWordItemId,
  nextMissingWord,
  pictureOf,
  type MissingWordSource,
} from "@/lib/games/missingWord";
import type { LessonId } from "@/types/games";

const SEEDS = ["s1", "s2", "s3", "abc", "tom", "42", "x", "y", "z", "seed-final"];

function src(id: string, lessonId: string, text: string): SentenceSource {
  return { sourceQuestionId: id, lessonId: lessonId as LessonId, text };
}

// Câu giả (không phải nội dung dạy học), có ?, !, He's, yo-yos, thẻ trùng chữ.
const S_HES = src("q-hes", "lesson-02", "He's riding a bike.");
const S_YOYO = src("q-yoyo", "lesson-02", "I have two yo-yos!");
const S_WHAT = src("q-what", "lesson-02", "What's this?");
const S_DUP_TILE = src("q-dup-tile", "lesson-02", "Run a lap a day.");
const S_KITE = src("q-kite", "lesson-11", "Is it a kite?");

const EXPECTED_TILES: Record<string, string[]> = {
  [S_HES.text]: ["He's", "riding", "a", "bike", "."],
  [S_YOYO.text]: ["I", "have", "two", "yo-yos", "!"],
  [S_WHAT.text]: ["What's", "this", "?"],
  [S_DUP_TILE.text]: ["Run", "a", "lap", "a", "day", "."],
  [S_KITE.text]: ["Is", "it", "a", "kite", "?"],
};
const ALL_SOURCES = [S_HES, S_YOYO, S_WHAT, S_DUP_TILE, S_KITE];

/** Mọi hoán vị (khác nhau theo chuỗi chữ) của dãy thẻ. */
function distinctPermutations(tiles: string[]): string[][] {
  const out = new Map<string, string[]>();
  const rec = (rest: string[], acc: string[]) => {
    if (rest.length === 0) {
      out.set(JSON.stringify(acc), acc);
      return;
    }
    rest.forEach((t, i) => rec([...rest.slice(0, i), ...rest.slice(i + 1)], [...acc, t]));
  };
  rec(tiles, []);
  return [...out.values()];
}

describe("Xếp câu nhanh: tách và ghép thẻ", () => {
  it("tách thẻ: dấu câu cuối là thẻ riêng, giữ He's / yo-yos / hoa thường", () => {
    for (const s of ALL_SOURCES) {
      expect(tokenize(s.text), s.text).toEqual(EXPECTED_TILES[s.text]);
      expect(toQuickSentenceItem(s).tiles).toEqual(EXPECTED_TILES[s.text]);
    }
  });

  it("ghép thẻ theo thứ tự nguồn = đúng chuỗi câu nguồn", () => {
    for (const s of ALL_SOURCES) {
      expect(assemble(tokenize(s.text))).toBe(s.text);
    }
  });

  it("item giữ nguyên text, sourceQuestionId, lessonId của câu nguồn", () => {
    const item = toQuickSentenceItem(S_YOYO);
    expect(item).toMatchObject({
      kind: "quick-sentence",
      sourceQuestionId: "q-yoyo",
      lessonId: "lesson-02",
      text: "I have two yo-yos!",
    });
  });
});

describe("Xếp câu nhanh: chỉ một thứ tự đúng", () => {
  it("thử hết hoán vị (câu ≤ 6 thẻ): chỉ thứ tự nguồn đúng, mọi hoán vị khác sai", () => {
    for (const s of ALL_SOURCES) {
      const item = toQuickSentenceItem(s);
      expect(item.tiles.length).toBeLessThanOrEqual(6);
      const perms = distinctPermutations(item.tiles);
      const correct = perms.filter((p) => isCorrectOrder(item, p));
      expect(correct, s.text).toEqual([item.tiles]);
      // Câu có 2 thẻ "a" thì số hoán vị phân biệt = 6!/2!.
      if (s === S_DUP_TILE) expect(perms.length).toBe(360);
    }
  });

  it("thiếu thẻ, thừa thẻ, sai hoa/thường hoặc thiếu dấu câu đều sai", () => {
    const item = toQuickSentenceItem(S_HES);
    expect(isCorrectOrder(item, ["He's", "riding", "a", "bike"])).toBe(false);
    expect(isCorrectOrder(item, ["He's", "riding", "a", "bike", ".", "."])).toBe(false);
    expect(isCorrectOrder(item, ["he's", "riding", "a", "bike", "."])).toBe(false);
    expect(isCorrectOrder(item, [])).toBe(false);
  });

  it("buildTiles: đủ thẻ (cả thẻ trùng chữ), tileId riêng, ổn định theo seed, khác thứ tự nguồn", () => {
    for (const s of ALL_SOURCES) {
      const item = toQuickSentenceItem(s);
      for (const seed of SEEDS) {
        const tiles = buildTiles(item, seed);
        expect([...tiles.map((t) => t.text)].sort()).toEqual([...item.tiles].sort());
        expect(new Set(tiles.map((t) => t.tileId)).size).toBe(item.tiles.length);
        expect(tiles.map((t) => t.text)).not.toEqual(item.tiles);
        expect(buildTiles(item, seed)).toEqual(tiles);
        expect(isCorrectOrder(item, tiles)).toBe(false);
      }
    }
  });

  it("xếp thẻ (object SentenceTile) về đúng thứ tự nguồn → đúng; đổi hai thẻ trùng chữ \"a\" vẫn đúng", () => {
    const item = toQuickSentenceItem(S_DUP_TILE);
    const tiles = buildTiles(item, "s1");
    const pool = [...tiles];
    const arranged = item.tiles.map((text) => {
      const i = pool.findIndex((t) => t.text === text);
      return pool.splice(i, 1)[0];
    });
    expect(isCorrectOrder(item, arranged)).toBe(true);
    const aIdx = arranged.map((t, i) => (t.text === "a" ? i : -1)).filter((i) => i >= 0);
    const swapped = [...arranged];
    [swapped[aIdx[0]], swapped[aIdx[1]]] = [swapped[aIdx[1]], swapped[aIdx[0]]];
    expect(swapped[aIdx[0]].tileId).not.toBe(arranged[aIdx[0]].tileId);
    expect(isCorrectOrder(item, swapped)).toBe(true);
    expect(assemble(swapped.map((t) => t.text))).toBe(S_DUP_TILE.text);
  });
});

describe("Xếp câu nhanh: gộp câu trùng chữ", () => {
  it("cùng text khác bài → giữ một câu, ưu tiên bài nhỏ hơn; giữ thứ tự xuất hiện", () => {
    const late = src("q-late", "lesson-11", "She's riding a bike.");
    const early = src("q-early", "lesson-02", "She's riding a bike.");
    const other = src("q-other", "lesson-11", "Is it a kite?");
    const out = dedupeSentences([late, other, early]);
    expect(out.map((s) => s.sourceQuestionId)).toEqual(["q-early", "q-other"]);
  });

  it("cùng text cùng bài → giữ câu xuất hiện trước", () => {
    const a = src("q-a", "lesson-02", "What's this?");
    const b = src("q-b", "lesson-02", "What's this?");
    expect(dedupeSentences([a, b]).map((s) => s.sourceQuestionId)).toEqual(["q-a"]);
  });

  it("nextSentence không bao giờ ra câu trùng chữ đã bị gộp", () => {
    const dupLate = src("q-dup-late", "lesson-11", S_HES.text);
    const sources = [dupLate, ...ALL_SOURCES];
    let state: SentenceDeckState | null = null;
    for (let i = 0; i < 60; i += 1) {
      const r = nextSentence(sources, "seed", state);
      expect(r).not.toBeNull();
      expect(r!.item.sourceQuestionId).not.toBe("q-dup-late");
      state = r!.state;
    }
  });
});

describe("Xếp câu nhanh: xoay vòng, không lặp liền kề", () => {
  it("nhiều vòng: mỗi vòng đủ mọi câu một lần, hai câu liền nhau không trùng", () => {
    for (const seed of SEEDS) {
      let state: SentenceDeckState | null = null;
      const ids: string[] = [];
      const n = ALL_SOURCES.length;
      for (let i = 0; i < n * 8; i += 1) {
        const r = nextSentence(ALL_SOURCES, seed, state);
        expect(r).not.toBeNull();
        ids.push(r!.item.sourceQuestionId);
        state = r!.state;
      }
      for (let i = 1; i < ids.length; i += 1) {
        expect(ids[i], `${seed} @${i}`).not.toBe(ids[i - 1]);
      }
      for (let c = 0; c < 8; c += 1) {
        expect(new Set(ids.slice(c * n, (c + 1) * n)).size).toBe(n);
      }
    }
  });

  it("hai câu: vẫn xen kẽ, không lặp liền kề", () => {
    for (const seed of SEEDS) {
      let state: SentenceDeckState | null = null;
      let prev: string | null = null;
      for (let i = 0; i < 20; i += 1) {
        const r: NonNullable<ReturnType<typeof nextSentence>> = nextSentence([S_HES, S_WHAT], seed, state)!;
        expect(r.item.sourceQuestionId).not.toBe(prev);
        prev = r.item.sourceQuestionId;
        state = r.state;
      }
    }
  });

  it("không có câu → null; một câu → luôn câu đó", () => {
    expect(nextSentence([], "s", null)).toBeNull();
    let state: SentenceDeckState | null = null;
    for (let i = 0; i < 3; i += 1) {
      const r: NonNullable<ReturnType<typeof nextSentence>> = nextSentence([S_KITE], "s", state)!;
      expect(r.item.text).toBe(S_KITE.text);
      state = r.state;
    }
  });
});

// ---------------- Câu thiếu từ ----------------

function mw(id: string, lessonId: string, text: string, blankWord: string): MissingWordSource {
  return { sourceQuestionId: id, lessonId: lessonId as LessonId, text, blankWord };
}

// Hai câu trùng chữ, khác từ che: là HAI mục khác nhau (không gộp như Xếp câu).
const M_BIKE = mw("m-ride", "lesson-02", "She's riding a bike.", "bike");
const M_RIDING = mw("m-ride", "lesson-11", "She's riding a bike.", "riding");
const M_KITE = mw("m-kite", "lesson-02", "Is it a kite?", "kite");
const M_YOYO = mw("m-yoyo", "lesson-02", "I have two yo-yos!", "yo-yos");
const M_BALL_CAP = mw("m-ball", "lesson-02", "Ball, please!", "ball");
const MW_SOURCES = [M_BIKE, M_RIDING, M_KITE, M_YOYO, M_BALL_CAP];

function lessonWords(lessonId: string) {
  return FAKE.lessons.find((l) => l.id === lessonId)!.words;
}

describe("Câu thiếu từ: phương án", () => {
  it("đúng một phương án đúng; nhiễu khác nhau, khác từ đúng, cùng bài; đủ số phương án", () => {
    for (const s of MW_SOURCES) {
      for (const seed of SEEDS) {
        const item = buildMissingWordItem(s, seed);
        expect(item, `${s.sourceQuestionId}/${s.blankWord}`).not.toBeNull();
        const opts = item!.options;
        expect(opts.length).toBe(MISSING_WORD_OPTION_COUNT);
        expect(new Set(opts.map((o) => o.toLowerCase())).size).toBe(opts.length);
        expect(opts.filter((o) => isCorrectChoice(item!, o))).toEqual([s.blankWord]);
        const lessonEn = lessonWords(s.lessonId).map((w) => w.en);
        for (const o of opts) expect(lessonEn).toContain(o);
        const distractors = opts.filter((o) => o !== s.blankWord);
        expect(distractors.length).toBe(MISSING_WORD_OPTION_COUNT - 1);
        for (const d of distractors) {
          expect(d.toLowerCase()).not.toBe(s.blankWord.toLowerCase());
          expect(fill(item!, d)).not.toBe(s.text);
        }
        expect(buildMissingWordItem(s, seed)).toEqual(item);
      }
    }
  });

  it("fill với từ đúng = đúng chuỗi câu nguồn (giữ hoa/thường gốc)", () => {
    for (const s of MW_SOURCES) {
      const item = buildMissingWordItem(s, "s1")!;
      expect(fill(item, s.blankWord)).toBe(s.text);
    }
    const ball = buildMissingWordItem(M_BALL_CAP, "s1")!;
    expect(fill(ball, "ball")).toBe("Ball, please!");
    expect(isCorrectChoice(ball, "Ball")).toBe(true);
  });

  it("fill với từ sai = câu có từ đã chọn tại chỗ trống", () => {
    const item = buildMissingWordItem(M_KITE, "s1")!;
    const wrong = item.options.find((o) => o !== "kite")!;
    expect(fill(item, wrong)).toBe(`Is it a ${wrong}?`);
  });

  it("tranh đi kèm = tranh (asset/alt) của từ bị che", () => {
    for (const s of MW_SOURCES) {
      const item = buildMissingWordItem(s, "s2")!;
      const w = lessonWords(s.lessonId).find((x) => x.en === s.blankWord)!;
      expect(pictureOf(item)).toEqual({ asset: w.asset, alt: w.alt });
    }
    // Câu trùng chữ: tranh theo từ che, không theo câu.
    expect(pictureOf(buildMissingWordItem(M_BIKE, "s")!)!.asset).toBe("/illustrations/fake-bike.svg");
    expect(pictureOf(buildMissingWordItem(M_RIDING, "s")!)!.asset).toBe("/illustrations/fake-riding.svg");
  });

  it("che theo ranh giới từ: không che trong từ khác", () => {
    expect(maskSentence("A football.", "ball")).toBeNull();
    expect(maskSentence("I have two yo-yos!", "yo")).toBeNull();
    expect(maskSentence("He's riding a bike.", "bike")).toEqual({
      before: "He's riding a ",
      after: ".",
      original: "bike",
    });
  });

  it("từ che không có trong câu hoặc không phải từ của bài → null", () => {
    expect(buildMissingWordItem(mw("m-x", "lesson-02", "Is it a kite?", "ball"), "s")).toBeNull();
    expect(buildMissingWordItem(mw("m-y", "lesson-02", "I like cats.", "cats"), "s")).toBeNull();
    expect(buildMissingWordItem(mw("m-z", "lesson-11", "Is it a kite?", "kite"), "s")).toBeNull();
  });
});

describe("Câu thiếu từ: câu trùng chữ khác từ che giữ cả hai mục", () => {
  it("hai mục khác id; nextMissingWord ra được cả hai, không gộp", () => {
    const a = buildMissingWordItem(M_BIKE, "s")!;
    const b = buildMissingWordItem(M_RIDING, "s")!;
    expect(missingWordItemId(a)).not.toBe(missingWordItemId(b));

    const pair = [M_BIKE, M_RIDING];
    const first = nextMissingWord(pair, "s", null)!;
    const second = nextMissingWord(pair, "s", missingWordItemId(first))!;
    expect(new Set([first.blankWord, second.blankWord])).toEqual(new Set(["bike", "riding"]));
    expect(second.text).toBe(first.text);
  });

  it("nextMissingWord: khác mục trước khi có > 1 mục; một mục → vẫn trả mục đó; rỗng → null", () => {
    for (const seed of SEEDS) {
      let prev: string | null = null;
      for (let i = 0; i < 20; i += 1) {
        const item = nextMissingWord(MW_SOURCES, `${seed}:${i}`, prev)!;
        expect(missingWordItemId(item)).not.toBe(prev);
        prev = missingWordItemId(item);
      }
    }
    const only = nextMissingWord([M_KITE], "s", "m-kite/kite")!;
    expect(only.blankWord).toBe("kite");
    expect(nextMissingWord([], "s", null)).toBeNull();
  });
});
