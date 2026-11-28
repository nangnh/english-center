import type { Topic } from "@/types";

// Tên chủ đề bằng tiếng Anh (theo phạm vi trong product.md) và biểu tượng.
// Nhãn tiếng Việt dùng TOPIC_LABELS_VI có sẵn trong "@/types".
export const TOPIC_LABELS_EN: Record<Topic, string> = {
  alphabet: "Alphabet",
  colors: "Colors",
  animals: "Animals",
  family: "Family",
  "school-things": "School things",
  // U+2060 (word joiner) quanh gạch nối để "1–20" không bị ngắt dòng.
  numbers: "Numbers 1\u2060–\u206020",
  food: "Food",
  lessons: "Lessons",
};

export const TOPIC_EMOJI: Record<Topic, string> = {
  alphabet: "🔤",
  colors: "🎨",
  animals: "🐾",
  family: "👪",
  "school-things": "🎒",
  numbers: "🔢",
  food: "🍎",
  lessons: "📖",
};
