import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { QUESTIONS, ROUNDS } from "@/data";
import { withApprovedAnswers } from "./approved-content-changes";

const ROOT = process.cwd();
// Commit cố định: main lúc bắt đầu run lessons-and-mock-exam.
const BASE = "4802876";
// Alt cũ đã được người dùng duyệt đổi (28/11/2026): khớp <desc> của family-sister.svg.
const APPROVED_ALT: Record<string, string> = {
  "A girl with two buns and pink bows": "A girl with two pigtails and pink bows",
};
const approve = (v: unknown): unknown =>
  JSON.parse(JSON.stringify(v, (k, x) => (k === "alt" && typeof x === "string" ? (APPROVED_ALT[x] ?? x) : x)));

function gitShow(path: string): string | null {
  try {
    return execFileSync("git", ["show", `${BASE}:${path}`], {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}

/** Hash theo nội dung JSON (bỏ khác biệt khoảng trắng/xuống dòng). */
const hash = (raw: string) => createHash("sha256").update(JSON.stringify(JSON.parse(raw))).digest("hex");
// Đáp án đã duyệt thêm (TD-03, 29/11/2026): xem approved-content-changes.ts.
const hashBase = (raw: string) =>
  createHash("sha256")
    .update(JSON.stringify(approve((JSON.parse(raw) as { id: string }[]).map(withApprovedAnswers))))
    .digest("hex");

const headQ = gitShow("src/data/questions.json");
const headR = gitShow("src/data/rounds.json");
const gitOk = headQ !== null && headR !== null;

describe("253 câu cũ không đổi", () => {
  it("QUESTIONS có đúng 253 câu và ROUNDS có 8 vòng thi", () => {
    expect(QUESTIONS).toHaveLength(253);
    expect(ROUNDS).toHaveLength(8);
  });

  it.skipIf(!gitOk)("hash questions.json khớp BASE 4802876", () => {
    const now = readFileSync(join(ROOT, "src/data/questions.json"), "utf8");
    expect(hash(now)).toBe(hashBase(headQ as string));
  });

  it.skipIf(!gitOk)("hash rounds.json khớp BASE 4802876", () => {
    const now = readFileSync(join(ROOT, "src/data/rounds.json"), "utf8");
    expect(hash(now)).toBe(hash(headR as string));
  });

  it.skipIf(!gitOk)("QUESTIONS từ index khớp nội dung BASE", () => {
    expect(hash(JSON.stringify(QUESTIONS))).toBe(hashBase(headQ as string));
    const baseIds = (JSON.parse(headQ as string) as { id: string }[]).map((q) => q.id);
    expect(QUESTIONS.map((q) => q.id)).toEqual(baseIds);
  });
});
