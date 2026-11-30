import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { MOCK_EXAM_LESSON_IDS, examPool } from "@/lib/session";
import { ALL_QUESTIONS } from "@/data";
import type { Question } from "@/types";

// 29/11/2026 (run lessons-unit-5-16): canh giữ D-9. Ngân hàng đề thi thử giữ
// nguyên như trước khi thêm Unit 5–16: chỉ câu của lesson-01…04 và câu odd-one-out,
// không có sentence-builder. Bài mới (lesson-05 trở đi) không tự vào đề thi thử.
// Danh sách/số lượng/hash dưới đây tính từ dữ liệu ngày 29/11/2026; nếu đổi phải
// có quyết định duyệt mới thay cho D-9.
const EXPECTED_IDS: readonly string[] = [
  ...Array.from({ length: 84 }, (_, i) => `g-${String(i + 1).padStart(3, "0")}`),
  "o-001",
  "o-002",
  "o-003",
  "o-006",
  "o-007",
  "o-009",
  "o-010",
  "o-011",
  "o-012",
];
const EXPECTED_COUNT = 93;
const EXPECTED_SHA256 = "0b81cfc1897d43d601b74ef2a47724a375ada7404ffed45a62fcd921867b6637";

const sha256 = (ids: readonly string[]) =>
  createHash("sha256").update([...ids].sort().join("\n")).digest("hex");

describe("examPool (D-9)", () => {
  it("MOCK_EXAM_LESSON_IDS đúng lesson-01…04", () => {
    expect([...MOCK_EXAM_LESSON_IDS]).toEqual(["lesson-01", "lesson-02", "lesson-03", "lesson-04"]);
  });

  it("chỉ gồm câu lesson-01…04 hoặc odd-one-out, không có sentence-builder", () => {
    const pool = examPool();
    expect(pool.length).toBeGreaterThan(0);
    for (const q of pool) {
      expect(q.kind).not.toBe("sentence-builder");
      const fromLesson = q.lessonId !== undefined && MOCK_EXAM_LESSON_IDS.includes(q.lessonId);
      expect(fromLesson || q.kind === "odd-one-out").toBe(true);
    }
  });

  it("tập id đúng bằng tập cố định ngày 29/11/2026 (số lượng + hash)", () => {
    const ids = examPool().map((q) => q.id).sort();
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(EXPECTED_COUNT);
    expect(ids).toEqual([...EXPECTED_IDS].sort());
    expect(sha256(ids)).toBe(EXPECTED_SHA256);
  });

  it("mặc định dùng ALL_QUESTIONS", () => {
    expect(examPool(ALL_QUESTIONS).map((q) => q.id)).toEqual(examPool().map((q) => q.id));
  });

  it("câu giả có lessonId lesson-05 bị loại; sentence-builder của lesson-01 bị loại", () => {
    const base = ALL_QUESTIONS.find(
      (q) => q.lessonId === "lesson-01" && q.kind !== "sentence-builder" && q.kind !== "odd-one-out"
    );
    expect(base).toBeDefined();
    const fake05 = { ...base!, id: "fake-lesson-05", lessonId: "lesson-05" } as Question;
    const kept = { ...base!, id: "fake-lesson-01" } as Question;
    const sb = ALL_QUESTIONS.find((q) => q.kind === "sentence-builder");
    const input: Question[] = [fake05, kept];
    if (sb) input.push({ ...sb, id: "fake-sb-lesson-01", lessonId: "lesson-01" } as Question);
    const out = examPool(input).map((q) => q.id);
    expect(out).toEqual(["fake-lesson-01"]);
  });
});
