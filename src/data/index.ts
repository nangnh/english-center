// Nạp ngân hàng câu hỏi và các vòng từ JSON cục bộ.
import type { Lesson, Question, Round } from "@/types";
import questionsJson from "./questions.json";
import roundsJson from "./rounds.json";
import lessonsJson from "./lessons.json";
import lessonQuestionsJson from "./lesson-questions.json";
import lessonRoundsJson from "./lesson-rounds.json";
import oddQuestionsJson from "./odd-questions.json";

// QUESTIONS giữ đúng 253 câu cũ (chủ đề) để luyện nhanh theo chủ đề và các test cũ không đổi.
export const QUESTIONS: Question[] = questionsJson as unknown as Question[];
// Câu của bài học mới và câu "odd one out" nằm riêng, gộp lại trong ALL_QUESTIONS.
export const LESSON_QUESTIONS: Question[] = lessonQuestionsJson as unknown as Question[];
export const ODD_QUESTIONS: Question[] = oddQuestionsJson as unknown as Question[];
export const ALL_QUESTIONS: Question[] = [...QUESTIONS, ...LESSON_QUESTIONS, ...ODD_QUESTIONS];
// ROUNDS giữ đúng 8 vòng thi; vòng của bài học nằm riêng trong LESSON_ROUNDS.
export const ROUNDS = roundsJson as unknown as Round[];
export const LESSONS = lessonsJson as unknown as Lesson[];
export const LESSON_ROUNDS = lessonRoundsJson as unknown as Round[];

const QUESTION_MAP = new Map(ALL_QUESTIONS.map((q) => [q.id, q]));

export function getQuestion(id: string): Question | undefined {
  return QUESTION_MAP.get(id);
}

export function getRound(id: string): Round | undefined {
  return ROUNDS.find((r) => r.id === id) ?? LESSON_ROUNDS.find((r) => r.id === id);
}

export function getLesson(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}

export function getQuestionsByLesson(lessonId: string): Question[] {
  return ALL_QUESTIONS.filter((q) => q.lessonId === lessonId);
}

export function getQuestionsForRound(roundId: string): Question[] {
  const round = getRound(roundId);
  if (!round) return [];
  return round.questionIds
    .map((qid) => QUESTION_MAP.get(qid))
    .filter((q): q is Question => Boolean(q));
}

export function getQuestionsByTopic(topic: string): Question[] {
  return QUESTIONS.filter((q) => q.topic === topic);
}
