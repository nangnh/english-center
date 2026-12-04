// Nguồn dữ liệu Luyện âm (run 2026-12-04-phonics-practice, T-11).
// Bảng ĐÃ DUYỆT ở GATE-CONTENT (04/12/2026). Thứ tự ưu tiên khi lệch nhau:
//   1. .ai/runs/2026-12-04-phonics-practice/artifacts/phonics-content-decisions.md (C-1…C-14)
//   2. phonics-content-independent-review.md (Q-1 từ khác bài, Q-2/Q-3/Q-4/Q-5 sửa nhiễu)
//   3. phonics-content-proposal.md (T-1: âm, marks, bảng loại trừ 4 cột, bảng câu)
// Không thêm từ ngoài 49 từ của lessons.json. Không viết câu tiếng Anh ngoài các mẫu
// đã duyệt (C-2 tiêu đề, C-8 đề, C-9 giải thích). asset/alt KHÔNG nằm ở đây: generator
// chép từ lessons.json. `sourceRef`, `change` chỉ nằm trong script này, không ghi JSON.
//
// Dùng import tương đối ".js" (chạy dưới tsx, cùng phong cách lessons-source.ts).

import type { Difficulty } from "../../src/types/index.js";
import type { PhonicsSoundPosition, PhonicsUnitRule } from "../../src/types/phonics.js";

export const DECISIONS_REF = ".ai/runs/2026-12-04-phonics-practice/artifacts/phonics-content-decisions.md";

/** C-2: tiêu đề "Sound {x}" (chỉ hiển thị). */
export const titleEn = (display: string): string => `Sound ${display}`;
/** C-8: đề Find (mới, chỉ hiển thị) và đề Odd one out (đã có mp3). */
export const FIND_PROMPT_EN = "Which picture has this sound?";
export const ODD_PROMPT_EN = "Find the odd one out.";
/** C-9: giải thích sau khi chấm, chỉ hiển thị. */
export const findExplanationEn = (word: string, display: string): string =>
  `"${word}" has the "${display}" sound.`;
export const oddExplanationEn = (word: string, display: string): string =>
  `"${word}" does not have the "${display}" sound.`;

/** Một từ Meet: marks là cặp [start, end) theo bảng T-1 mục 1, đã chỉnh theo C-3. */
export interface MeetSource {
  en: string;
  marks: Array<[number, number]>;
  position: PhonicsSoundPosition;
}

/**
 * Một câu Find/Odd. `answer` là đáp án đúng; `others` là 2 tranh còn lại.
 * Find: answer có âm, others không có âm. Odd: answer không có âm, others có âm
 * (từ của bài hoặc từ khác bài trong `crossLessonWords`, C-4).
 * `change` ghi chỗ khác bảng T-1 (C-4/C-7) để lập phonics-final.md.
 */
export interface ItemSource {
  id: string;
  step: "find" | "odd";
  answer: string;
  others: [string, string];
  difficulty: Difficulty;
  change?: string;
}

export interface PhonicsUnitSource {
  sourceRef: string;
  /** Chữ hiển thị trong tiêu đề và giải thích (C-2: U5 "qu"). */
  display: string;
  rule: PhonicsUnitRule;
  meet: MeetSource[];
  /** C-4/Q-1: từ khác bài có cả chữ đích lẫn âm đích (rỗng ở U5, U6, U7, U9, U15). */
  crossLessonWords: string[];
  items: ItemSource[];
}

const REF_T1 = `${DECISIONS_REF}; phonics-content-proposal.md mục 1–3`;
const REF_Q1 = `${DECISIONS_REF} C-4; phonics-content-independent-review.md Q-1`;

/** Bảng loại trừ 4 cột của T-1 (mục 2), gộp; cộng các sửa C-7 ghi rõ ở từng Unit. */
const ex = (...cols: string[][]): string[] => [...new Set(cols.flat())];

export const PHONICS_SOURCES: PhonicsUnitSource[] = [
  {
    sourceRef: `${REF_T1}; ${REF_Q1}`,
    display: "p",
    rule: {
      lessonId: "lesson-01",
      unit: 1,
      sound: "p",
      graphemes: ["p"],
      targetLetters: ["p"],
      excludedWords: ex(
        ["grapes", "teapot"],
        [],
        ["bike", "rainbow", "box", "volleyball", "zebu", "zebra", "table", "brother", "blanket"],
        ["sail", "quiz", "riding"]
      ),
    },
    meet: [
      { en: "pasta", marks: [[0, 1]], position: "start" },
      { en: "popcorn", marks: [[0, 1], [2, 3]], position: "start" },
      { en: "pizza", marks: [[0, 1]], position: "start" },
    ],
    crossLessonWords: ["grapes", "teapot"],
    items: [
      { id: "ph-u01-f1", step: "find", answer: "pasta", others: ["kite", "sand"], difficulty: 1 },
      { id: "ph-u01-f2", step: "find", answer: "popcorn", others: ["road", "van"], difficulty: 1 },
      { id: "ph-u01-f3", step: "find", answer: "pizza", others: ["sea", "fox"], difficulty: 1 },
      { id: "ph-u01-f4", step: "find", answer: "grapes", others: ["kite", "van"], difficulty: 2, change: "C-4: câu Find mới, đáp án là từ khác bài (grapes, U12)" },
      { id: "ph-u01-o1", step: "odd", answer: "jam", others: ["pasta", "teapot"], difficulty: 2, change: "C-4: popcorn → teapot (U16)" },
      { id: "ph-u01-o2", step: "odd", answer: "cake", others: ["popcorn", "grapes"], difficulty: 2, change: "C-4: pizza → grapes (U12)" },
    ],
  },
  {
    sourceRef: `${REF_T1}; ${REF_Q1}`,
    display: "k",
    rule: {
      lessonId: "lesson-02",
      unit: 2,
      sound: "k",
      graphemes: ["k"],
      targetLetters: ["k"],
      excludedWords: ex(
        ["cake", "blanket"],
        ["popcorn", "question", "square", "quiz", "box", "fox", "ox"],
        ["yogurt", "grapes", "grandmother"],
        ["rainbow", "juice", "van", "yams", "zebu", "riding", "driving", "shoes"]
      ),
    },
    meet: [
      { en: "kite", marks: [[0, 1]], position: "start" },
      // Âm /k/ ở cuối từ (e câm). validatePhonicsSets xét vị trí theo CHỮ (đoạn tô
      // chạm cuối từ), nên ghi "middle"; độ khó vẫn theo âm (2, C-11).
      { en: "bike", marks: [[2, 3]], position: "middle" },
      { en: "kitten", marks: [[0, 1]], position: "start" },
    ],
    crossLessonWords: ["cake", "blanket"],
    items: [
      { id: "ph-u02-f1", step: "find", answer: "kite", others: ["pasta", "sand"], difficulty: 1 },
      { id: "ph-u02-f2", step: "find", answer: "bike", others: ["pizza", "road"], difficulty: 2 },
      { id: "ph-u02-f3", step: "find", answer: "kitten", others: ["sea", "jam"], difficulty: 1 },
      { id: "ph-u02-f4", step: "find", answer: "cake", others: ["pizza", "jam"], difficulty: 2, change: "C-4: câu Find mới, đáp án là từ khác bài (cake, U12); không dùng blanket (Q-6)" },
      { id: "ph-u02-o1", step: "odd", answer: "volleyball", others: ["kite", "cake"], difficulty: 2, change: "C-4: bike → cake (U12)" },
      { id: "ph-u02-o2", step: "odd", answer: "yo-yos", others: ["kite", "blanket"], difficulty: 2, change: "C-4: kitten → blanket (U16)" },
    ],
  },
  {
    sourceRef: `${REF_T1}; ${REF_Q1}`,
    display: "s",
    rule: {
      lessonId: "lesson-03",
      unit: 3,
      sound: "s",
      graphemes: ["s"],
      targetLetters: ["s"],
      excludedWords: ex(
        ["pasta", "question", "square", "yams", "yo-yos", "sliding", "grapes", "sister", "shirts", "shoes", "shorts"],
        ["pizza", "box", "fox", "ox", "juice"],
        ["quiz", "zoo", "zebu", "zebra"],
        ["bike", "village"]
      ),
    },
    meet: [
      { en: "sail", marks: [[0, 1]], position: "start" },
      { en: "sand", marks: [[0, 1]], position: "start" },
      { en: "sea", marks: [[0, 1]], position: "start" },
    ],
    crossLessonWords: ["pasta", "square", "sliding", "grapes", "sister"],
    items: [
      { id: "ph-u03-f1", step: "find", answer: "sail", others: ["popcorn", "kitten"], difficulty: 1 },
      { id: "ph-u03-f2", step: "find", answer: "sand", others: ["jam", "van"], difficulty: 1 },
      { id: "ph-u03-f3", step: "find", answer: "sea", others: ["rainbow", "tent"], difficulty: 1 },
      { id: "ph-u03-f4", step: "find", answer: "pasta", others: ["jam", "popcorn"], difficulty: 2, change: "C-4: câu Find mới, đáp án là từ khác bài (pasta, U1)" },
      { id: "ph-u03-o1", step: "odd", answer: "river", others: ["sail", "sister"], difficulty: 2, change: "C-4: sand → sister (U14)" },
      { id: "ph-u03-o2", step: "odd", answer: "road", others: ["sand", "sliding"], difficulty: 2, change: "C-4: sea → sliding (U11)" },
    ],
  },
  {
    sourceRef: `${REF_T1}; ${REF_Q1}`,
    display: "r",
    rule: {
      lessonId: "lesson-04",
      unit: 4,
      sound: "r",
      graphemes: ["r"],
      targetLetters: ["r"],
      excludedWords: ex(
        ["popcorn", "square", "yogurt", "zebra", "riding", "driving", "grapes", "thirteen", "fourteen", "brother", "sister", "grandmother", "shirts", "shorts"],
        [],
        [],
        ["sea", "question", "jam", "zoo"]
      ),
    },
    meet: [
      { en: "rainbow", marks: [[0, 1]], position: "start" },
      { en: "river", marks: [[0, 1]], position: "start" },
      { en: "road", marks: [[0, 1]], position: "start" },
    ],
    crossLessonWords: ["zebra", "riding", "driving", "grapes", "brother"],
    items: [
      { id: "ph-u04-f1", step: "find", answer: "rainbow", others: ["pasta", "kite"], difficulty: 1 },
      { id: "ph-u04-f2", step: "find", answer: "river", others: ["pizza", "bike"], difficulty: 1 },
      { id: "ph-u04-f3", step: "find", answer: "road", others: ["kitten", "sand"], difficulty: 1 },
      { id: "ph-u04-f4", step: "find", answer: "zebra", others: ["kitten", "pizza"], difficulty: 2, change: "C-4: câu Find mới, đáp án là từ khác bài (zebra, U10)" },
      { id: "ph-u04-o1", step: "odd", answer: "sand", others: ["rainbow", "grapes"], difficulty: 2, change: "C-4: river → grapes (U12)" },
      { id: "ph-u04-o2", step: "odd", answer: "sail", others: ["rainbow", "brother"], difficulty: 2, change: "C-4: road → brother (U14)" },
    ],
  },
  {
    sourceRef: REF_T1,
    display: "qu",
    rule: {
      lessonId: "lesson-05",
      unit: 5,
      sound: "q",
      graphemes: ["qu"],
      targetLetters: ["q"],
      excludedWords: ex(
        [],
        [],
        ["popcorn", "kite", "bike", "kitten", "box", "fox", "ox", "yogurt", "grapes", "cake", "grandmother", "blanket"],
        []
      ),
    },
    meet: [
      { en: "question", marks: [[0, 2]], position: "start" },
      { en: "square", marks: [[1, 3]], position: "middle" },
      { en: "quiz", marks: [[0, 2]], position: "start" },
    ],
    crossLessonWords: [],
    items: [
      { id: "ph-u05-f1", step: "find", answer: "question", others: ["pasta", "sand"], difficulty: 1 },
      { id: "ph-u05-f2", step: "find", answer: "square", others: ["pizza", "road"], difficulty: 2 },
      { id: "ph-u05-f3", step: "find", answer: "quiz", others: ["sea", "sail"], difficulty: 1 },
      { id: "ph-u05-o1", step: "odd", answer: "river", others: ["question", "quiz"], difficulty: 2 },
      { id: "ph-u05-o2", step: "odd", answer: "rainbow", others: ["question", "square"], difficulty: 2 },
    ],
  },
  {
    sourceRef: `${REF_T1}; ${DECISIONS_REF} C-7; phonics-content-independent-review.md Q-2`,
    display: "x",
    rule: {
      lessonId: "lesson-06",
      unit: 6,
      sound: "x",
      graphemes: ["x"],
      targetLetters: ["x"],
      excludedWords: ex([], [], [], ["popcorn", "juice"]),
    },
    meet: [
      { en: "box", marks: [[2, 3]], position: "end" },
      { en: "fox", marks: [[2, 3]], position: "end" },
      { en: "ox", marks: [[1, 2]], position: "end" },
    ],
    crossLessonWords: [],
    items: [
      { id: "ph-u06-f1", step: "find", answer: "box", others: ["jam", "road"], difficulty: 2, change: "C-7/Q-2: nhiễu sand → jam" },
      { id: "ph-u06-f2", step: "find", answer: "fox", others: ["road", "van"], difficulty: 2, change: "C-7/Q-2: nhiễu pasta, bike → road, van" },
      { id: "ph-u06-f3", step: "find", answer: "ox", others: ["river", "rainbow"], difficulty: 2, change: "C-7/Q-2: nhiễu sea → river" },
      // C-7: giữ kitten, kite ở 2 câu Odd (không có lựa chọn sạch).
      { id: "ph-u06-o1", step: "odd", answer: "kitten", others: ["fox", "ox"], difficulty: 2 },
      { id: "ph-u06-o2", step: "odd", answer: "kite", others: ["box", "ox"], difficulty: 2 },
    ],
  },
  {
    sourceRef: REF_T1,
    display: "j",
    rule: {
      lessonId: "lesson-07",
      unit: 7,
      sound: "j",
      graphemes: ["j"],
      targetLetters: ["j"],
      excludedWords: ex([], ["village"], ["question", "yogurt", "yams", "yo-yos"], ["zoo"]),
    },
    meet: [
      { en: "juice", marks: [[0, 1]], position: "start" },
      { en: "jelly", marks: [[0, 1]], position: "start" },
      { en: "jam", marks: [[0, 1]], position: "start" },
    ],
    crossLessonWords: [],
    items: [
      { id: "ph-u07-f1", step: "find", answer: "juice", others: ["kite", "sand"], difficulty: 1 },
      { id: "ph-u07-f2", step: "find", answer: "jelly", others: ["road", "fox"], difficulty: 1 },
      { id: "ph-u07-f3", step: "find", answer: "jam", others: ["box", "rainbow"], difficulty: 1 },
      { id: "ph-u07-o1", step: "odd", answer: "pasta", others: ["juice", "jelly"], difficulty: 2 },
      { id: "ph-u07-o2", step: "odd", answer: "popcorn", others: ["jelly", "jam"], difficulty: 2 },
    ],
  },
  {
    sourceRef: `${REF_T1}; ${REF_Q1}`,
    display: "v",
    rule: {
      lessonId: "lesson-08",
      unit: 8,
      sound: "v",
      graphemes: ["v"],
      targetLetters: ["v"],
      excludedWords: ex(
        ["river", "driving", "eleven"],
        [],
        ["bike", "rainbow", "box", "fox", "zebu", "zebra", "table", "fourteen", "fifteen", "brother", "blanket"],
        []
      ),
    },
    meet: [
      { en: "village", marks: [[0, 1]], position: "start" },
      { en: "van", marks: [[0, 1]], position: "start" },
      { en: "volleyball", marks: [[0, 1]], position: "start" },
    ],
    crossLessonWords: ["river", "driving", "eleven"],
    items: [
      { id: "ph-u08-f1", step: "find", answer: "village", others: ["pasta", "sand"], difficulty: 1 },
      { id: "ph-u08-f2", step: "find", answer: "van", others: ["jam", "sea"], difficulty: 1 },
      { id: "ph-u08-f3", step: "find", answer: "volleyball", others: ["kitten", "pizza"], difficulty: 1 },
      { id: "ph-u08-f4", step: "find", answer: "river", others: ["sea", "sand"], difficulty: 2, change: "C-4: câu Find mới, đáp án là từ khác bài (river, U4)" },
      { id: "ph-u08-o1", step: "odd", answer: "road", others: ["village", "driving"], difficulty: 2, change: "C-4: van → driving (U11)" },
      { id: "ph-u08-o2", step: "odd", answer: "kite", others: ["van", "eleven"], difficulty: 2, change: "C-4: volleyball → eleven (U13)" },
    ],
  },
  {
    sourceRef: REF_T1,
    display: "y",
    rule: {
      lessonId: "lesson-09",
      unit: 9,
      sound: "y",
      graphemes: ["y"],
      targetLetters: ["y"],
      excludedWords: ex(["jelly", "volleyball"], [], ["juice", "jam", "village"], []),
    },
    meet: [
      { en: "yogurt", marks: [[0, 1]], position: "start" },
      { en: "yams", marks: [[0, 1]], position: "start" },
      { en: "yo-yos", marks: [[0, 1], [3, 4]], position: "start" },
    ],
    crossLessonWords: [],
    items: [
      { id: "ph-u09-f1", step: "find", answer: "yogurt", others: ["popcorn", "sand"], difficulty: 1 },
      { id: "ph-u09-f2", step: "find", answer: "yams", others: ["pizza", "fox"], difficulty: 1 },
      { id: "ph-u09-f3", step: "find", answer: "yo-yos", others: ["road", "van"], difficulty: 1 },
      { id: "ph-u09-o1", step: "odd", answer: "pasta", others: ["yogurt", "yams"], difficulty: 2 },
      { id: "ph-u09-o2", step: "odd", answer: "kite", others: ["yams", "yo-yos"], difficulty: 2 },
    ],
  },
  {
    sourceRef: `${REF_T1}; ${REF_Q1}`,
    display: "z",
    rule: {
      lessonId: "lesson-10",
      unit: 10,
      sound: "z",
      graphemes: ["z"],
      targetLetters: ["z"],
      excludedWords: ex(
        ["pizza", "quiz"],
        ["yams", "yo-yos", "shoes"],
        ["pasta", "sail", "sand", "sea", "question", "square", "box", "fox", "ox", "juice", "jelly", "jam", "village", "sliding", "grapes", "sister", "shirts", "shorts"],
        []
      ),
    },
    meet: [
      { en: "zoo", marks: [[0, 1]], position: "start" },
      { en: "zebu", marks: [[0, 1]], position: "start" },
      { en: "zebra", marks: [[0, 1]], position: "start" },
    ],
    // Chỉ một từ khác bài: dùng cho câu Find mới; 2 câu Odd giữ T-1 (không đủ từ).
    crossLessonWords: ["quiz"],
    items: [
      { id: "ph-u10-f1", step: "find", answer: "zoo", others: ["popcorn", "river"], difficulty: 1 },
      { id: "ph-u10-f2", step: "find", answer: "zebu", others: ["van", "road"], difficulty: 1 },
      { id: "ph-u10-f3", step: "find", answer: "zebra", others: ["bike", "rainbow"], difficulty: 1 },
      { id: "ph-u10-f4", step: "find", answer: "quiz", others: ["kite", "van"], difficulty: 2, change: "C-4: câu Find mới, đáp án là từ khác bài (quiz, U5)" },
      { id: "ph-u10-o1", step: "odd", answer: "kitten", others: ["zebu", "zebra"], difficulty: 2 },
      { id: "ph-u10-o2", step: "odd", answer: "kite", others: ["zoo", "zebra"], difficulty: 2 },
    ],
  },
  {
    sourceRef: `${REF_T1}; ${REF_Q1}`,
    display: "i",
    rule: {
      lessonId: "lesson-11",
      unit: 11,
      sound: "i",
      graphemes: ["i"],
      targetLetters: ["i"],
      excludedWords: ex(
        ["pizza", "kite", "bike", "kitten", "sail", "rainbow", "river", "question", "quiz", "juice", "village", "thirteen", "fifteen", "sister", "shirts"],
        [],
        [],
        []
      ),
    },
    // C-3: chỉ tô i đầu (-ing đọc /ɪ/).
    meet: [
      { en: "sliding", marks: [[2, 3]], position: "middle" },
      { en: "riding", marks: [[1, 2]], position: "middle" },
      { en: "driving", marks: [[2, 3]], position: "middle" },
    ],
    crossLessonWords: ["kite", "bike"],
    items: [
      { id: "ph-u11-f1", step: "find", answer: "sliding", others: ["pasta", "zoo"], difficulty: 2 },
      { id: "ph-u11-f2", step: "find", answer: "riding", others: ["sand", "jam"], difficulty: 2 },
      { id: "ph-u11-f3", step: "find", answer: "driving", others: ["sea", "yo-yos"], difficulty: 2 },
      { id: "ph-u11-f4", step: "find", answer: "kite", others: ["box", "yo-yos"], difficulty: 2, change: "C-4: câu Find mới, đáp án là từ khác bài (kite, U2)" },
      { id: "ph-u11-o1", step: "odd", answer: "box", others: ["sliding", "bike"], difficulty: 2, change: "C-4: riding → bike (U2)" },
      { id: "ph-u11-o2", step: "odd", answer: "jelly", others: ["riding", "kite"], difficulty: 2, change: "C-4: driving → kite (U2)" },
    ],
  },
  {
    sourceRef: `${REF_T1}; ${REF_Q1}`,
    display: "a",
    rule: {
      lessonId: "lesson-12",
      unit: 12,
      sound: "a",
      graphemes: ["a"],
      targetLetters: ["a"],
      excludedWords: ex(
        ["pasta", "pizza", "sail", "sand", "sea", "rainbow", "road", "square", "jam", "village", "van", "volleyball", "yams", "zebra", "grandmother", "teapot", "blanket"],
        [],
        [],
        []
      ),
    },
    meet: [
      { en: "grapes", marks: [[2, 3]], position: "middle" },
      { en: "cake", marks: [[1, 2]], position: "middle" },
      { en: "table", marks: [[1, 2]], position: "middle" },
    ],
    crossLessonWords: ["sail", "rainbow"],
    items: [
      { id: "ph-u12-f1", step: "find", answer: "grapes", others: ["popcorn", "kite"], difficulty: 2 },
      { id: "ph-u12-f2", step: "find", answer: "cake", others: ["box", "zoo"], difficulty: 2 },
      { id: "ph-u12-f3", step: "find", answer: "table", others: ["river", "yo-yos"], difficulty: 2 },
      { id: "ph-u12-f4", step: "find", answer: "rainbow", others: ["river", "kite"], difficulty: 2, change: "C-4: câu Find mới, đáp án là từ khác bài (rainbow, U4)" },
      { id: "ph-u12-o1", step: "odd", answer: "jelly", others: ["grapes", "sail"], difficulty: 2, change: "C-4: cake → sail (U3)" },
      { id: "ph-u12-o2", step: "odd", answer: "juice", others: ["cake", "rainbow"], difficulty: 2, change: "C-4: table → rainbow (U4)" },
    ],
  },
  {
    sourceRef: `${REF_T1}; ${REF_Q1}; ${DECISIONS_REF} C-7; phonics-content-independent-review.md Q-5`,
    display: "n",
    rule: {
      lessonId: "lesson-13",
      unit: 13,
      sound: "n",
      graphemes: ["n"],
      targetLetters: ["n"],
      excludedWords: ex(
        ["popcorn", "kitten", "sand", "rainbow", "question", "van", "sliding", "riding", "driving", "grandmother", "tent", "blanket"],
        [],
        ["jam", "yams"],
        ["cake"],
        // C-7/Q-5: tranh box có ký hiệu giống "11", không dùng làm nhiễu ở U13.
        ["box"]
      ),
    },
    meet: [
      { en: "eleven", marks: [[5, 6]], position: "end" },
      { en: "thirteen", marks: [[7, 8]], position: "end" },
      { en: "fourteen", marks: [[7, 8]], position: "end" },
      { en: "fifteen", marks: [[6, 7]], position: "end" },
    ],
    crossLessonWords: ["sand", "van", "tent", "rainbow"],
    items: [
      { id: "ph-u13-f1", step: "find", answer: "eleven", others: ["pasta", "sea"], difficulty: 2 },
      { id: "ph-u13-f2", step: "find", answer: "thirteen", others: ["road", "jelly"], difficulty: 2 },
      { id: "ph-u13-f3", step: "find", answer: "fourteen", others: ["bike", "zoo"], difficulty: 2 },
      { id: "ph-u13-f4", step: "find", answer: "fifteen", others: ["grapes", "table"], difficulty: 2 },
      { id: "ph-u13-f5", step: "find", answer: "van", others: ["road", "bike"], difficulty: 2, change: "C-4: câu Find mới, đáp án là từ khác bài (van, U8)" },
      { id: "ph-u13-o1", step: "odd", answer: "bike", others: ["eleven", "sand"], difficulty: 2, change: "C-7/Q-5: nhiễu box → bike; C-4: thirteen → sand (U3)" },
      { id: "ph-u13-o2", step: "odd", answer: "kite", others: ["fourteen", "rainbow"], difficulty: 2, change: "C-4: fifteen → rainbow (U4)" },
    ],
  },
  {
    sourceRef: `${REF_T1}; ${REF_Q1}; ${DECISIONS_REF} C-7; phonics-content-independent-review.md Q-3`,
    display: "er",
    rule: {
      lessonId: "lesson-14",
      unit: 14,
      sound: "er",
      graphemes: ["er"],
      targetLetters: ["er"],
      excludedWords: ex(
        ["river"],
        ["yogurt", "thirteen", "shirts"],
        ["popcorn", "rainbow", "road", "square", "zebra", "riding", "driving", "grapes", "fourteen", "shorts"],
        ["sea", "question", "quiz", "jam"],
        // C-7/Q-3: pasta có /ə/ cuối gần /ər/, không dùng làm nhiễu ở U14.
        ["pasta"]
      ),
    },
    meet: [
      { en: "brother", marks: [[5, 7]], position: "end" },
      { en: "sister", marks: [[4, 6]], position: "end" },
      { en: "grandmother", marks: [[9, 11]], position: "end" },
    ],
    // Chỉ một từ khác bài: dùng cho câu Find mới; 2 câu Odd giữ T-1 (không đủ từ).
    crossLessonWords: ["river"],
    items: [
      { id: "ph-u14-f1", step: "find", answer: "brother", others: ["box", "sand"], difficulty: 2, change: "C-7/Q-3: nhiễu pasta → box" },
      { id: "ph-u14-f2", step: "find", answer: "sister", others: ["kitten", "zoo"], difficulty: 2 },
      { id: "ph-u14-f3", step: "find", answer: "grandmother", others: ["bike", "jelly"], difficulty: 2 },
      { id: "ph-u14-f4", step: "find", answer: "river", others: ["sand", "kite"], difficulty: 2, change: "C-4: câu Find mới, đáp án là từ khác bài (river, U4)" },
      { id: "ph-u14-o1", step: "odd", answer: "kite", others: ["brother", "sister"], difficulty: 2 },
      { id: "ph-u14-o2", step: "odd", answer: "box", others: ["sister", "grandmother"], difficulty: 2 },
    ],
  },
  {
    sourceRef: `${REF_T1}; ${DECISIONS_REF} C-7; phonics-content-independent-review.md Q-4`,
    display: "sh",
    rule: {
      lessonId: "lesson-15",
      unit: 15,
      sound: "sh",
      graphemes: ["sh"],
      targetLetters: ["sh"],
      excludedWords: ex(
        [],
        [],
        ["pasta", "pizza", "sail", "sand", "sea", "question", "square", "box", "fox", "ox", "juice", "sliding", "grapes", "sister"],
        [],
        // C-7: U15 không dùng jam, jelly, juice làm nhiễu.
        ["jam", "jelly", "juice"]
      ),
    },
    meet: [
      { en: "shirts", marks: [[0, 2]], position: "start" },
      { en: "shoes", marks: [[0, 2]], position: "start" },
      { en: "shorts", marks: [[0, 2]], position: "start" },
    ],
    crossLessonWords: [],
    items: [
      { id: "ph-u15-f1", step: "find", answer: "shirts", others: ["popcorn", "road"], difficulty: 1 },
      { id: "ph-u15-f2", step: "find", answer: "shoes", others: ["kitten", "van"], difficulty: 1, change: "C-7/Q-4: nhiễu jam → van" },
      { id: "ph-u15-f3", step: "find", answer: "shorts", others: ["rainbow", "van"], difficulty: 1 },
      { id: "ph-u15-o1", step: "odd", answer: "kite", others: ["shirts", "shoes"], difficulty: 2 },
      { id: "ph-u15-o2", step: "odd", answer: "road", others: ["shoes", "shorts"], difficulty: 2, change: "C-7/Q-4: đáp án (nhiễu) jelly → road" },
    ],
  },
  {
    sourceRef: `${REF_T1}; ${REF_Q1}; ${DECISIONS_REF} C-7; phonics-content-independent-review.md Q-4`,
    display: "t",
    rule: {
      lessonId: "lesson-16",
      unit: 16,
      sound: "t",
      graphemes: ["t"],
      targetLetters: ["t"],
      excludedWords: ex(
        ["pasta", "kite", "kitten", "question", "yogurt", "table", "thirteen", "fourteen", "fifteen", "brother", "sister", "grandmother", "shirts", "shorts"],
        ["pizza"],
        ["sand", "road", "sliding", "riding", "driving"],
        ["sail", "sea", "yams"],
        // C-7: U16 không dùng jam, jelly, juice làm nhiễu.
        ["jam", "jelly", "juice"]
      ),
    },
    meet: [
      { en: "tent", marks: [[0, 1], [3, 4]], position: "start-end" },
      { en: "teapot", marks: [[0, 1], [5, 6]], position: "start-end" },
      { en: "blanket", marks: [[6, 7]], position: "end" },
    ],
    crossLessonWords: ["pasta", "kite", "yogurt", "table", "sister"],
    items: [
      { id: "ph-u16-f1", step: "find", answer: "tent", others: ["bike", "river"], difficulty: 1 },
      { id: "ph-u16-f2", step: "find", answer: "teapot", others: ["cake", "zoo"], difficulty: 1 },
      { id: "ph-u16-f3", step: "find", answer: "blanket", others: ["fox", "zoo"], difficulty: 2, change: "C-7/Q-4: nhiễu juice → zoo" },
      { id: "ph-u16-f4", step: "find", answer: "table", others: ["fox", "cake"], difficulty: 1, change: "C-4: câu Find mới, đáp án là từ khác bài (table, U12)" },
      { id: "ph-u16-o1", step: "odd", answer: "box", others: ["tent", "kite"], difficulty: 2, change: "C-4: teapot → kite (U2)" },
      { id: "ph-u16-o2", step: "odd", answer: "river", others: ["teapot", "yogurt"], difficulty: 2, change: "C-7/Q-4: đáp án (nhiễu) jam → river; C-4: blanket → yogurt (U9)" },
    ],
  },
];
