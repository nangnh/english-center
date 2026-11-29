// Nguồn dữ liệu bài học Global Success (thí điểm Unit 1–4).
// Chỉ chứa phần ĐÃ CHỐT từ `.kiro/reference/lession english grade 2.md`:
// id, unit, titleEn, phonics, 12 từ (asset SVG có sẵn, alt tiếng Anh lấy từ
// <desc> của SVG). `sourceRef` chỉ nằm trong script này, KHÔNG ghi vào JSON.
//
// Dùng import tương đối ".js" (chạy dưới tsx, cùng phong cách generate.ts).

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  Difficulty,
  Lesson,
  LessonWord,
  OddOneOutQuestion,
  Question,
} from "../../src/types/index.js";

/** Mã nguồn trong artifacts/sources.md ("S-00" = .kiro/reference, bản gốc của người dùng). */
export type SourceRef = string;

export interface LessonSource {
  sourceRef: SourceRef;
  lesson: Lesson;
}

export const LESSON_SOURCES: LessonSource[] = [
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-01",
      unit: 1,
      titleEn: "At my birthday party",
      phonics: "p",
      words: [
        { en: "pasta", asset: "/illustrations/pasta.svg", alt: "A plate of pasta with red tomato sauce." },
        { en: "popcorn", asset: "/illustrations/popcorn.svg", alt: "A red and white striped box full of fluffy popcorn." },
        { en: "pizza", asset: "/illustrations/pizza.svg", alt: "A round pizza with cheese, red toppings and green bits, cut into slices." },
      ],
    },
  },
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-02",
      unit: 2,
      titleEn: "In the backyard",
      phonics: "k",
      words: [
        { en: "kite", asset: "/illustrations/kite.svg", alt: "A red and yellow diamond kite with a long string and bows." },
        { en: "bike", asset: "/illustrations/bike.svg", alt: "A bicycle with two wheels, a seat and handlebars." },
        { en: "kitten", asset: "/illustrations/kitten.svg", alt: "A small gray kitten with big eyes, pointy ears and whiskers." },
      ],
    },
  },
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-03",
      unit: 3,
      titleEn: "At the seaside",
      phonics: "s",
      words: [
        { en: "sail", asset: "/illustrations/sail.svg", alt: "A red boat with a big white sail and a yellow sail on blue water." },
        { en: "sand", asset: "/illustrations/sand.svg", alt: "A pile of golden sand with tiny grains." },
        { en: "sea", asset: "/illustrations/sea.svg", alt: "Blue sea waves under a sunny sky." },
      ],
    },
  },
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-04",
      unit: 4,
      titleEn: "In the countryside",
      phonics: "r",
      words: [
        { en: "rainbow", asset: "/illustrations/rainbow.svg", alt: "A rainbow with bright colors and two white clouds." },
        { en: "river", asset: "/illustrations/river.svg", alt: "A blue river winding through green land with trees." },
        { en: "road", asset: "/illustrations/road.svg", alt: "A gray road with white dashes going into the distance between green grass." },
      ],
    },
  },
];

// ---------------------------------------------------------------------------
// NỘI DUNG ĐÃ ĐƯỢC NGƯỜI DÙNG DUYỆT (27/11/2026, "đồng ý cả"):
// artifacts/content-decisions.md, research-proposals.md, sources.md.
// Chỉ dùng 12 từ Unit 1–4 và từ/asset đã có trong src/data/questions.json.
// Mọi mục có sourceRef (S-xx trong sources.md) và proposalRef (mục trong
// research-proposals.md) để truy ngược; artifacts/content-traceability.md
// được sinh từ đây (generate-lessons.ts --trace=...).
// ---------------------------------------------------------------------------

export interface LessonQuestionSource {
  sourceRef: SourceRef;
  proposalRef: string;
  question: Question;
}

export interface OddQuestionSource {
  sourceRef: SourceRef;
  proposalRef: string;
  /** Id câu cũ trong questions.json cho từ nhiễu/nhóm cũ (chỉ để truy ngược). */
  legacyRefs: string[];
  question: OddOneOutQuestion;
}

/** Vòng bài `lesson-0N`: 20 câu, 4 chặng, đủ 7 dạng. */
export interface LessonRoundSource {
  sourceRef: SourceRef;
  id: string;
  titleVi: string;
  lessonId: string;
  questionIds: string[];
  /** Câu ôn lấy từ bài trước hoặc questions.json (chỉ tham chiếu id). */
  reviewIds: string[];
}

/** Nguồn của từng từ (sources.md) và mục tương ứng trong research-proposals.md §A. */
export const WORD_SOURCE: Record<string, SourceRef> = {
  pasta: "S-01",
  popcorn: "S-02",
  pizza: "S-03",
  kite: "S-04",
  bike: "S-05",
  kitten: "S-06",
  sail: "S-07",
  sand: "S-08",
  sea: "S-09",
  river: "S-11",
  rainbow: "S-12",
  road: "S-13",
};

/** Id câu cũ đầu tiên chứa từ (questions.json), dùng cho truy ngược odd-one-out. */
export const LEGACY_WORD_REF: Record<string, string> = {
  cat: "c-001", dog: "c-001", bird: "c-001", duck: "c-005", frog: "c-006",
  bread: "c-041", banana: "c-041", apple: "c-045",
  red: "c-114", blue: "c-114", yellow: "c-114",
  pen: "c-081", pencil: "c-081", ruler: "c-081",
  brother: "c-154", sister: "c-154", mother: "c-154",
  one: "c-214", two: "c-214", three: "c-214",
};

// Mức khó theo proposals-review.md: sail, rainbow = 2; còn lại = 1.
const DIFF: Record<string, Difficulty> = { sail: 2, rainbow: 2 };
// CT-08 (duyệt 28/11/2026): g-020 popcorn, g-042 kitten (xếp chữ), g-032 nghe kitten.
const DIFF_BY_ID: Record<string, Difficulty> = { "g-020": 2, "g-032": 2, "g-042": 2 };
const diffOf = (en: string): Difficulty => DIFF[en] ?? 1;

// Cụm danh từ dùng trong giải thích (mạo từ đúng).
const ART: Record<string, string> = {
  pasta: "pasta", popcorn: "popcorn", pizza: "a pizza", kite: "a kite",
  bike: "a bike", kitten: "a kitten", sail: "a sail", sand: "sand",
  sea: "the sea", rainbow: "a rainbow", river: "a river", road: "a road",
};

// Đáp án chấp nhận cho câu điền từ.
const ACCEPT: Record<string, string[]> = {
  pasta: ["pasta"], popcorn: ["popcorn"], pizza: ["pizza", "a pizza"],
  kite: ["kite", "a kite"], bike: ["bike", "a bike"], kitten: ["kitten", "a kitten"],
  sail: ["sail", "a sail"], sand: ["sand"], sea: ["sea", "the sea"],
  rainbow: ["rainbow", "a rainbow"], river: ["river", "a river"], road: ["road", "a road"],
};

// Vị trí chữ khuyết (spell-fill), mỗi từ 1 chữ.
const BLANK: Record<string, number[]> = {
  pasta: [2], popcorn: [3], pizza: [2], kite: [1], bike: [1], kitten: [1],
  sail: [1], sand: [1], sea: [1], rainbow: [3], river: [1], road: [2],
};

// Nhiễu chữ/chọn từ: ưu tiên cùng bài (content-decisions #1). "sail" không có "sea".
const DISTRACT: Record<string, [string, string]> = {
  pasta: ["pizza", "popcorn"], popcorn: ["pasta", "pizza"], pizza: ["pasta", "popcorn"],
  kite: ["bike", "kitten"], bike: ["kite", "kitten"], kitten: ["kite", "bike"],
  sail: ["sand", "road"], sand: ["sea", "road"], sea: ["sand", "road"],
  rainbow: ["river", "road"], river: ["road", "rainbow"], road: ["river", "rainbow"],
};
// Nhiễu bằng tranh: giữ cùng bộ nhiễu; "sail" và "sea" không bao giờ là nhiễu của nhau
// (tranh sail có nước biển, sẽ có thể có hai đáp án đúng).
const PIC_DISTRACT: Record<string, [string, string]> = DISTRACT;

// Câu phonics: từ bắt đầu bằng chữ của bài (đúng 1 từ), 2 nhiễu không bắt đầu bằng chữ đó.
const PHONICS_CHOICE: Record<string, { target: string; others: [string, string] }> = {
  "lesson-01": { target: "pizza", others: ["bike", "sand"] },
  "lesson-02": { target: "kite", others: ["sail", "road"] },
  "lesson-03": { target: "sand", others: ["kite", "pizza"] },
  "lesson-04": { target: "rainbow", others: ["pasta", "bike"] },
};
// Nghe từ ví dụ rồi chọn chữ cái đầu. Không dùng chữ "c" (tránh trùng âm k/s, sea/C).
const PHONICS_LISTEN: Record<string, { word: string; letters: [string, string] }> = {
  "lesson-01": { word: "popcorn", letters: ["k", "s"] },
  "lesson-02": { word: "kitten", letters: ["p", "r"] },
  "lesson-03": { word: "sail", letters: ["p", "k"] },
  "lesson-04": { word: "road", letters: ["s", "k"] },
};

// Từ mà câu "fill" bị đổi sang picture-choice (CT-03 sail, CT-04 kitten).
const PICTURE_INSTEAD_OF_FILL = new Set(["sail", "kitten"]);

const ALL_WORDS: LessonWord[] = LESSON_SOURCES.flatMap((s) => s.lesson.words);
const wordOf = (en: string): LessonWord => {
  const w = ALL_WORDS.find((x) => x.en === en);
  if (!w) throw new Error(`Từ không thuộc 12 từ bài: ${en}`);
  return w;
};

let counter = 0;
const nextId = (): string => `g-${String(++counter).padStart(3, "0")}`;

/** Đặt đáp án đúng ở vị trí xoay vòng để không luôn đứng đầu. */
function arrange<T>(target: T, others: T[], slot: number): { list: T[]; index: number } {
  const list = [...others];
  const index = slot % (others.length + 1);
  list.splice(index, 0, target);
  return { list, index };
}

type Bank = Record<string, string>; // khóa -> id câu

interface LessonBuild {
  questions: LessonQuestionSource[];
  bank: Bank;
}

function applyDiffOverride(q: Question): Question {
  const d = DIFF_BY_ID[q.id];
  return d ? { ...q, difficulty: d } : q;
}

function buildLesson(ls: LessonSource, slotBase: number): LessonBuild {
  const lesson = ls.lesson;
  const lid = lesson.id;
  const letter = lesson.phonics;
  const questions: LessonQuestionSource[] = [];
  const bank: Bank = {};
  let slot = slotBase;

  const add = (
    key: string,
    words: string[],
    make: (id: string) => Question,
  ): void => {
    const id = nextId();
    bank[key] = id;
    const refs = ["S-00", ...words.map((w) => WORD_SOURCE[w]).filter(Boolean)];
    questions.push({
      sourceRef: Array.from(new Set(refs)).join("+"),
      proposalRef: `research-proposals.md §A: ${words.join(", ")}`,
      question: applyDiffOverride(make(id)),
    });
  };

  const names = lesson.words.map((w) => w.en);

  // 1) choice: tranh làm đề, chọn từ (3 câu)
  names.forEach((en, i) => {
    add(`choice${i}`, [en], (id) => {
      const w = wordOf(en);
      const { list, index } = arrange(en, [...DISTRACT[en]], slot++);
      return {
        id, kind: "choice", topic: "lessons", lessonId: lid, difficulty: diffOf(en),
        promptEn: "Look and choose.", questionEn: "What is this?",
        promptImage: { asset: w.asset, alt: w.alt },
        options: list.map((t, k) => ({ id: `o${k + 1}`, textEn: t })),
        correctOptionId: `o${index + 1}`,
        explanationEn: `This is ${ART[en]}.`,
      };
    });
  });
  // phonics choice
  {
    const pc = PHONICS_CHOICE[lid];
    add("phonicsChoice", [pc.target], (id) => {
      const { list, index } = arrange(pc.target, [...pc.others], slot++);
      return {
        id, kind: "choice", topic: "lessons", lessonId: lid, difficulty: 1,
        promptEn: "Look and choose.", questionEn: `Which word starts with "${letter}"?`,
        options: list.map((t, k) => ({ id: `o${k + 1}`, textEn: t })),
        correctOptionId: `o${index + 1}`,
        explanationEn: `"${pc.target}" starts with "${letter}".`,
      };
    });
  }

  // 2) picture-choice (3)
  names.forEach((en, i) => {
    add(`picture${i}`, [en], (id) => {
      const { list, index } = arrange(en, [...PIC_DISTRACT[en]], slot++);
      return {
        id, kind: "picture-choice", topic: "lessons", lessonId: lid, difficulty: diffOf(en),
        promptEn: "Look and choose.", questionEn: `Find the ${en}.`,
        options: list.map((t, k) => {
          const w = wordOf(t);
          return { id: `o${k + 1}`, asset: w.asset, alt: w.alt };
        }),
        correctOptionId: `o${index + 1}`,
        explanationEn: `This is ${ART[en]}.`,
      };
    });
  });

  // 3) matching: nối từ với hình (1)
  add("matching", names, (id) => ({
    id, kind: "matching", topic: "lessons", lessonId: lid,
    difficulty: Math.max(...names.map(diffOf)) as Difficulty,
    promptEn: "Match the word to the picture.",
    pairs: names.map((en, k) => {
      const w = wordOf(en);
      return { id: `pair${k + 1}`, leftEn: en, rightAsset: w.asset, rightAlt: w.alt };
    }),
    explanationEn: "Each word goes with its picture.",
  }));

  // 4) listening-choice (3 từ + 1 phonics)
  names.forEach((en, i) => {
    add(`listen${i}`, [en], (id) => {
      const { list, index } = arrange(en, [...DISTRACT[en]], slot++);
      return {
        id, kind: "listening-choice", topic: "lessons", lessonId: lid, difficulty: diffOf(en),
        promptEn: "Listen and choose.", speechTextEn: en,
        options: list.map((t, k) => ({ id: `o${k + 1}`, textEn: t })),
        correctOptionId: `o${index + 1}`,
        readingFallback: {
          promptEn: "Read and choose.",
          // Đề đọc thay thế: từ có một chữ khuyết, không lộ nguyên từ.
          questionEn: en
            .split("")
            .map((c, k) => (BLANK[en].includes(k) ? "_" : c))
            .join(" "),
        },
        explanationEn: `You heard "${en}".`,
      };
    });
  });
  {
    const pl = PHONICS_LISTEN[lid];
    add("phonicsListen", [pl.word], (id) => {
      const { list, index } = arrange(letter, [...pl.letters], slot++);
      return {
        id, kind: "listening-choice", topic: "lessons", lessonId: lid, difficulty: 1,
        promptEn: "Listen and choose.", questionEn: "Which letter does it start with?", speechTextEn: pl.word,
        options: list.map((t, k) => ({ id: `o${k + 1}`, textEn: t })),
        correctOptionId: `o${index + 1}`,
        readingFallback: { promptEn: "Read and choose.", questionEn: pl.word },
        explanationEn: `"${pl.word}" starts with "${letter}".`,
      };
    });
  }

  // 5) fill: tranh + "What is this?" (3)
  names.forEach((en, i) => {
    add(`fill${i}`, [en], (id) => {
      const w = wordOf(en);
      // CT-03/CT-04 (duyệt 28/11/2026): hình sail giống cả thuyền, hình kitten giống mèo,
      // nên hỏi viết từ có đáp án hợp lý khác (boat, cat). Giữ id, đổi sang chọn tranh.
      if (PICTURE_INSTEAD_OF_FILL.has(en)) {
        const { list, index } = arrange(en, [...PIC_DISTRACT[en]], slot++);
        return {
          id, kind: "picture-choice", topic: "lessons", lessonId: lid, difficulty: diffOf(en),
          promptEn: "Look and choose.", questionEn: `Which one is ${ART[en]}?`,
          options: list.map((t, k) => {
            const o = wordOf(t);
            return { id: `o${k + 1}`, asset: o.asset, alt: o.alt };
          }),
          correctOptionId: `o${index + 1}`,
          explanationEn: `This is ${ART[en]}.`,
        } as Question;
      }
      return {
        id, kind: "fill", topic: "lessons", lessonId: lid, difficulty: diffOf(en),
        promptEn: "Look and write.", questionEn: "What is this?",
        promptImage: { asset: w.asset, alt: w.alt },
        acceptedAnswers: ACCEPT[en],
        explanationEn: `This is ${ART[en]}.`,
      };
    });
  });

  // 6) spell-fill (3)
  names.forEach((en, i) => {
    add(`spell${i}`, [en], (id) => ({
      id, kind: "spell-fill", topic: "lessons", lessonId: lid, difficulty: diffOf(en),
      promptEn: "Fill in the missing letter.", answerEn: en, blankIndexes: BLANK[en],
      hintAsset: wordOf(en).asset, hintAlt: wordOf(en).alt,
      explanationEn: `The word is "${en}".`,
    }));
  });

  // 7) unscramble (3)
  names.forEach((en, i) => {
    add(`unscramble${i}`, [en], (id) => ({
      id, kind: "unscramble", topic: "lessons", lessonId: lid, difficulty: diffOf(en),
      promptEn: "Put the letters in order.", answerEn: en,
      hintAsset: wordOf(en).asset, hintAlt: wordOf(en).alt,
      explanationEn: `The word is "${en}".`,
    }));
  });

  return { questions, bank };
}

const BUILDS = LESSON_SOURCES.map((ls, i) => buildLesson(ls, i));

// ---------------------------------------------------------------------------
// SENTENCE BUILDER (run 2026-11-28-sentence-builder), người dùng duyệt 28/11/2026:
// 17 câu = 19 câu trong artifacts/filter-input.md trừ sb-u4-03, sb-u3-05
// (content-decisions.md #1, #2). Quy ước thẻ: dấu câu cuối ở endPunctuation,
// dạng rút gọn (He's/She's/Let's/There's) là một thẻ, không thẻ nhiễu.
// nonsenseOrders theo nonsense-orders-proposal.md (content-decisions.md #4).
// Trường (D-6): promptEn "Put the words in order.", explanationEn = câu đích,
// difficulty 1 nếu ≤4 thẻ, 2 nếu 5 thẻ.
// ---------------------------------------------------------------------------
interface SentenceSpec {
  id: string;
  lessonId: string;
  sentence: string; // câu đích đầy đủ, có dấu câu cuối
  sourceRef: SourceRef;
  nonsense?: string[]; // các cách xếp vô nghĩa đã duyệt, có dấu câu cuối
}

const SENTENCE_SPECS: SentenceSpec[] = [
  { id: "sb-u1-01", lessonId: "lesson-01", sentence: "I like pizza.", sourceRef: "S-17+S-19" },
  { id: "sb-u1-02", lessonId: "lesson-01", sentence: "I like pasta.", sourceRef: "S-17+S-19" },
  { id: "sb-u1-03", lessonId: "lesson-01", sentence: "The popcorn is yummy.", sourceRef: "S-19" },
  { id: "sb-u1-04", lessonId: "lesson-01", sentence: "The pizza is yummy.", sourceRef: "S-19" },
  { id: "sb-u2-01", lessonId: "lesson-02", sentence: "He's flying a kite.", sourceRef: "S-20", nonsense: ["He's a flying kite."] },
  { id: "sb-u2-02", lessonId: "lesson-02", sentence: "She's riding a bike.", sourceRef: "S-20", nonsense: ["She's a riding bike."] },
  {
    id: "sb-u2-03", lessonId: "lesson-02", sentence: "She's playing with a kitten.", sourceRef: "S-20",
    nonsense: ["She's with a playing kitten.", "She's with a kitten playing."],
  },
  { id: "sb-u2-04", lessonId: "lesson-02", sentence: "Is she flying a kite?", sourceRef: "S-21", nonsense: ["Is she a flying kite?"] },
  { id: "sb-u2-05", lessonId: "lesson-02", sentence: "Is he riding a bike?", sourceRef: "S-21", nonsense: ["Is he a riding bike?"] },
  { id: "sb-u3-01", lessonId: "lesson-03", sentence: "I can see the sea.", sourceRef: "S-22", nonsense: ["I see the sea can."] },
  { id: "sb-u3-02", lessonId: "lesson-03", sentence: "I can see the sand.", sourceRef: "S-22", nonsense: ["I see the sand can."] },
  { id: "sb-u3-03", lessonId: "lesson-03", sentence: "Let's look at the sail!", sourceRef: "S-23", nonsense: ["Let's sail at the look!"] },
  { id: "sb-u3-04", lessonId: "lesson-03", sentence: "Let's look at the sea!", sourceRef: "S-23" },
  { id: "sb-u4-01", lessonId: "lesson-04", sentence: "There's a rainbow.", sourceRef: "S-24" },
  { id: "sb-u4-02", lessonId: "lesson-04", sentence: "There's a river.", sourceRef: "S-24" },
  { id: "sb-u4-04", lessonId: "lesson-04", sentence: "I can see a rainbow.", sourceRef: "S-25", nonsense: ["I see a rainbow can."] },
  { id: "sb-u4-05", lessonId: "lesson-04", sentence: "I can see a road.", sourceRef: "S-25", nonsense: ["I see a road can."] },
];

type EndPunctuation = "." | "?" | "!";
function splitSentence(s: string): { words: string[]; end: EndPunctuation } {
  const end = s.slice(-1);
  if (end !== "." && end !== "?" && end !== "!") throw new Error(`Câu thiếu dấu cuối: ${s}`);
  return { words: s.slice(0, -1).split(" "), end };
}

export const SENTENCE_QUESTION_SOURCES: LessonQuestionSource[] = SENTENCE_SPECS.map(
  (s): LessonQuestionSource => {
    const { words, end } = splitSentence(s.sentence);
    const nonsenseOrders = (s.nonsense ?? []).map((n) => {
      const p = splitSentence(n);
      if (p.end !== end) throw new Error(`${s.id}: dấu cuối của "${n}" khác câu đích`);
      if ([...p.words].sort().join(" ") !== [...words].sort().join(" "))
        throw new Error(`${s.id}: "${n}" không dùng đúng bộ thẻ`);
      return p.words;
    });
    return {
      sourceRef: s.sourceRef,
      proposalRef: `sentence-patterns-proposal.md: ${s.id}`,
      question: {
        id: s.id, kind: "sentence-builder", topic: "lessons", lessonId: s.lessonId,
        difficulty: words.length <= 4 ? 1 : 2,
        promptEn: "Put the words in order.",
        words,
        endPunctuation: end,
        ...(nonsenseOrders.length > 0 ? { nonsenseOrders } : {}),
        explanationEn: s.sentence,
      },
    };
  },
);

export const LESSON_QUESTION_SOURCES: LessonQuestionSource[] = [
  ...BUILDS.flatMap((b) => b.questions),
  ...SENTENCE_QUESTION_SOURCES,
];

// Mẫu vòng: 15 câu của bài + 5 câu ôn, 4 chặng x 5 câu.
// Mỗi từ khóa [key] lấy từ bank của bài; R* lấy từ review theo thứ tự.
// D-1 (duyệt 28/11/2026): câu sentence builder của Unit vào R0..R(n-1) theo thứ tự id;
// ô R còn lại giữ câu ôn/câu bổ sung cũ (bài 1: g-021; bài 3, 4: câu ôn ở R4).
const ROUND_PATTERN: string[] = [
  "choice0", "picture1", "listen0", "fill0", "R0",
  "choice1", "picture2", "listen2", "spell1", "R1",
  "matching", "fill2", "phonicsListen", "unscramble0", "R2",
  "phonicsChoice", "spell2", "unscramble1", "R3", "R4",
];
// Ôn bài trước: choice2, picture0, listen1, spell0, unscramble2 của bài trước.
const REVIEW_KEYS = ["choice2", "picture0", "listen1", "spell0", "unscramble2"];

export const LESSON_ROUND_SOURCES: LessonRoundSource[] = LESSON_SOURCES.map(
  (ls, i): LessonRoundSource => {
    // Bài 1 không có bài trước: 5 câu "ôn" là 5 câu g- chưa dùng của chính bài 1 (CT-02),
    // nên reviewIds rỗng (đều là câu của bài).
    const base =
      i === 0 ? REVIEW_KEYS.map((k) => BUILDS[0].bank[k]) : REVIEW_KEYS.map((k) => BUILDS[i - 1].bank[k]);
    const sbIds = SENTENCE_SPECS.filter((s) => s.lessonId === ls.lesson.id).map((s) => s.id);
    if (sbIds.length > base.length) throw new Error(`${ls.lesson.id}: quá nhiều câu sentence builder`);
    const extra = base.map((id, k) => sbIds[k] ?? id);
    // Câu ôn còn lại (chỉ bài 2–4; câu bổ sung của bài 1 là câu của chính bài).
    const review = i === 0 ? [] : extra.filter((id) => !sbIds.includes(id));
    const questionIds = ROUND_PATTERN.map((tok) =>
      tok.startsWith("R") ? extra[Number(tok.slice(1))] : BUILDS[i].bank[tok],
    );
    return {
      sourceRef: "S-00",
      id: ls.lesson.id,
      titleVi: `Bài ${ls.lesson.unit}`,
      lessonId: ls.lesson.id,
      questionIds,
      reviewIds: review,
    };
  },
);

// ---- Odd-one-out: 9 câu đã duyệt (research-proposals.md §B) ----
interface OddSpec {
  oo: string; // OO-xx
  id: string;
  group: string[]; // 3 từ cùng nhóm
  groupName: string;
  odd: string;
  oddGroup: string;
  explanationEn: string;
  oddPos: number; // vị trí của từ khác loại trong danh sách (0–3)
}

// CT-11 (duyệt 28/11/2026): hình cho mọi lựa chọn odd-one-out.
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = join(HERE, "..", "..");
const NUMBER_WORDS: Record<string, string> = { one: "1", two: "2", three: "3" };
const COLOR_WORDS = new Set(["red", "blue", "yellow"]);
const FAMILY_WORDS = new Set(["brother", "sister", "mother"]);

export function oddAssetOf(word: string): string {
  if (COLOR_WORDS.has(word)) return `/illustrations/colour-${word}.svg`;
  if (FAMILY_WORDS.has(word)) return `/illustrations/family-${word}.svg`;
  if (NUMBER_WORDS[word]) return `/illustrations/number-${NUMBER_WORDS[word]}.svg`;
  return `/illustrations/${word}.svg`;
}

const VI_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
let legacyAlts: Map<string, string> | undefined;
function legacyAltOf(asset: string): string | undefined {
  if (!legacyAlts) {
    legacyAlts = new Map();
    const qs = JSON.parse(readFileSync(join(ROOT_DIR, "src", "data", "questions.json"), "utf8")) as any[];
    for (const q of qs) {
      for (const o of q.options ?? []) if (o.asset && o.alt && !legacyAlts.has(o.asset)) legacyAlts.set(o.asset, o.alt);
      if (q.promptImage?.asset && q.promptImage.alt && !legacyAlts.has(q.promptImage.asset))
        legacyAlts.set(q.promptImage.asset, q.promptImage.alt);
    }
  }
  return legacyAlts.get(asset);
}

/** Alt tiếng Anh: alt có sẵn trong questions.json, nếu không thì <desc>/<title> của SVG. */
export function altOfAsset(asset: string): string {
  const known = legacyAltOf(asset);
  // alt cũ tiếng Việt (nội dung cũ) thì bỏ qua, lấy <desc> của SVG.
  if (known && !VI_RE.test(known)) return known;
  const file = join(ROOT_DIR, "public", asset.replace(/^\//, ""));
  if (!existsSync(file)) throw new Error(`Thiếu SVG ${asset}`);
  const svg = readFileSync(file, "utf8");
  const m = /<desc[^>]*>([^<]+)<\/desc>/.exec(svg) ?? /<title[^>]*>([^<]+)<\/title>/.exec(svg);
  if (!m) throw new Error(`SVG ${asset} thiếu desc/title`);
  return m[1].trim();
}

// CT-14 (duyệt 28/11/2026): alt của odd-one-out khớp <desc> SVG, có dấu chấm cuối.
// Chỉ áp cho câu odd; không đổi alt nội dung cũ trong questions.json.
const ODD_ALT_OVERRIDE: Record<string, string> = {
  "/illustrations/family-sister.svg": "A girl with two pigtails and pink bows.",
};
function oddAltOf(asset: string): string {
  const alt = ODD_ALT_OVERRIDE[asset] ?? altOfAsset(asset);
  return /[.!?]$/.test(alt) ? alt : `${alt}.`;
}

const ODD_SPECS: OddSpec[] = [
  { oo: "OO-01", id: "o-001", group: ["pasta", "pizza", "popcorn"], groupName: "food", odd: "cat", oddGroup: "animals", explanationEn: "Pasta, pizza and popcorn are food.", oddPos: 3 },
  { oo: "OO-02", id: "o-002", group: ["pasta", "pizza", "bread"], groupName: "food", odd: "kite", oddGroup: "toys", explanationEn: "Pasta, pizza and bread are food.", oddPos: 1 },
  { oo: "OO-03", id: "o-003", group: ["popcorn", "apple", "banana"], groupName: "food", odd: "bike", oddGroup: "vehicles", explanationEn: "Popcorn, apples and bananas are food.", oddPos: 2 },
  { oo: "OO-06", id: "o-006", group: ["kitten", "dog", "duck"], groupName: "animals", odd: "road", oddGroup: "places", explanationEn: "A kitten, a dog and a duck are animals.", oddPos: 0 },
  { oo: "OO-07", id: "o-007", group: ["kitten", "bird", "frog"], groupName: "animals", odd: "sand", oddGroup: "nature", explanationEn: "A kitten, a bird and a frog are animals.", oddPos: 3 },
  { oo: "OO-09", id: "o-009", group: ["red", "blue", "yellow"], groupName: "colors", odd: "bike", oddGroup: "vehicles", explanationEn: "Red, blue and yellow are colors.", oddPos: 1 },
  { oo: "OO-10", id: "o-010", group: ["pen", "pencil", "ruler"], groupName: "school things", odd: "pasta", oddGroup: "food", explanationEn: "A pen, a pencil and a ruler are school things.", oddPos: 2 },
  { oo: "OO-11", id: "o-011", group: ["brother", "sister", "mother"], groupName: "family", odd: "sea", oddGroup: "nature", explanationEn: "Brother, sister and mother are family.", oddPos: 0 },
  { oo: "OO-12", id: "o-012", group: ["one", "two", "three"], groupName: "numbers", odd: "kitten", oddGroup: "animals", explanationEn: "One, two and three are numbers.", oddPos: 3 },
];

export const ODD_QUESTION_SOURCES: OddQuestionSource[] = ODD_SPECS.map(
  (s): OddQuestionSource => {
    const items = [
      ...s.group.map((t) => ({ textEn: t, group: s.groupName })),
    ];
    items.splice(s.oddPos, 0, { textEn: s.odd, group: s.oddGroup });
    const options = items.map((o, k) => {
      const asset = oddAssetOf(o.textEn);
      return { id: `o${k + 1}`, ...o, asset, alt: oddAltOf(asset) };
    });
    const words = [...s.group, s.odd];
    const sources = words.map((w) => WORD_SOURCE[w]).filter(Boolean);
    const legacy = words
      .map((w) => LEGACY_WORD_REF[w])
      .filter((x): x is string => Boolean(x));
    return {
      sourceRef: Array.from(new Set(["S-00", ...sources])).join("+"),
      proposalRef: `research-proposals.md §B: ${s.oo}`,
      legacyRefs: Array.from(new Set(legacy)),
      question: {
        id: s.id, kind: "odd-one-out", topic: "lessons", difficulty: 1,
        promptEn: "Find the odd one out.", questionEn: "Which one is different?",
        options,
        correctOptionId: `o${s.oddPos + 1}`,
        explanationEn: s.explanationEn,
      },
    };
  },
);
