// T-14 — hồi quy cho run 2026-11-28-sentence-builder.
// Dữ liệu cũ, khóa lưu trữ, tiến bộ cũ và dependency không đổi.
// TD-14 (CR-5): so bằng snapshot nội tuyến (hash nội dung JSON) thay vì `git show` một
// commit gắn cứng, nên chạy được cả khi CI clone nông.
//
// 29/11/2026 — run 2026-11-29-lessons-unit-5-16, T-3: khóa hồi quy Unit 1–4 TRƯỚC khi thêm
// dữ liệu Unit 5–16. lessons.json, câu g- và lesson-rounds.json chỉ so phần Unit 1–4
// (lesson-01…lesson-04), nên thêm Unit 5–16 không làm đổi hash. Các snapshot cũ (lessons,
// số câu g- = 84, hash g-) giữ nguyên chuỗi cũ: trên dữ liệu lúc đó tập con = toàn bộ.
// Snapshot mới (câu sb-*, round lesson-01…lesson-04) được ghi MỘT LẦN bằng `-u` ngày
// 29/11/2026 trên dữ liệu hiện có.
//
// 01/12/2026 — run 2026-12-01-listen-and-spell, T-3: vòng lesson-01…lesson-04 được băm SAU
// khi `revertApprovedSwaps` (approved-content-changes.ts) đưa các câu thay thế đã duyệt về
// id cũ, nên chuỗi "92d72e71…" giữ nguyên. Câu mới dùng tiền tố `ls-` (P-2), không phải
// `g-`, nên test câu g- Unit 1–4 (84 câu, "4869fc03…") không cần lọc thêm.
// TỪ NAY KHÔNG AI ĐƯỢC CHẠY `vitest -u` TRÊN FILE NÀY. Hash lệch = dừng lại và báo cáo
// cho người dùng; không cập nhật snapshot để test xanh.
import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  STORAGE_KEY,
  SCHEMA_VERSION,
  createMemoryStore,
  loadProgress,
  saveProgress,
} from "@/lib/storage";
import { computeBadges } from "@/lib/badges";
import { getQuestion } from "@/data";
import type { Attempt, Progress } from "@/types";
import { revertApprovedSwaps } from "./approved-content-changes";

const ROOT = process.cwd();
const readNow = (path: string): unknown => JSON.parse(readFileSync(join(ROOT, path), "utf8"));
/** Hash theo nội dung JSON (bỏ khác biệt khoảng trắng/xuống dòng). */
const contentHash = (v: unknown): string =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");

type WithId = { id: string };
const UNIT_1_4 = ["lesson-01", "lesson-02", "lesson-03", "lesson-04"];

describe("T-14 dữ liệu cũ khớp snapshot", () => {
  it("src/data/questions.json", () => {
    expect(contentHash(readNow("src/data/questions.json"))).toMatchInlineSnapshot(`"cba1495f50423a201b1dffdead00c5c45c3a6e1152bcd12a24bc601aedf89424"`);
  });
  it("src/data/odd-questions.json", () => {
    expect(contentHash(readNow("src/data/odd-questions.json"))).toMatchInlineSnapshot(`"8e7438e7149241d9fe6db94826e02491548871b95d829836a9b5899da41b8824"`);
  });
  it("src/data/mock-exam.json", () => {
    expect(contentHash(readNow("src/data/mock-exam.json"))).toMatchInlineSnapshot(`"bbea6ad2f4366756603d6ea8cb22f64d90a7a2d62e73cb311830ad624158f58e"`);
  });
  it("src/data/lessons.json: các bài Unit 1–4 giữ nguyên (giữ thứ tự)", () => {
    const lessons = (readNow("src/data/lessons.json") as { unit: number }[]).filter((l) => l.unit <= 4);
    expect(lessons.length).toBe(4);
    expect(contentHash(lessons)).toMatchInlineSnapshot(`"bebbd8e462ec9fced1d88c5619118e63947b71e03c45f6451345dd2ac1df0df5"`);
  });

  it("câu g- của Unit 1–4 (lesson-01…lesson-04) trong lesson-questions.json giữ nguyên (theo id)", () => {
    const g = (readNow("src/data/lesson-questions.json") as (WithId & { lessonId?: string })[])
      .filter((q) => q.id.startsWith("g-") && UNIT_1_4.includes(q.lessonId ?? ""))
      .sort((a, b) => a.id.localeCompare(b.id));
    expect(g.length).toBeGreaterThan(0);
    expect(g.length).toMatchInlineSnapshot(`84`);
    expect(contentHash(g)).toMatchInlineSnapshot(`"4869fc0338dd1f697d2646c382f010d4f6ba70e0b0271504bac3f2db33ce2923"`);
  });

  it("mọi câu sb-* trong lesson-questions.json giữ nguyên (theo id)", () => {
    const sb = (readNow("src/data/lesson-questions.json") as WithId[])
      .filter((q) => q.id.startsWith("sb-"))
      .sort((a, b) => a.id.localeCompare(b.id));
    expect(sb.length).toBeGreaterThan(0);
    expect(sb.length).toMatchInlineSnapshot(`17`);
    expect(contentHash(sb)).toMatchInlineSnapshot(`"fedd275948b40452779ceb7eba865a6c2a621f0ef3ede2e794c3c16eadbc7ad2"`);
  });

  it("lesson-rounds.json: round lesson-01…lesson-04 giữ nguyên (giữ thứ tự)", () => {
    const rounds = (readNow("src/data/lesson-rounds.json") as (WithId & { questionIds: string[] })[])
      .filter((r) => UNIT_1_4.includes(r.id))
      .map(revertApprovedSwaps);
    expect(rounds.map((r) => r.id)).toEqual(UNIT_1_4);
    expect(contentHash(rounds)).toMatchInlineSnapshot(`"92d72e7187ae53d566fe3edbcd9f82e45bf9f4f3a67ce700a82ee25bda0c17ec"`);
  });

  it("package.json dependencies/devDependencies không đổi", () => {
    const pkg = readNow("package.json") as Record<string, unknown>;
    expect({ dependencies: pkg.dependencies, devDependencies: pkg.devDependencies }).toMatchInlineSnapshot(`
      {
        "dependencies": {
          "next": "14.2.15",
          "react": "18.3.1",
          "react-dom": "18.3.1",
        },
        "devDependencies": {
          "@playwright/test": "1.48.2",
          "@testing-library/jest-dom": "6.6.3",
          "@testing-library/react": "16.0.1",
          "@testing-library/user-event": "14.5.2",
          "@types/node": "20.16.13",
          "@types/react": "18.3.11",
          "@types/react-dom": "18.3.1",
          "@vitejs/plugin-react": "4.3.3",
          "autoprefixer": "10.4.20",
          "eslint": "8.57.1",
          "eslint-config-next": "14.2.15",
          "fast-check": "^3.23.2",
          "jsdom": "25.0.1",
          "msedge-tts": "2.1.1",
          "postcss": "8.4.47",
          "tailwindcss": "3.4.14",
          "tsx": "4.19.1",
          "typescript": "5.6.3",
          "vitest": "2.1.3",
        },
      }
    `);
  });
});

describe("T-14 lưu trữ cũ vẫn dùng được", () => {
  it("STORAGE_KEY và schemaVersion không đổi", () => {
    expect(STORAGE_KEY).toBe("english-garden:progress:v1");
    expect(SCHEMA_VERSION).toBe(1);
  });

  const OLD_IDS = ["g-003", "g-005", "g-010", "g-016"];
  const active: Attempt = {
    id: "att-old-lesson-01",
    mode: "round",
    roundId: "lesson-01",
    questionIds: OLD_IDS,
    answersById: { "g-003": { kind: "choice", optionId: "a" } },
    evaluationsById: { "g-003": { correct: true, score: 10 } },
    currentIndex: 1,
    startedAtMs: 1_700_000_000_000,
    status: "playing",
    audioFallbackIds: [],
  };
  const OLD: Progress = {
    schemaVersion: 1,
    unlockedRoundIds: ["round-1"],
    bestByRound: { "lesson-01": { score: 170, timeMs: 60000, achievedAtMs: 1_699_000_000_000 } },
    attempts: [active],
    activeAttemptId: active.id,
  };

  it("tiến bộ cũ (best lesson-01 + lượt đang làm với id cũ) nạp nguyên vẹn", () => {
    const store = createMemoryStore();
    store.setItem("english-garden:progress:v1", JSON.stringify(OLD));
    const r = loadProgress(store);
    expect(r.recovered).toBe(false);
    expect(r.mode).toBe("persistent");
    expect(r.progress).toEqual(OLD);
    expect(r.progress.activeAttemptId).toBe(active.id);
    const att = r.progress.attempts.find((a) => a.id === r.progress.activeAttemptId);
    expect(att?.questionIds).toEqual(OLD_IDS);
  });

  it("các id cũ trong lượt đang làm vẫn tra được câu hỏi", () => {
    for (const id of OLD_IDS) expect(getQuestion(id), id).toBeDefined();
  });

  it("huy hiệu lesson-1-done vẫn giữ sau khi nạp và lưu lại", () => {
    const store = createMemoryStore();
    store.setItem(STORAGE_KEY, JSON.stringify(OLD));
    const loaded = loadProgress(store).progress;
    expect(computeBadges(loaded).find((b) => b.id === "lesson-1-done")?.earned).toBe(true);
    expect(saveProgress(store, loaded)).toBe("persistent");
    const again = loadProgress(store);
    expect(again.recovered).toBe(false);
    expect(again.progress).toEqual(OLD);
    expect(computeBadges(again.progress).find((b) => b.id === "lesson-1-done")?.earned).toBe(true);
  });
});
