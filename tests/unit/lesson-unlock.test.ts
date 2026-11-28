import { describe, it, expect } from "vitest";
import {
  createAttempt,
  engineReducer,
  totalScore,
  isPass,
  PASS_SCORE,
  MAX_ROUND_SCORE,
} from "@/lib/engine";
import {
  createInitialProgress,
  finalizeRoundAttempt,
  isRoundUnlocked,
} from "@/lib/storage";
import { nextRoundIdOf } from "@/lib/session";
import type { Attempt, ChoiceQuestion, Progress, Round } from "@/types";

const EXAM_IDS = Array.from({ length: 8 }, (_, i) => `round-${i + 1}`);

// Dữ liệu mẫu inline (src/data chưa có nội dung bài).
const sampleRounds: Round[] = [
  ...EXAM_IDS.map(
    (id) =>
      ({ id, titleVi: id, kind: "exam", questionIds: [], stageSize: 5, durationSeconds: 1800 }) as unknown as Round
  ),
  ...[1, 2, 3, 4].map(
    (n) =>
      ({
        id: `lesson-0${n}`,
        titleVi: `Bài ${n}`,
        kind: "lesson",
        lessonId: `lesson-0${n}`,
        questionIds: [],
        stageSize: 5,
        durationSeconds: 1800,
      }) as unknown as Round
  ),
];

const QS: ChoiceQuestion[] = Array.from({ length: 20 }, (_, i) => ({
  id: `q${i}`,
  kind: "choice",
  topic: "lessons",
  difficulty: 1,
  promptEn: "Look and choose.",
  questionEn: "What is this?",
  options: [
    { id: "a", textEn: "pizza" },
    { id: "b", textEn: "pasta" },
  ],
  correctOptionId: "a",
})) as unknown as ChoiceQuestion[];

/** Làm một vòng: `correct` câu đầu đúng, còn lại sai (sai 2 lần mới chấm). */
function play(roundId: string, correct: number): Attempt {
  let a = createAttempt({
    id: `att-${roundId}-${correct}`,
    mode: "round",
    roundId,
    questionIds: QS.map((q) => q.id),
    nowMs: 1000,
  });
  QS.forEach((q, i) => {
    const optionId = i < correct ? "a" : "b";
    const act = { type: "SUBMIT_ANSWER" as const, questionId: q.id, question: q, answer: { kind: "choice" as const, optionId } };
    a = engineReducer(a, act);
    a = engineReducer(a, act); // lần 2 để chốt điểm câu sai
  });
  return engineReducer(a, { type: "FINISH", nowMs: 5000 });
}

/** Chuỗi mở khóa: chỉ vòng thi, id kế theo thứ tự exam. */
function nextExam(id: string): string | undefined {
  const exams = sampleRounds.filter((r) => (r.kind ?? "exam") === "exam");
  const i = exams.findIndex((r) => r.id === id);
  return i >= 0 ? exams[i + 1]?.id : undefined;
}

function runExamChain(start: Progress): Progress {
  let p = start;
  for (const id of EXAM_IDS) {
    p = finalizeRoundAttempt(p, play(id, 15), nextExam(id));
  }
  return p;
}

describe("chấm vòng bài 10đ/câu", () => {
  it("mỗi câu đúng 10 điểm; 15 đúng = 150 đạt; 20 đúng = 200", () => {
    expect(totalScore(play("lesson-01", 15))).toBe(PASS_SCORE);
    expect(isPass(play("lesson-01", 15))).toBe(true);
    expect(totalScore(play("lesson-01", 14))).toBe(140);
    expect(isPass(play("lesson-01", 14))).toBe(false);
    expect(totalScore(play("lesson-02", 20))).toBe(MAX_ROUND_SCORE);
    expect(totalScore(play("lesson-02", 0))).toBe(0);
  });
});

describe("chuỗi mở khóa 8 vòng không đổi sau vòng bài", () => {
  it("chuỗi vòng thi đúng thứ tự round-1..round-8", () => {
    const p = runExamChain(createInitialProgress());
    expect(new Set(p.unlockedRoundIds)).toEqual(new Set(EXAM_IDS));
  });

  it("kết quả mở khóa giống hệt khi đã làm đủ vòng bài trước/sau", () => {
    const baseline = runExamChain(createInitialProgress());

    let before = createInitialProgress();
    for (const n of [1, 2, 3, 4]) {
      before = finalizeRoundAttempt(before, play(`lesson-0${n}`, 20), "round-2");
    }
    before = runExamChain(before);

    let after = runExamChain(createInitialProgress());
    for (const n of [1, 2, 3, 4]) {
      after = finalizeRoundAttempt(after, play(`lesson-0${n}`, 20), "round-2");
    }

    expect(new Set(before.unlockedRoundIds)).toEqual(new Set(baseline.unlockedRoundIds));
    expect(new Set(after.unlockedRoundIds)).toEqual(new Set(baseline.unlockedRoundIds));
  });

  it("hoàn thành vòng bài ≥150 không đưa lesson-0N vào unlockedRoundIds và không mở vòng thi kế", () => {
    const p0 = createInitialProgress();
    const p1 = finalizeRoundAttempt(p0, play("lesson-01", 20), "round-2");
    expect(p1.unlockedRoundIds).toEqual(["round-1"]);
    expect(p1.unlockedRoundIds.some((id) => id.startsWith("lesson-"))).toBe(false);
    expect(isRoundUnlocked(p1, "round-2")).toBe(false);
  });

  it("vòng bài luôn mở dù không nằm trong unlockedRoundIds", () => {
    const p = createInitialProgress();
    for (const n of [1, 2, 3, 4]) {
      expect(isRoundUnlocked(p, `lesson-0${n}`)).toBe(true);
    }
  });

  it("vòng thi kế vẫn mở khi vòng thi hiện tại ≥150 và không mở khi <150", () => {
    const pass = finalizeRoundAttempt(createInitialProgress(), play("round-1", 15), "round-2");
    expect(pass.unlockedRoundIds).toContain("round-2");
    const fail = finalizeRoundAttempt(createInitialProgress(), play("round-1", 14), "round-2");
    expect(fail.unlockedRoundIds).toEqual(["round-1"]);
  });
});

describe("nextRoundIdOf thật với ROUNDS thật", () => {
  it("vòng bài và vòng cuối không có vòng kế", () => {
    expect(nextRoundIdOf("lesson-01")).toBeUndefined();
    expect(nextRoundIdOf("round-8")).toBeUndefined();
    expect(nextRoundIdOf("round-1")).toBe("round-2");
  });

  it("chuỗi 8 vòng giống hệt khi xen vòng bài", () => {
    const chain = (withLessons: boolean): Progress => {
      let p = createInitialProgress();
      for (const id of EXAM_IDS) {
        if (withLessons) {
          p = finalizeRoundAttempt(p, play("lesson-01", 20), nextRoundIdOf("lesson-01"));
        }
        p = finalizeRoundAttempt(p, play(id, 15), nextRoundIdOf(id));
      }
      return p;
    };
    const plain = chain(false);
    const mixed = chain(true);
    expect(new Set(plain.unlockedRoundIds)).toEqual(new Set(EXAM_IDS));
    expect(new Set(mixed.unlockedRoundIds)).toEqual(new Set(plain.unlockedRoundIds));
  });
});
