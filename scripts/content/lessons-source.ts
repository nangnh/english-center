// Nguồn dữ liệu bài học Global Success: Unit 1–4 (thí điểm) và Unit 5–16
// (run 2026-11-29-lessons-unit-5-16, CỔNG A + Đợt duyệt B). Lưu ý: mã S-xx của Unit 1–4
// trỏ tới sources.md của run lessons-and-mock-exam; của Unit 5–16 trỏ tới sources.md của
// run lessons-unit-5-16 (cùng số, khác tệp).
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
  // ---- Unit 5–16 (run 2026-11-29-lessons-unit-5-16, CỔNG A + Đợt duyệt B, 29/11/2026) ----
  // Tranh mới tạo bằng Google Stitch (D-13, S-21); alt = <desc> của SVG, trừ chỗ Đợt duyệt B
  // sửa (yogurt IR-08, zebu IR-10). 17 từ dùng Noto Emoji theo C-0 (A), alt = <desc> mới. Unit 14 dùng lại tranh family với alt không lộ
  // đáp án theo CR-1 (chuỗi trong scripts/content/source.ts, thêm dấu chấm cuối).
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-05",
      unit: 5,
      titleEn: "In the classroom",
      phonics: "q",
      words: [
        { en: "question", asset: "/illustrations/question.svg", alt: "A girl with a big question mark in a thought bubble." },
        { en: "square", asset: "/illustrations/square.svg", alt: "A big red square." },
        { en: "quiz", asset: "/illustrations/quiz.svg", alt: "A boy holding a quiz paper with check boxes." },
      ],
    },
  },
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-06",
      unit: 6,
      titleEn: "On the farm",
      phonics: "x",
      words: [
        { en: "box", asset: "/illustrations/box.svg", alt: "A brown box." },
        { en: "fox", asset: "/illustrations/fox.svg", alt: "An orange fox face." },
        { en: "ox", asset: "/illustrations/ox.svg", alt: "A brown ox with horns." },
      ],
    },
  },
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-07",
      unit: 7,
      titleEn: "In the kitchen",
      phonics: "j",
      words: [
        { en: "juice", asset: "/illustrations/juice.svg", alt: "A box of juice with a straw." },
        { en: "jelly", asset: "/illustrations/jelly.svg", alt: "A red jelly on a blue plate." },
        { en: "jam", asset: "/illustrations/jam.svg", alt: "A jar of red jam with a green lid." },
      ],
    },
  },
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-08",
      unit: 8,
      titleEn: "In the village",
      phonics: "v",
      words: [
        { en: "village", asset: "/illustrations/village.svg", alt: "Some small houses." },
        { en: "van", asset: "/illustrations/van.svg", alt: "A small white van." },
        { en: "volleyball", asset: "/illustrations/volleyball.svg", alt: "A white volleyball." },
      ],
    },
  },
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-09",
      unit: 9,
      titleEn: "In the grocery store",
      phonics: "y",
      words: [
        { en: "yogurt", asset: "/illustrations/yogurt.svg", alt: "A cup of yogurt with a strawberry and a spoon." },
        { en: "yams", asset: "/illustrations/yams.svg", alt: "Three brown yams in a basket." },
        { en: "yo-yos", asset: "/illustrations/yo-yos.svg", alt: "Two red yo-yos." },
      ],
    },
  },
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-10",
      unit: 10,
      titleEn: "At the zoo",
      phonics: "z",
      words: [
        { en: "zoo", asset: "/illustrations/zoo.svg", alt: "A zoo gate with a giraffe behind the fence." },
        { en: "zebu", asset: "/illustrations/zebu.svg", alt: "A brown zebu with a big hump." },
        { en: "zebra", asset: "/illustrations/zebra.svg", alt: "A zebra with black and white stripes." },
      ],
    },
  },
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-11",
      unit: 11,
      titleEn: "In the playground",
      phonics: "i",
      words: [
        { en: "sliding", asset: "/illustrations/sliding.svg", alt: "Two children are sliding down a slide." },
        { en: "riding", asset: "/illustrations/riding.svg", alt: "A woman riding a bike." },
        { en: "driving", asset: "/illustrations/driving.svg", alt: "A child is driving a toy car." },
      ],
    },
  },
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-12",
      unit: 12,
      titleEn: "At the café",
      phonics: "a",
      words: [
        { en: "grapes", asset: "/illustrations/grapes.svg", alt: "A bunch of purple grapes." },
        { en: "cake", asset: "/illustrations/cake.svg", alt: "A cake with candles on top." },
        { en: "table", asset: "/illustrations/table.svg", alt: "An empty wooden table." },
      ],
    },
  },
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-13",
      unit: 13,
      titleEn: "In the maths class",
      phonics: "n",
      words: [
        { en: "eleven", asset: "/illustrations/number-11.svg", alt: "The number 11." },
        { en: "thirteen", asset: "/illustrations/number-13.svg", alt: "The number 13." },
        { en: "fourteen", asset: "/illustrations/number-14.svg", alt: "The number 14." },
        { en: "fifteen", asset: "/illustrations/number-15.svg", alt: "The number 15." },
      ],
    },
  },
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-14",
      unit: 14,
      titleEn: "At home",
      phonics: "er",
      words: [
        { en: "brother", asset: "/illustrations/family-brother.svg", alt: "A boy with short spiky hair." },
        { en: "sister", asset: "/illustrations/family-sister.svg", alt: "A girl with two pigtails and pink bows." },
        { en: "grandmother", asset: "/illustrations/family-grandmother.svg", alt: "An older woman with gray hair and glasses." },
      ],
    },
  },
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-15",
      unit: 15,
      titleEn: "In the clothes shop",
      phonics: "sh",
      words: [
        { en: "shirts", asset: "/illustrations/shirts.svg", alt: "Two light blue shirts." },
        { en: "shoes", asset: "/illustrations/shoes.svg", alt: "A pair of blue sneakers." },
        { en: "shorts", asset: "/illustrations/shorts.svg", alt: "A pair of blue shorts." },
      ],
    },
  },
  {
    sourceRef: "S-00",
    lesson: {
      id: "lesson-16",
      unit: 16,
      titleEn: "At the campsite",
      phonics: "t",
      words: [
        { en: "tent", asset: "/illustrations/tent.svg", alt: "An orange tent." },
        { en: "teapot", asset: "/illustrations/teapot.svg", alt: "A red teapot." },
        { en: "blanket", asset: "/illustrations/blanket.svg", alt: "A folded blanket." },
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

/** Nguồn của từng từ Unit 1–4 (sources.md run lessons-and-mock-exam), research-proposals.md §A. */
const WORD_SOURCE_U1_4: Record<string, SourceRef> = {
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

/**
 * Nguồn của từng từ: Unit 1–4 như trên; Unit 5–16 theo sources.md của run
 * 2026-11-29-lessons-unit-5-16 (S-05…S-16 = trang sách Unit 5–16, S-20 = tranh family tái dùng).
 */
export const WORD_SOURCE: Record<string, SourceRef> = {
  ...WORD_SOURCE_U1_4,
  question: "S-05", square: "S-05", quiz: "S-05",
  box: "S-06", fox: "S-06", ox: "S-06",
  juice: "S-07", jelly: "S-07", jam: "S-07",
  village: "S-08", van: "S-08", volleyball: "S-08",
  yogurt: "S-09", yams: "S-09", "yo-yos": "S-09",
  zoo: "S-10", zebu: "S-10", zebra: "S-10",
  sliding: "S-11", riding: "S-11", driving: "S-11",
  grapes: "S-12", cake: "S-12", table: "S-12",
  eleven: "S-13", thirteen: "S-13", fourteen: "S-13", fifteen: "S-13",
  brother: "S-14+S-20", sister: "S-14+S-20", grandmother: "S-14+S-20",
  shirts: "S-15", shoes: "S-15", shorts: "S-15",
  tent: "S-16", teapot: "S-16", blanket: "S-16",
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

// Đường dẫn gốc và alt từ asset (dùng cho odd-one-out và nhiễu tranh có sẵn).
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = join(HERE, "..", "..");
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

// Mức khó theo proposals-review.md: sail, rainbow = 2; còn lại = 1.
// Unit 5–16: lesson-proposals.md §2 (cột Difficulty), Đợt duyệt B #7: ox 1 → 2.
const DIFF: Record<string, Difficulty> = {
  sail: 2, rainbow: 2,
  question: 2, square: 2, quiz: 2, ox: 2, jelly: 2, village: 2, volleyball: 2,
  yogurt: 2, yams: 3, "yo-yos": 2, zebu: 3, sliding: 2, riding: 2, driving: 2,
  eleven: 2, thirteen: 2, fourteen: 2, fifteen: 2, grandmother: 2,
  shirts: 2, shorts: 2, teapot: 2, blanket: 2,
};
// CT-08 (duyệt 28/11/2026): g-020 popcorn, g-042 kitten (xếp chữ), g-032 nghe kitten.
const DIFF_BY_ID: Record<string, Difficulty> = { "g-020": 2, "g-032": 2, "g-042": 2 };
// Đợt duyệt B #7 (Unit 5–16): unscramble từ ≥ 8 chữ → 3 (CT-10); fill yo-yos → 3 (CT-13).
const DIFF_BY_KIND_WORD: Record<string, Difficulty> = {
  "unscramble:question": 3, "unscramble:thirteen": 3, "unscramble:fourteen": 3,
  "unscramble:volleyball": 3, "unscramble:grandmother": 3,
  "fill:yo-yos": 3,
};
const diffOf = (en: string): Difficulty => DIFF[en] ?? 1;
const diffFor = (kind: string, en: string): Difficulty => DIFF_BY_KIND_WORD[`${kind}:${en}`] ?? diffOf(en);

// Cụm danh từ dùng trong giải thích (mạo từ đúng).
const ART: Record<string, string> = {
  pasta: "pasta", popcorn: "popcorn", pizza: "a pizza", kite: "a kite",
  bike: "a bike", kitten: "a kitten", sail: "a sail", sand: "sand",
  sea: "the sea", rainbow: "a rainbow", river: "a river", road: "a road",
  village: "a village",
};

// Unit 5–16: câu giải thích theo sách (lesson-proposals.md §2 cột Explanation; Đợt duyệt B #2 square).
// Unit 1–4 không có ở đây, dùng mặc định `This is ${ART}.`.
const EXPLAIN: Record<string, string> = {
  question: "She's answering a question.", square: "This is a square.", quiz: "He's doing a quiz.",
  box: "This is a box.", fox: "This is a fox.", ox: "This is an ox.",
  juice: "This is juice.", jelly: "This is jelly.", jam: "This is jam.",
  village: "This is a village.", van: "This is a van.", volleyball: "This is a volleyball.",
  yogurt: "This is yogurt.", yams: "These are yams.", "yo-yos": "These are yo-yos.",
  zoo: "We're at the zoo.", zebu: "That's a zebu.", zebra: "That's a zebra.",
  sliding: "They're sliding.", riding: "She's riding a bike.", driving: "He's driving a car.",
  grapes: "These are grapes.", cake: "This is a cake.", table: "This is a table.",
  eleven: "It's eleven.", thirteen: "It's thirteen.", fourteen: "It's fourteen.", fifteen: "It's fifteen.",
  brother: "He's my brother.", sister: "She's my sister.", grandmother: "She's my grandmother.",
  shirts: "These are shirts.", shoes: "These are shoes.", shorts: "These are shorts.",
  tent: "This is a tent.", teapot: "This is a teapot.", blanket: "This is a blanket.",
};
const explainOf = (en: string): string => EXPLAIN[en] ?? `This is ${ART[en]}.`;

// Câu đề choice (tranh làm đề) / fill. Mặc định "What is this?" (Unit 1–4 và phần lớn Unit 5–16).
const PLURAL = ["yams", "yo-yos", "grapes", "shirts", "shoes", "shorts"];
const CHOICE_Q: Record<string, string> = {
  question: "She's answering a ___.", quiz: "He's doing a ___.",
  ...Object.fromEntries(PLURAL.map((w) => [w, "What are these?"])),
  zoo: "Where are we?", zebu: "What is that?", zebra: "What is that?",
  sliding: "What are they doing?", riding: "What is she doing?", driving: "What is he doing?",
  eleven: "What number is it?", thirteen: "What number is it?", fourteen: "What number is it?", fifteen: "What number is it?",
  brother: "Who is this?", sister: "Who is this?", grandmother: "Who is this?",
};
const FILL_Q: Record<string, string> = {
  ...Object.fromEntries(PLURAL.map((w) => [w, "What are these?"])),
  zoo: "Where are we?", zebu: "What is that?", zebra: "What is that?",
  eleven: "What number is it?", thirteen: "What number is it?", fourteen: "What number is it?", fifteen: "What number is it?",
  brother: "Who is this?", sister: "Who is this?", grandmother: "Who is this?",
};
// Câu đề picture-choice (mặc định "Find the <word>.", lesson-proposals.md §4).
const PICTURE_Q: Record<string, string> = {
  question: EXPLAIN.question, quiz: EXPLAIN.quiz,
  eleven: "Find eleven.", thirteen: "Find thirteen.", fourteen: "Find fourteen.", fifteen: "Find fifteen.",
  sliding: EXPLAIN.sliding, riding: EXPLAIN.riding, driving: EXPLAIN.driving,
  brother: EXPLAIN.brother, sister: EXPLAIN.sister, grandmother: EXPLAIN.grandmother,
};
// Câu đề của câu fill đổi sang picture-choice (mặc định `Which one is ${ART}?`).
const PIC_FILL_Q: Record<string, string> = {
  question: EXPLAIN.question, quiz: EXPLAIN.quiz,
  sliding: EXPLAIN.sliding, riding: EXPLAIN.riding, driving: EXPLAIN.driving,
};

// Đáp án chấp nhận cho câu điền từ.
const ACCEPT: Record<string, string[]> = {
  pasta: ["pasta"], popcorn: ["popcorn"], pizza: ["pizza", "a pizza"],
  kite: ["kite", "a kite"], bike: ["bike", "a bike"], kitten: ["kitten", "a kitten"],
  sail: ["sail", "a sail"], sand: ["sand"], sea: ["sea", "the sea"],
  rainbow: ["rainbow", "a rainbow"], river: ["river", "a river"], road: ["road", "a road"],
  square: ["square", "a square"],
  box: ["box", "a box"], fox: ["fox", "a fox"], ox: ["ox", "an ox"],
  juice: ["juice"], jelly: ["jelly"], jam: ["jam"],
  van: ["van", "a van"], volleyball: ["volleyball", "a volleyball"],
  yogurt: ["yogurt"], yams: ["yams"], "yo-yos": ["yo-yos"],
  zoo: ["zoo", "the zoo", "at the zoo"], zebu: ["zebu", "a zebu"], zebra: ["zebra", "a zebra"],
  grapes: ["grapes"], cake: ["cake", "a cake"], table: ["table", "a table"],
  eleven: ["eleven"], thirteen: ["thirteen"], fourteen: ["fourteen"], fifteen: ["fifteen"],
  brother: ["brother", "my brother"], sister: ["sister", "my sister"], grandmother: ["grandmother", "my grandmother"],
  shirts: ["shirts"], shoes: ["shoes"], shorts: ["shorts"],
  tent: ["tent", "a tent"], teapot: ["teapot", "a teapot"], blanket: ["blanket", "a blanket"],
};

// Vị trí chữ khuyết (spell-fill), mỗi từ 1 chữ. Unit 5–16: 12.2 (mỗi mẫu khớp đúng một phương án nghe).
const BLANK: Record<string, number[]> = {
  pasta: [2], popcorn: [3], pizza: [2], kite: [1], bike: [1], kitten: [1],
  sail: [1], sand: [1], sea: [1], rainbow: [3], river: [1], road: [2],
  question: [2], square: [2], quiz: [2], box: [1], fox: [1], ox: [0],
  juice: [2], jelly: [1], jam: [1], village: [1], van: [1], volleyball: [1],
  yogurt: [2], yams: [1], "yo-yos": [1], zoo: [1], zebu: [2], zebra: [3],
  sliding: [2], riding: [1], driving: [2], grapes: [2], cake: [1], table: [1],
  eleven: [3], thirteen: [2], fourteen: [2], fifteen: [2],
  brother: [2], sister: [1], grandmother: [2],
  shirts: [4], shoes: [3], shorts: [4], tent: [1], teapot: [2], blanket: [2],
};

// Nhiễu chữ/chọn từ: ưu tiên cùng bài (content-decisions #1). "sail" không có "sea".
// Unit 5–16: lesson-proposals.md §2 cột Distractors (dùng cho listening-choice và choice).
const DISTRACT: Record<string, [string, string]> = {
  pasta: ["pizza", "popcorn"], popcorn: ["pasta", "pizza"], pizza: ["pasta", "popcorn"],
  kite: ["bike", "kitten"], bike: ["kite", "kitten"], kitten: ["kite", "bike"],
  sail: ["sand", "road"], sand: ["sea", "road"], sea: ["sand", "road"],
  rainbow: ["river", "road"], river: ["road", "rainbow"], road: ["river", "rainbow"],
  question: ["square", "quiz"], square: ["question", "quiz"], quiz: ["question", "square"],
  box: ["fox", "ox"], fox: ["box", "ox"], ox: ["box", "fox"],
  juice: ["jelly", "jam"], jelly: ["juice", "jam"], jam: ["juice", "jelly"],
  village: ["van", "volleyball"], van: ["village", "volleyball"], volleyball: ["village", "van"],
  yogurt: ["yams", "yo-yos"], yams: ["yogurt", "yo-yos"], "yo-yos": ["yogurt", "yams"],
  zoo: ["zebu", "zebra"], zebu: ["zoo", "zebra"], zebra: ["zoo", "zebu"],
  sliding: ["riding", "driving"], riding: ["sliding", "driving"], driving: ["sliding", "riding"],
  grapes: ["cake", "table"], cake: ["grapes", "table"], table: ["grapes", "cake"],
  eleven: ["thirteen", "fourteen"], thirteen: ["eleven", "fifteen"],
  fourteen: ["fifteen", "eleven"], fifteen: ["fourteen", "thirteen"],
  brother: ["sister", "grandmother"], sister: ["brother", "grandmother"], grandmother: ["brother", "sister"],
  shirts: ["shoes", "shorts"], shoes: ["shirts", "shorts"], shorts: ["shirts", "shoes"],
  tent: ["teapot", "blanket"], teapot: ["tent", "blanket"], blanket: ["tent", "teapot"],
};
// Nhiễu riêng cho câu choice (tranh làm đề). Đợt duyệt B #1 (CT-01): jam "juice, jelly" →
// "juice, milk" (Anh-Mỹ: jelly cũng là mứt). Câu nghe jam giữ juice, jelly.
const CHOICE_DISTRACT: Record<string, [string, string]> = {
  ...DISTRACT,
  jam: ["juice", "milk"],
};
// Nhiễu bằng tranh: Unit 1–4 giữ cùng bộ nhiễu; "sail" và "sea" không bao giờ là nhiễu của nhau
// (tranh sail có nước biển, sẽ có thể có hai đáp án đúng).
// Unit 5–16: lesson-proposals.md §3 cột Distractors (picture); cặp cấm question↔quiz, jam↔jelly,
// bike↔riding, van↔driving, ox↔zebu, family-brother↔shirts, road/river↔village không là
// đích↔nhiễu (Đợt duyệt B #4: matching được chứa đủ tranh của bài).
const PIC_DISTRACT: Record<string, [string, string]> = {
  ...DISTRACT,
  question: ["square", "book"], square: ["question", "quiz"], quiz: ["square", "ruler"],
  jelly: ["juice", "banana"], jam: ["juice", "apple"],
};

// Câu phonics: từ bắt đầu bằng chữ của bài (đúng 1 từ), 2 nhiễu không bắt đầu bằng chữ đó.
// Unit 5–16: lesson-proposals.md §5 (D-10).
const PHONICS_CHOICE: Record<string, { target: string; others: [string, string] }> = {
  "lesson-01": { target: "pizza", others: ["bike", "sand"] },
  "lesson-02": { target: "kite", others: ["sail", "road"] },
  "lesson-03": { target: "sand", others: ["kite", "pizza"] },
  "lesson-04": { target: "rainbow", others: ["pasta", "bike"] },
  "lesson-05": { target: "quiz", others: ["kite", "road"] },
  "lesson-06": { target: "fox", others: ["cat", "dog"] },
  "lesson-07": { target: "jam", others: ["pasta", "kite"] },
  "lesson-08": { target: "van", others: ["bike", "road"] },
  "lesson-09": { target: "yogurt", others: ["milk", "bread"] },
  "lesson-10": { target: "zebra", others: ["cat", "dog"] },
  "lesson-11": { target: "riding", others: ["sea", "road"] },
  "lesson-12": { target: "cake", others: ["kite", "river"] },
  "lesson-13": { target: "fifteen", others: ["three", "two"] },
  "lesson-14": { target: "sister", others: ["baby", "kite"] },
  "lesson-15": { target: "shoes", others: ["pizza", "kite"] },
  "lesson-16": { target: "tent", others: ["bike", "sea"] },
};
// Nghe từ ví dụ rồi chọn chữ cái đầu. Không dùng chữ "c" (tránh trùng âm k/s, sea/C).
// Đợt duyệt B #6 (CT-04): box k, s → t, p.
const PHONICS_LISTEN: Record<string, { word: string; letters: [string, string] }> = {
  "lesson-01": { word: "popcorn", letters: ["k", "s"] },
  "lesson-02": { word: "kitten", letters: ["p", "r"] },
  "lesson-03": { word: "sail", letters: ["p", "k"] },
  "lesson-04": { word: "road", letters: ["s", "k"] },
  "lesson-05": { word: "question", letters: ["p", "r"] },
  "lesson-06": { word: "box", letters: ["t", "p"] },
  "lesson-07": { word: "juice", letters: ["p", "s"] },
  "lesson-08": { word: "volleyball", letters: ["k", "r"] },
  "lesson-09": { word: "yo-yos", letters: ["p", "k"] },
  "lesson-10": { word: "zoo", letters: ["p", "k"] },
  "lesson-11": { word: "sliding", letters: ["a", "o"] },
  "lesson-12": { word: "table", letters: ["i", "o"] },
  "lesson-13": { word: "eleven", letters: ["t", "r"] },
  "lesson-14": { word: "brother", letters: ["sh", "p"] },
  "lesson-15": { word: "shirts", letters: ["t", "p"] },
  "lesson-16": { word: "teapot", letters: ["k", "r"] },
};
// Kiểu câu phonics theo bài (D-10; Đợt duyệt B #6: Unit 16 "ends with"). Mặc định "starts"
// giữ đúng chuỗi cũ của Unit 1–4.
type PhonicsMode = "starts" | "ends" | "has";
const PHONICS_MODE: Record<string, PhonicsMode> = {
  "lesson-06": "ends", "lesson-11": "has", "lesson-12": "has",
  "lesson-13": "ends", "lesson-14": "ends", "lesson-16": "ends",
};
function phonicsText(lid: string, letter: string) {
  const mode = PHONICS_MODE[lid] ?? "starts";
  const letters = letter.length > 1 ? "letters" : "letter";
  const verb = mode === "starts" ? "starts with" : mode === "ends" ? "ends with" : "has the letter";
  return {
    choiceQ: `Which word ${verb} "${letter}"?`,
    // IR-13 (Đợt duyệt B #8): "Which letter is in the word?" thay "…can you hear in the word?".
    listenQ:
      mode === "starts" ? `Which ${letters} does it start with?`
        : mode === "ends" ? `Which ${letters} does it end with?`
          : "Which letter is in the word?",
    explain: (w: string) => `"${w}" ${verb} "${letter}".`,
  };
}

// Từ mà câu "fill" bị đổi sang picture-choice (CT-03 sail, CT-04 kitten; Unit 5–16: D-1, D-3, D-6).
const PICTURE_INSTEAD_OF_FILL = new Set([
  "sail", "kitten", "question", "quiz", "village", "sliding", "riding", "driving",
]);
// D-4: yo-yos không dùng unscramble; ô unscramble đổi sang picture-choice "Find the yo-yos."
// với nhiễu tranh kite, bike (IR-16, Đợt duyệt B #8) để không trùng picture-choice của bài.
const UNSCRAMBLE_TO_PICTURE: Record<string, [string, string]> = { "yo-yos": ["kite", "bike"] };
// Đợt duyệt B #3 (CT-09, IR-05): lesson-11 thêm một câu fill thật theo khung sách.
const EXTRA_FILL: Record<string, { word: string; questionEn: string; accept: string[] }> = {
  "lesson-11": { word: "riding", questionEn: "She's ___ a bike.", accept: ["riding"] },
};
// Đợt duyệt B #7: Unit 13 matching 3 cặp (fifteen vẫn có ở câu khác).
const MATCH_WORDS: Record<string, string[]> = { "lesson-13": ["eleven", "thirteen", "fourteen"] };

// Quyết định áp cho từng bài Unit 5–16 (content-decisions.md), ghi vào proposalRef.
const LESSON_DECISIONS: Record<string, string> = {
  "lesson-05": "D-1, B#2, B#3",
  "lesson-06": "D-BOOK, D-GR, 12.2, B#6, B#7",
  "lesson-07": "12.1, D-GR, B#1, B#4",
  "lesson-08": "D-6, B#7",
  "lesson-09": "D-4, B#5, B#7, B#8",
  "lesson-10": "D-5, B#5",
  "lesson-11": "D-3, B#3, B#8",
  "lesson-12": "D-7a, D-GR, B#5, B#8",
  "lesson-13": "D-2, D-7b, B#7",
  "lesson-14": "D-8, B#5, B#7",
  "lesson-15": "D-4, 12.2, Q8",
  "lesson-16": "D-BOOK, B#6",
};
export const NEW_LESSON_IDS = new Set(Object.keys(LESSON_DECISIONS));

const ALL_WORDS: LessonWord[] = LESSON_SOURCES.flatMap((s) => s.lesson.words);
// Từ có sẵn trong ứng dụng chỉ dùng làm nhiễu tranh (lesson-proposals.md, "Phạm vi từ").
const EXTRA_PICTURES = ["book", "ruler", "banana", "apple"];
const wordOf = (en: string): LessonWord => {
  const w = ALL_WORDS.find((x) => x.en === en);
  if (w) return w;
  if (EXTRA_PICTURES.includes(en)) {
    const asset = `/illustrations/${en}.svg`;
    return { en, asset, alt: altOfAsset(asset) };
  }
  throw new Error(`Từ không thuộc bài: ${en}`);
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
  const isNew = NEW_LESSON_IDS.has(lid);
  const ph = phonicsText(lid, letter);
  const questions: LessonQuestionSource[] = [];
  const bank: Bank = {};
  let slot = slotBase;

  const add = (
    key: string,
    words: string[],
    make: (id: string) => Question,
    section = "§2",
  ): void => {
    const id = nextId();
    bank[key] = id;
    const refs = ["S-00", ...words.flatMap((w) => (WORD_SOURCE[w] ?? "").split("+")).filter(Boolean)];
    questions.push({
      sourceRef: Array.from(new Set(refs)).join("+"),
      proposalRef: isNew
        ? `lesson-proposals.md ${section} (${LESSON_DECISIONS[lid]}): ${words.join(", ")}`
        : `research-proposals.md §A: ${words.join(", ")}`,
      question: applyDiffOverride(make(id)),
    });
  };

  const names = lesson.words.map((w) => w.en);
  const pictureOptions = (target: string, others: string[]) => {
    const { list, index } = arrange(target, [...others], slot++);
    return {
      options: list.map((t, k) => {
        const o = wordOf(t);
        return { id: `o${k + 1}`, asset: o.asset, alt: o.alt };
      }),
      correctOptionId: `o${index + 1}`,
    };
  };

  // 1) choice: tranh làm đề, chọn từ (1 câu mỗi từ)
  names.forEach((en, i) => {
    add(`choice${i}`, [en], (id) => {
      const w = wordOf(en);
      const { list, index } = arrange(en, [...CHOICE_DISTRACT[en]], slot++);
      return {
        id, kind: "choice", topic: "lessons", lessonId: lid, difficulty: diffFor("choice", en),
        promptEn: "Look and choose.", questionEn: CHOICE_Q[en] ?? "What is this?",
        promptImage: { asset: w.asset, alt: w.alt },
        options: list.map((t, k) => ({ id: `o${k + 1}`, textEn: t })),
        correctOptionId: `o${index + 1}`,
        explanationEn: explainOf(en),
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
        promptEn: "Look and choose.", questionEn: ph.choiceQ,
        options: list.map((t, k) => ({ id: `o${k + 1}`, textEn: t })),
        correctOptionId: `o${index + 1}`,
        explanationEn: ph.explain(pc.target),
      };
    }, "§5 (D-10)");
  }

  // 2) picture-choice (1 câu mỗi từ)
  names.forEach((en, i) => {
    add(`picture${i}`, [en], (id) => ({
      id, kind: "picture-choice", topic: "lessons", lessonId: lid, difficulty: diffFor("picture-choice", en),
      promptEn: "Look and choose.", questionEn: PICTURE_Q[en] ?? `Find the ${en}.`,
      ...pictureOptions(en, PIC_DISTRACT[en]),
      explanationEn: explainOf(en),
    }), "§3, §4");
  });

  // 3) matching: nối từ với hình (1)
  const matchNames = MATCH_WORDS[lid] ?? names;
  add("matching", matchNames, (id) => ({
    id, kind: "matching", topic: "lessons", lessonId: lid,
    difficulty: Math.max(...matchNames.map(diffOf)) as Difficulty,
    promptEn: "Match the word to the picture.",
    pairs: matchNames.map((en, k) => {
      const w = wordOf(en);
      return { id: `pair${k + 1}`, leftEn: en, rightAsset: w.asset, rightAlt: w.alt };
    }),
    explanationEn: "Each word goes with its picture.",
  }), "§4, §6 (D-11)");

  // 4) listening-choice (1 câu mỗi từ + 1 phonics)
  names.forEach((en, i) => {
    add(`listen${i}`, [en], (id) => {
      const { list, index } = arrange(en, [...DISTRACT[en]], slot++);
      return {
        id, kind: "listening-choice", topic: "lessons", lessonId: lid, difficulty: diffFor("listening-choice", en),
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
        promptEn: "Listen and choose.", questionEn: ph.listenQ, speechTextEn: pl.word,
        options: list.map((t, k) => ({ id: `o${k + 1}`, textEn: t })),
        correctOptionId: `o${index + 1}`,
        readingFallback: { promptEn: "Read and choose.", questionEn: pl.word },
        explanationEn: ph.explain(pl.word),
      };
    }, "§5 (D-10)");
  }

  // 5) fill: tranh + câu đề (1 câu mỗi từ)
  names.forEach((en, i) => {
    add(`fill${i}`, [en], (id) => {
      const w = wordOf(en);
      // CT-03/CT-04 (duyệt 28/11/2026): hình sail giống cả thuyền, hình kitten giống mèo,
      // nên hỏi viết từ có đáp án hợp lý khác (boat, cat). Giữ id, đổi sang chọn tranh.
      if (PICTURE_INSTEAD_OF_FILL.has(en)) {
        return {
          id, kind: "picture-choice", topic: "lessons", lessonId: lid, difficulty: diffFor("picture-choice", en),
          promptEn: "Look and choose.", questionEn: PIC_FILL_Q[en] ?? `Which one is ${ART[en]}?`,
          ...pictureOptions(en, PIC_DISTRACT[en]),
          explanationEn: explainOf(en),
        } as Question;
      }
      return {
        id, kind: "fill", topic: "lessons", lessonId: lid, difficulty: diffFor("fill", en),
        promptEn: "Look and write.", questionEn: FILL_Q[en] ?? "What is this?",
        promptImage: { asset: w.asset, alt: w.alt },
        acceptedAnswers: ACCEPT[en],
        explanationEn: explainOf(en),
      };
    });
  });
  {
    const ef = EXTRA_FILL[lid];
    if (ef) {
      add("fillExtra", [ef.word], (id) => {
        const w = wordOf(ef.word);
        return {
          id, kind: "fill", topic: "lessons", lessonId: lid, difficulty: diffFor("fill", ef.word),
          promptEn: "Look and write.", questionEn: ef.questionEn,
          promptImage: { asset: w.asset, alt: w.alt },
          acceptedAnswers: ef.accept,
          explanationEn: explainOf(ef.word),
        };
      }, "§7.1 (Đợt duyệt B #3, CT-09/IR-05)");
    }
  }

  // 6) spell-fill (1 câu mỗi từ)
  names.forEach((en, i) => {
    add(`spell${i}`, [en], (id) => ({
      id, kind: "spell-fill", topic: "lessons", lessonId: lid, difficulty: diffFor("spell-fill", en),
      promptEn: "Fill in the missing letter.", answerEn: en, blankIndexes: BLANK[en],
      hintAsset: wordOf(en).asset, hintAlt: wordOf(en).alt,
      explanationEn: `The word is "${en}".`,
    }), "§2 (12.2)");
  });

  // 7) unscramble (1 câu mỗi từ; yo-yos đổi sang picture-choice, D-4)
  names.forEach((en, i) => {
    const alt = UNSCRAMBLE_TO_PICTURE[en];
    if (alt) {
      add(`unscramble${i}`, [en], (id) => ({
        id, kind: "picture-choice", topic: "lessons", lessonId: lid, difficulty: diffFor("picture-choice", en),
        promptEn: "Look and choose.", questionEn: `Find the ${en}.`,
        ...pictureOptions(en, alt),
        explanationEn: explainOf(en),
      }), "§2 (D-4), IR-16");
      return;
    }
    add(`unscramble${i}`, [en], (id) => ({
      id, kind: "unscramble", topic: "lessons", lessonId: lid, difficulty: diffFor("unscramble", en),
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

// Thứ tự trong JSON: câu g- Unit 1–4, câu sb-*, rồi câu g- Unit 5–16 (g-085…), để phần cũ giữ nguyên.
const BASE_LESSON_QUESTION_SOURCES: LessonQuestionSource[] = [
  ...BUILDS.slice(0, 4).flatMap((b) => b.questions),
  ...SENTENCE_QUESTION_SOURCES,
  ...BUILDS.slice(4).flatMap((b) => b.questions),
];

// ---------------------------------------------------------------------------
// NGHE RỒI GHÉP CHỮ (run 2026-12-01-listen-and-spell), người dùng duyệt 01/12/2026:
// Cổng A ("duyệt hết": P-2, C-1…C-8) và "Đợt duyệt B" (content-decisions.md).
// 32 câu = đúng bảng listen-spell-proposals.md (= bảng mục 4 content-decisions-proposal.md).
// Không câu mới, không từ mới: từ đích là từ của bài; câu nghe (variant "sentence")
// lấy NGUYÊN VĂN từ trường gốc của câu nguồn đã có (C-2d), nguồn S-00.
// - promptEn "Listen and spell." (C-3a); readingFallback.promptEn "Look and spell." (C-3c).
// - explanationEn: nghe-từ `The word is "X".`; nghe-câu = câu nguồn (C-3b).
// - difficulty: nghe-từ = difficulty của unscramble cùng từ; nghe-câu = +1, tối đa 3 (C-4).
// - Vòng (C-5a, C-5b): câu mới thay đúng câu đã duyệt, cùng vị trí (word: ô 1.3
//   listening-choice; sentence: ô 2.1 choice); câu bị thay vẫn ở ngân hàng câu.
// - C-6: có trong luyện nhanh theo bài; examPool() loại kind listen-spell (session.ts).
// ---------------------------------------------------------------------------
interface ListenSpellSpec {
  id: string;
  lessonId: string;
  variant: "word" | "sentence";
  word: string;
  /** Chỉ nghe-câu: câu nguồn (id + trường gốc) trong BASE_LESSON_QUESTION_SOURCES. */
  speechSource?: { questionId: string; field: "explanationEn" };
  difficulty: 1 | 2 | 3;
  /** Câu bị thay trong vòng lessonId (id, dạng, vị trí 0-based trong 20 câu). */
  replaces: { questionId: string; kind: "listening-choice" | "choice"; index: number };
}

const LS_W = (id: string, lessonId: string, word: string, difficulty: 1 | 2 | 3, replacedId: string): ListenSpellSpec => ({
  id, lessonId, variant: "word", word, difficulty,
  replaces: { questionId: replacedId, kind: "listening-choice", index: 2 }, // ô 1.3
});
const LS_S = (
  id: string, lessonId: string, word: string, sourceId: string, difficulty: 1 | 2 | 3, replacedId: string,
): ListenSpellSpec => ({
  id, lessonId, variant: "sentence", word, difficulty,
  speechSource: { questionId: sourceId, field: "explanationEn" },
  replaces: { questionId: replacedId, kind: "choice", index: 5 }, // ô 2.1
});

const LISTEN_SPELL_SPECS: ListenSpellSpec[] = [
  LS_W("ls-u01-01", "lesson-01", "pasta", 1, "g-009"),
  LS_S("ls-u01-02", "lesson-01", "popcorn", "sb-u1-03", 3, "g-002"),
  LS_W("ls-u02-01", "lesson-02", "kite", 1, "g-030"),
  LS_S("ls-u02-02", "lesson-02", "kitten", "sb-u2-03", 3, "g-023"),
  LS_W("ls-u03-01", "lesson-03", "sail", 2, "g-051"),
  LS_S("ls-u03-02", "lesson-03", "sand", "sb-u3-02", 2, "g-044"),
  LS_W("ls-u04-01", "lesson-04", "rainbow", 2, "g-072"),
  LS_S("ls-u04-02", "lesson-04", "river", "sb-u4-02", 2, "g-065"),
  LS_W("ls-u05-01", "lesson-05", "question", 3, "g-093"),
  LS_S("ls-u05-02", "lesson-05", "square", "g-086", 3, "g-086"),
  LS_W("ls-u06-01", "lesson-06", "box", 1, "g-114"),
  LS_S("ls-u06-02", "lesson-06", "fox", "g-107", 2, "g-107"),
  LS_W("ls-u07-01", "lesson-07", "juice", 1, "g-135"),
  LS_S("ls-u07-02", "lesson-07", "jelly", "g-128", 3, "g-128"),
  LS_W("ls-u08-01", "lesson-08", "village", 2, "g-156"),
  LS_S("ls-u08-02", "lesson-08", "van", "g-149", 2, "g-149"),
  LS_W("ls-u09-01", "lesson-09", "yogurt", 2, "g-177"),
  LS_S("ls-u09-02", "lesson-09", "yams", "g-170", 3, "g-170"),
  LS_W("ls-u10-01", "lesson-10", "zoo", 1, "g-198"),
  LS_S("ls-u10-02", "lesson-10", "zebu", "g-191", 3, "g-191"),
  LS_W("ls-u11-01", "lesson-11", "sliding", 2, "g-219"),
  LS_S("ls-u11-02", "lesson-11", "driving", "g-213", 3, "g-212"),
  LS_W("ls-u12-01", "lesson-12", "grapes", 1, "g-241"),
  LS_S("ls-u12-02", "lesson-12", "cake", "g-234", 2, "g-234"),
  LS_W("ls-u13-01", "lesson-13", "eleven", 2, "g-264"),
  LS_S("ls-u13-02", "lesson-13", "thirteen", "g-255", 3, "g-255"),
  LS_W("ls-u14-01", "lesson-14", "brother", 1, "g-289"),
  LS_S("ls-u14-02", "lesson-14", "sister", "g-282", 2, "g-282"),
  LS_W("ls-u15-01", "lesson-15", "shirts", 2, "g-310"),
  LS_S("ls-u15-02", "lesson-15", "shoes", "g-303", 2, "g-303"),
  LS_W("ls-u16-01", "lesson-16", "tent", 1, "g-331"),
  LS_S("ls-u16-02", "lesson-16", "teapot", "g-324", 3, "g-324"),
];

/** Mã quyết định áp cho câu (content-decisions.md), như cột "Quyết định" của bảng đề xuất. */
export function listenSpellDecisions(id: string): string {
  const s = LISTEN_SPELL_SPECS.find((x) => x.id === id);
  if (!s) throw new Error(`Không có câu listen-spell ${id}`);
  const c2 = s.variant === "sentence"
    ? ["C-2a", "C-2b", ...(s.lessonId === "lesson-02" || s.lessonId === "lesson-11" ? ["C-2c"] : []), "C-2d"]
    : [];
  return ["P-2", "C-1", ...c2, "C-3a", "C-3b", "C-3c", "C-4", "C-5a", "C-5b"].join(", ");
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export interface ListenSpellQuestionSource extends LessonQuestionSource {
  /** Câu nguồn của văn bản nghe ("sb-u1-03.explanationEn"), hoặc undefined với nghe-từ. */
  speechRef?: string;
  /** Câu bị thay trong vòng (id). */
  replacesId: string;
}

export const LISTEN_SPELL_QUESTION_SOURCES: ListenSpellQuestionSource[] = LISTEN_SPELL_SPECS.map(
  (s): ListenSpellQuestionSource => {
    const ls = LESSON_SOURCES.find((x) => x.lesson.id === s.lessonId);
    if (!ls) throw new Error(`${s.id}: không có bài ${s.lessonId}`);
    const w = ls.lesson.words.find((x) => x.en === s.word);
    if (!w) throw new Error(`${s.id}: "${s.word}" không phải từ của ${s.lessonId}`);
    // C-4: difficulty kiểm theo unscramble cùng từ.
    const un = BASE_LESSON_QUESTION_SOURCES.map((x) => x.question).find(
      (q) => q.kind === "unscramble" && q.lessonId === s.lessonId && q.answerEn === s.word,
    );
    if (!un) throw new Error(`${s.id}: không có unscramble cho "${s.word}"`);
    const expectDiff = s.variant === "word" ? un.difficulty : Math.min(3, un.difficulty + 1);
    if (expectDiff !== s.difficulty)
      throw new Error(`${s.id}: difficulty ${s.difficulty} khác quy tắc C-4 (${expectDiff})`);

    let speechTextEn = s.word;
    let speechRef: string | undefined;
    if (s.variant === "sentence") {
      if (!s.speechSource) throw new Error(`${s.id}: nghe-câu thiếu speechSource`);
      const { questionId, field } = s.speechSource;
      const src = BASE_LESSON_QUESTION_SOURCES.find((x) => x.question.id === questionId)?.question;
      if (!src) throw new Error(`${s.id}: không có câu nguồn ${questionId}`);
      if (src.lessonId !== s.lessonId) throw new Error(`${s.id}: câu nguồn ${questionId} khác bài`);
      const text = (src as unknown as Record<string, unknown>)[field];
      if (typeof text !== "string" || text.trim() === "")
        throw new Error(`${s.id}: câu nguồn ${questionId} không có trường ${field}`);
      if (!new RegExp(`\\b${escapeRe(s.word)}\\b`, "i").test(text))
        throw new Error(`${s.id}: câu nguồn "${text}" không chứa từ "${s.word}"`);
      speechTextEn = text;
      speechRef = `${questionId}.${field}`;
    }
    return {
      sourceRef: "S-00",
      proposalRef: `listen-spell-proposals.md: ${s.id}`,
      speechRef,
      replacesId: s.replaces.questionId,
      question: {
        id: s.id, kind: "listen-spell", topic: "lessons", lessonId: s.lessonId,
        difficulty: s.difficulty,
        promptEn: "Listen and spell.",
        variant: s.variant,
        answerEn: s.word,
        speechTextEn,
        hintAsset: w.asset,
        hintAlt: w.alt,
        readingFallback: { promptEn: "Look and spell." },
        explanationEn: s.variant === "word" ? `The word is "${s.word}".` : speechTextEn,
      },
    };
  },
);

// Câu listen-spell NỐI SAU cùng: mọi câu cũ giữ vị trí, id, nội dung.
export const LESSON_QUESTION_SOURCES: LessonQuestionSource[] = [
  ...BASE_LESSON_QUESTION_SOURCES,
  ...LISTEN_SPELL_QUESTION_SOURCES,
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
// Đổi ô trong mẫu vòng theo bài (Unit 5–16):
// - lesson-05: fill2 → fill1 (square, fill thật), Đợt duyệt B #3 (CT-08, Q4).
// - lesson-11: fill2 → câu fill thêm "She's ___ a bike." (Đợt duyệt B #3, CT-09, Q3).
// - lesson-13: picture2 → picture3, unscramble1 → unscramble3 để đủ 4 số (D-11, D-7b).
const ROUND_SLOT_OVERRIDE: Record<string, Record<string, string>> = {
  "lesson-05": { fill2: "fill1" },
  "lesson-11": { fill2: "fillExtra" },
  "lesson-13": { picture2: "picture3", unscramble1: "unscramble3" },
};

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
    const swap = ROUND_SLOT_OVERRIDE[ls.lesson.id] ?? {};
    const questionIds = ROUND_PATTERN.map((tok) =>
      tok.startsWith("R") ? extra[Number(tok.slice(1))] : BUILDS[i].bank[swap[tok] ?? tok],
    );
    for (const id of questionIds) if (!id) throw new Error(`${ls.lesson.id}: ô vòng trống`);
    // C-5b: câu listen-spell thay đúng câu đã duyệt, cùng vị trí; câu bị thay vẫn ở ngân hàng.
    for (const s of LISTEN_SPELL_SPECS.filter((x) => x.lessonId === ls.lesson.id)) {
      const { questionId, kind, index } = s.replaces;
      if (questionIds[index] !== questionId)
        throw new Error(`${ls.lesson.id}: ô ${index} là ${questionIds[index]}, không phải câu bị thay ${questionId} (${s.id})`);
      const old = BASE_LESSON_QUESTION_SOURCES.find((x) => x.question.id === questionId)?.question;
      if (old?.kind !== kind) throw new Error(`${s.id}: câu bị thay ${questionId} không phải dạng ${kind}`);
      questionIds[index] = s.id;
    }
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
const NUMBER_WORDS: Record<string, string> = { one: "1", two: "2", three: "3" };
const COLOR_WORDS = new Set(["red", "blue", "yellow"]);
const FAMILY_WORDS = new Set(["brother", "sister", "mother"]);

export function oddAssetOf(word: string): string {
  if (COLOR_WORDS.has(word)) return `/illustrations/colour-${word}.svg`;
  if (FAMILY_WORDS.has(word)) return `/illustrations/family-${word}.svg`;
  if (NUMBER_WORDS[word]) return `/illustrations/number-${NUMBER_WORDS[word]}.svg`;
  return `/illustrations/${word}.svg`;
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
    // Chỉ nguồn từ Unit 1–4 (giữ nguyên truy vết odd-one-out cũ).
    const sources = words.map((w) => WORD_SOURCE_U1_4[w]).filter(Boolean);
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
