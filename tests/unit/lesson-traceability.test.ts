import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  LESSON_QUESTION_SOURCES,
  LESSON_ROUND_SOURCES,
  LESSON_SOURCES,
  ODD_QUESTION_SOURCES,
  WORD_SOURCE,
} from "../../scripts/content/lessons-source";
import lessonsJson from "@/data/lessons.json";
import lessonQuestionsJson from "@/data/lesson-questions.json";
import lessonRoundsJson from "@/data/lesson-rounds.json";
import oddQuestionsJson from "@/data/odd-questions.json";

const filled = (s: unknown) => typeof s === "string" && s.trim() !== "";
const SRC = /^S-\d{2}(\+S-\d{2})*$/;

describe("truy ngược nội dung (không đọc .ai/runs)", () => {
  it("mọi bài có sourceRef hợp lệ và từng từ có nguồn", () => {
    expect(LESSON_SOURCES.length).toBeGreaterThan(0);
    for (const { sourceRef, lesson } of LESSON_SOURCES) {
      expect(filled(sourceRef), lesson.id).toBe(true);
      expect(sourceRef, lesson.id).toMatch(SRC);
      for (const w of lesson.words) expect(WORD_SOURCE[w.en], `${lesson.id}/${w.en}`).toMatch(SRC);
    }
  });

  it("mọi câu của bài và câu odd có sourceRef + proposalRef", () => {
    for (const s of [...LESSON_QUESTION_SOURCES, ...ODD_QUESTION_SOURCES]) {
      expect(filled(s.sourceRef), s.question.id).toBe(true);
      expect(s.sourceRef, s.question.id).toMatch(SRC);
      expect(filled(s.proposalRef), s.question.id).toBe(true);
    }
  });

  it("mọi vòng có sourceRef", () => {
    for (const r of LESSON_ROUND_SOURCES) {
      expect(filled(r.sourceRef), r.id).toBe(true);
      expect(r.sourceRef, r.id).toMatch(SRC);
    }
  });

  it("mọi id trong 4 JSON đều có trong nguồn sinh (không có mục mồ côi)", () => {
    expect(lessonsJson.map((l) => l.id).sort()).toEqual(LESSON_SOURCES.map((s) => s.lesson.id).sort());
    expect(lessonQuestionsJson.map((q) => q.id).sort()).toEqual(
      LESSON_QUESTION_SOURCES.map((s) => s.question.id).sort()
    );
    expect(oddQuestionsJson.map((q) => q.id).sort()).toEqual(
      ODD_QUESTION_SOURCES.map((s) => s.question.id).sort()
    );
    expect(lessonRoundsJson.map((r) => r.id).sort()).toEqual(LESSON_ROUND_SOURCES.map((r) => r.id).sort());
  });

  it("nội dung JSON khớp đầu ra của nguồn sinh", () => {
    expect(lessonsJson).toEqual(LESSON_SOURCES.map((s) => s.lesson));
    expect(lessonQuestionsJson).toEqual(LESSON_QUESTION_SOURCES.map((s) => s.question));
    expect(oddQuestionsJson).toEqual(ODD_QUESTION_SOURCES.map((s) => s.question));
    const rounds = lessonRoundsJson as Array<{ id: string; lessonId: string; questionIds: string[] }>;
    for (const r of LESSON_ROUND_SOURCES) {
      const j = rounds.find((x) => x.id === r.id);
      expect(j?.lessonId).toBe(r.lessonId);
      expect(j?.questionIds).toEqual(r.questionIds);
    }
  });

  it("nguồn sinh: mọi spell-fill/unscramble có hintAsset và hintAlt", () => {
    for (const { question: q } of LESSON_QUESTION_SOURCES) {
      if (q.kind !== "spell-fill" && q.kind !== "unscramble") continue;
      expect(filled(q.hintAsset), q.id).toBe(true);
      expect(filled(q.hintAlt), q.id).toBe(true);
    }
  });
});

describe("truy vết mock-exam.json (CT-09)", () => {
  it("generator sinh dòng truy vết cho src/data/mock-exam.json", () => {
    const src = readFileSync(join(process.cwd(), "scripts/content/generate-lessons.ts"), "utf8");
    expect(src).toContain("src/data/mock-exam.json");
    expect(existsSync(join(process.cwd(), "src/data/mock-exam.json"))).toBe(true);
  });
});
