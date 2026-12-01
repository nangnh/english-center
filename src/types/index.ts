// Kiểu dữ liệu lõi cho English Garden.
// Question là discriminated union theo 5 dạng câu hỏi (design.md).

export type Topic =
  | "alphabet"
  | "colors"
  | "animals"
  | "family"
  | "school-things"
  | "numbers"
  | "food"
  | "lessons"; // câu thuộc bài học Global Success; ẩn khỏi /topics

export const TOPICS: Topic[] = [
  "alphabet",
  "colors",
  "animals",
  "family",
  "school-things",
  "numbers",
  "food",
];

export const TOPIC_LABELS_VI: Record<Topic, string> = {
  alphabet: "Bảng chữ cái",
  colors: "Màu sắc",
  animals: "Động vật",
  family: "Gia đình",
  "school-things": "Đồ dùng học tập",
  numbers: "Số 1–20",
  food: "Thức ăn",
  lessons: "Bài học",
};

export type QuestionKind =
  | "choice"
  | "picture-choice"
  | "matching"
  | "fill"
  | "listening-choice"
  | "spell-fill"
  | "unscramble"
  | "odd-one-out"
  | "sentence-builder"
  | "listen-spell";

// Bộ 7 dạng bắt buộc cho MỖI vòng (thi và bài). Không gồm odd-one-out.
export const QUESTION_KINDS: QuestionKind[] = [
  "choice",
  "picture-choice",
  "matching",
  "fill",
  "listening-choice",
  "spell-fill",
  "unscramble",
];

// Mọi dạng hợp lệ, gồm cả dạng mới (không bắt buộc trong mỗi vòng).
export const ALL_QUESTION_KINDS: QuestionKind[] = [
  ...QUESTION_KINDS,
  "odd-one-out",
  "sentence-builder",
  "listen-spell",
];

export const QUESTION_KIND_LABELS_VI: Record<QuestionKind, string> = {
  choice: "Chọn đáp án",
  "picture-choice": "Chọn tranh",
  matching: "Nối cặp",
  fill: "Điền chữ/từ",
  "listening-choice": "Nghe chọn đáp án",
  "spell-fill": "Điền chữ còn thiếu",
  unscramble: "Sắp xếp chữ cái",
  "odd-one-out": "Tìm từ khác loại",
  "sentence-builder": "Sắp xếp từ thành câu",
  "listen-spell": "Nghe rồi ghép chữ",
};

export type Difficulty = 1 | 2 | 3;

interface QuestionBase {
  id: string;
  topic: Topic;
  difficulty: Difficulty;
  // Câu cũ: promptVi/explanationVi. Câu bài mới (id g-): promptEn/explanationEn.
  // Validation: mỗi cặp phải có Vi HOẶC En.
  promptVi?: string; // hướng dẫn tiếng Việt
  explanationVi?: string; // giải thích tiếng Việt ngắn
  promptEn?: string; // hướng dẫn tiếng Anh đơn giản
  explanationEn?: string; // giải thích tiếng Anh đơn giản
  lessonId?: string; // id bài (Lesson.id) mà câu thuộc về
}

export interface ChoiceOption {
  id: string;
  textEn: string;
}

// Tranh làm đề bài (vd "What is this?" kèm tranh con mèo). Tùy chọn.
export interface PromptImage {
  asset: string; // đường dẫn SVG trong /illustrations
  alt: string; // mô tả truy cập
}

export interface ChoiceQuestion extends QuestionBase {
  kind: "choice";
  questionEn: string; // nội dung tiếng Anh của câu hỏi
  options: ChoiceOption[];
  correctOptionId: string;
  promptImage?: PromptImage;
}

export interface PictureOption {
  id: string;
  asset: string; // đường dẫn SVG trong /illustrations
  alt: string; // mô tả truy cập
}

export interface PictureChoiceQuestion extends QuestionBase {
  kind: "picture-choice";
  questionEn: string;
  options: PictureOption[];
  correctOptionId: string;
}

export interface MatchingPair {
  id: string;
  leftEn: string; // từ tiếng Anh
  rightVi?: string; // nghĩa tiếng Việt (nội dung cũ)
  rightAsset?: string; // hoặc hình SVG (nội dung bài mới)
  rightAlt?: string; // alt tiếng Anh của hình
}

export interface MatchingQuestion extends QuestionBase {
  kind: "matching";
  pairs: MatchingPair[]; // đúng 3 cặp; tính là 1 câu
}

export interface FillQuestion extends QuestionBase {
  kind: "fill";
  questionEn: string; // câu có chỗ trống, dùng "___"
  acceptedAnswers: string[]; // các đáp án hợp lệ
  promptImage?: PromptImage;
}

export interface ListeningChoiceQuestion extends QuestionBase {
  kind: "listening-choice";
  speechTextEn: string; // nội dung sẽ được đọc
  questionEn?: string; // câu hỏi tiếng Anh bổ sung (vd câu nghe chữ cái đầu); tùy chọn
  options: ChoiceOption[];
  correctOptionId: string;
  // Đề đọc tương đương khi không phát được audio; KHÔNG lộ sớm đáp án.
  readingFallback: {
    promptVi?: string;
    promptEn?: string;
    questionEn: string;
  };
}

export interface SpellFillQuestion extends QuestionBase {
  kind: "spell-fill";
  answerEn: string; // từ đầy đủ, vd "cat"
  blankIndexes: number[]; // vị trí (0-based) các chữ bị khuyết trong answerEn
  hintAsset?: string; // hình gợi ý (SVG) của từ đích; tùy chọn, phải đi kèm hintAlt
  hintAlt?: string; // mô tả hình gợi ý (tiếng Anh)
}

export interface UnscrambleQuestion extends QuestionBase {
  kind: "unscramble";
  answerEn: string; // từ đích; chữ cái xáo trộn do engine suy ra ổn định
  hintAsset?: string; // hình gợi ý (SVG) của từ đích; tùy chọn, phải đi kèm hintAlt
  hintAlt?: string; // mô tả hình gợi ý (tiếng Anh)
}

export interface OddOneOutOption {
  id: string;
  textEn: string;
  group: string; // nhóm nghĩa (vd "animals"); nhiễu cùng nhóm, đáp án khác nhóm
  asset?: string; // hình SVG của từ (tùy chọn); phải đi kèm alt
  alt?: string; // mô tả hình (tiếng Anh)
}

export interface OddOneOutQuestion extends QuestionBase {
  kind: "odd-one-out";
  questionEn: string; // vd "Which one is different?"
  options: OddOneOutOption[]; // >= 3
  correctOptionId: string; // đúng một từ khác nhóm
}

// Sắp xếp thẻ từ thành câu. Chỉ có chữ, không có trường hình (D-5).
// Chỉ dùng trong bài học (bắt buộc lessonId, promptEn, explanationEn); không vào vòng thi.
export interface SentenceBuilderQuestion extends QuestionBase {
  kind: "sentence-builder";
  words: string[]; // thẻ từ theo đúng thứ tự, không gồm dấu câu cuối
  endPunctuation: "." | "?" | "!"; // dấu câu cuối, nằm ngoài thẻ
  // Các cách xếp "đúng ngữ pháp nhưng vô nghĩa" đã duyệt (mỗi mục = chữ trên thẻ theo thứ tự,
  // không gồm dấu câu cuối). Xếp đúng một mục -> cảnh báo nhẹ, không tính lượt sai.
  nonsenseOrders?: string[][];
}

// Nghe rồi ghép chữ: nghe từ (variant "word") hoặc câu có chứa từ (variant
// "sentence"), rồi ghép các chữ cái thành từ đích. Chỉ dùng trong bài học
// (bắt buộc lessonId, promptEn, explanationEn); không vào vòng thi, đề thi thử.
// Câu nguồn (id câu gốc + trường gốc) chỉ ghi trong scripts/content/lessons-source.ts.
export interface ListenSpellQuestion extends QuestionBase {
  kind: "listen-spell";
  variant: "word" | "sentence";
  answerEn: string; // = LessonWord.en của bài lessonId; chỉ chữ a–z, >= 2 chữ
  speechTextEn: string; // word: = answerEn; sentence: câu nguồn nguyên văn
  hintAsset: string; // = asset của từ trong lessons.json; chỉ hiện sau khi nộp hoặc ở đề thay thế
  hintAlt: string; // = alt của từ trong lessons.json
  // Đề thay thế khi không phát được âm thanh (chỉ hiển thị, không phát).
  readingFallback: { promptEn: string };
}

export type Question =
  | ChoiceQuestion
  | PictureChoiceQuestion
  | MatchingQuestion
  | FillQuestion
  | ListeningChoiceQuestion
  | SpellFillQuestion
  | UnscrambleQuestion
  | OddOneOutQuestion
  | SentenceBuilderQuestion
  | ListenSpellQuestion;

export type RoundKind = "exam" | "lesson";

export interface LessonWord {
  en: string;
  asset: string; // SVG trong /illustrations
  alt: string; // mô tả tiếng Anh; không có trường nghĩa tiếng Việt
}

export interface Lesson {
  id: string;
  unit: number;
  titleEn: string;
  phonics: string;
  words: LessonWord[];
}

export interface Round {
  id: string;
  titleVi: string;
  kind?: RoundKind; // mặc định "exam"; chuỗi mở khóa chỉ xét exam
  lessonId?: string; // bắt buộc với kind "lesson"
  questionIds: string[]; // 20 câu
  stageSize: 5;
  durationSeconds: 1800;
  passScore: 150;
}

// ---- Trạng thái lượt chơi ----

export type PlayMode = "round" | "quick";

export type AttemptStatus = "idle" | "playing" | "finished";

// Đáp án người dùng theo từng dạng.
export type Answer =
  | { kind: "choice"; optionId: string }
  | { kind: "picture-choice"; optionId: string }
  | { kind: "matching"; links: Record<string, string> } // leftPairId -> rightPairId
  | { kind: "fill"; text: string }
  | { kind: "listening-choice"; optionId: string }
  | { kind: "spell-fill"; letters: Record<number, string> } // vị trí khuyết -> chữ đã điền
  | { kind: "unscramble"; order: string[] } // danh sách id ô chữ đã chọn theo thứ tự
  | { kind: "odd-one-out"; optionId: string }
  | { kind: "sentence-builder"; order: string[] } // danh sách id thẻ từ đã chọn theo thứ tự
  // Id ô chữ theo từng ô trả lời (null = ô trống); độ dài = answerEn.length.
  // Dạng mảng theo ô vì trẻ có thể chọn ô trước, điền không theo thứ tự.
  | { kind: "listen-spell"; slots: Array<string | null> };

export interface Evaluation {
  correct: boolean;
  score: number; // 10 nếu đúng, 0 nếu sai
}

export interface Attempt {
  id: string;
  mode: PlayMode;
  roundId?: string;
  topic?: Topic; // chỉ dùng cho luyện nhanh (để luyện lại đúng chủ đề)
  questionIds: string[];
  answersById: Record<string, Answer>;
  evaluationsById: Record<string, Evaluation>;
  currentIndex: number;
  startedAtMs: number;
  deadlineMs?: number; // chỉ có với chế độ vòng (30 phút)
  endedAtMs?: number;
  status: AttemptStatus;
  audioFallbackIds: string[]; // câu nghe đã chuyển sang đọc thay thế
  // Câu đã trả lời sai lần 1 và đang được làm lại (tối đa 2 lần/câu).
  // Tùy chọn để dữ liệu cũ (không có trường này) vẫn đọc được.
  retryIds?: string[];
}

export interface BestRecord {
  score: number;
  timeMs: number; // thời gian hoàn thành, dùng để phá hoà
  achievedAtMs: number;
}

export interface Progress {
  schemaVersion: 1;
  unlockedRoundIds: string[];
  bestByRound: Record<string, BestRecord>;
  attempts: Attempt[]; // chỉ giữ 50 lượt gần nhất
  activeAttemptId: string | null;
}
