import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { QUESTIONS, ROUNDS } from "@/data";

const ROOT = process.cwd();

function gitShow(path: string): string | null {
  try {
    return execFileSync("git", ["show", `HEAD:${path}`], {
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

const headQ = gitShow("src/data/questions.json");
const headR = gitShow("src/data/rounds.json");
const gitOk = headQ !== null && headR !== null;

describe("253 câu cũ không đổi", () => {
  it("QUESTIONS có đúng 253 câu và ROUNDS có 8 vòng thi", () => {
    expect(QUESTIONS).toHaveLength(253);
    expect(ROUNDS).toHaveLength(8);
  });

  it.skipIf(!gitOk)("hash questions.json khớp HEAD", () => {
    const now = readFileSync(join(ROOT, "src/data/questions.json"), "utf8");
    expect(hash(now)).toBe(hash(headQ as string));
  });

  it.skipIf(!gitOk)("hash rounds.json khớp HEAD", () => {
    const now = readFileSync(join(ROOT, "src/data/rounds.json"), "utf8");
    expect(hash(now)).toBe(hash(headR as string));
  });

  it.skipIf(!gitOk)("QUESTIONS từ index khớp nội dung HEAD", () => {
    expect(hash(JSON.stringify(QUESTIONS))).toBe(hash(headQ as string));
  });
});
