// T-3 — hồi quy cho run 2026-12-01-listen-and-spell (REQ-5, REQ-13, REQ-14).
// Khóa dữ liệu và hành vi hiện có TRƯỚC khi thêm dạng câu `listen-spell` (id `ls-…`, P-2).
//
// 01/12/2026: snapshot nội tuyến trong file này được ghi MỘT LẦN bằng `vitest -u` trên dữ
// liệu hiện có (chưa có câu listen-spell nào), lý do: làm mốc so trước/sau cho câu cũ,
// luyện nhanh theo chủ đề, đề thi thử và vòng lesson-05…16.
// TỪ NAY KHÔNG AI ĐƯỢC CHẠY `vitest -u` TRÊN FILE NÀY. Hash lệch = dừng lại và báo cáo
// cho người dùng; không cập nhật snapshot để test xanh. Câu thay thế trong vòng chỉ được
// chấp nhận qua APPROVED_ROUND_SWAPS (approved-content-changes.ts, do T-13 thêm).
import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  STORAGE_KEY,
  SCHEMA_VERSION,
  createMemoryStore,
  finalizeRoundAttempt,
  loadProgress,
  saveProgress,
} from "@/lib/storage";
import { engineReducer, totalScore } from "@/lib/engine";
import { examPool, resolvePlayParam } from "@/lib/session";
import { getQuestion, getRound } from "@/data";
import { TOPICS } from "@/types";
import type { Answer, Attempt, Progress, Question } from "@/types";
import { revertApprovedSwaps } from "./approved-content-changes";

const ROOT = process.cwd();
const readNow = (path: string): unknown => JSON.parse(readFileSync(join(ROOT, path), "utf8"));
/** Hash theo nội dung JSON (bỏ khác biệt khoảng trắng/xuống dòng). */
const contentHash = (v: unknown): string =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");

type RawQuestion = { id: string; kind: string };
type RawRound = { id: string; questionIds: string[] };

/** Câu cũ = mọi câu không phải dạng mới, sắp theo id. */
const oldLessonQuestions = (): RawQuestion[] =>
  (readNow("src/data/lesson-questions.json") as RawQuestion[])
    .filter((q) => q.kind !== "listen-spell")
    .sort((a, b) => a.id.localeCompare(b.id));

const UNIT_5_16 = Array.from({ length: 12 }, (_, i) => `lesson-${String(i + 5).padStart(2, "0")}`);

describe("T-3 câu cũ trong lesson-questions.json giữ nguyên (REQ-5)", () => {
  it("hash toàn bộ câu không phải listen-spell (theo id)", () => {
    const old = oldLessonQuestions();
    expect(old.length).toMatchInlineSnapshot(`360`);
    // 03/12/2026: người dùng duyệt đổi hash theo TD-28 (alt tranh yams "Two" → "Three", 9 chỗ). Không đổi câu nào khác.
    expect(contentHash(old)).toMatchInlineSnapshot(`"dbed584d79d8f1787d74def8f54e7c4b12478766d00d28eee07ed3645a41448e"`);
  });

  it("số câu spell-fill / unscramble / sentence-builder", () => {
    const old = oldLessonQuestions();
    const count = (k: string) => old.filter((q) => q.kind === k).length;
    expect(count("spell-fill")).toBe(49);
    expect(count("unscramble")).toBe(48);
    expect(count("sentence-builder")).toBe(17);
  });
});

describe("T-3 dữ liệu ngoài bài học không đổi (REQ-5)", () => {
  it("src/data/questions.json", () => {
    expect(contentHash(readNow("src/data/questions.json"))).toMatchInlineSnapshot(`"cba1495f50423a201b1dffdead00c5c45c3a6e1152bcd12a24bc601aedf89424"`);
  });
  it("src/data/rounds.json", () => {
    expect(contentHash(readNow("src/data/rounds.json"))).toMatchInlineSnapshot(`"1fa1f10c5744590176f6a464d38d697f41495a39f243a6ec247670c23ad60154"`);
  });
});

describe("T-3 vòng lesson-05…lesson-16 giữ nguyên sau khi bỏ thay thế đã duyệt (REQ-5)", () => {
  it("hash vòng (giữ thứ tự)", () => {
    const rounds = (readNow("src/data/lesson-rounds.json") as RawRound[])
      .filter((r) => UNIT_5_16.includes(r.id))
      .map(revertApprovedSwaps);
    expect(rounds.map((r) => r.id)).toEqual(UNIT_5_16);
    expect(contentHash(rounds)).toMatchInlineSnapshot(`"6bd424482bc49e1bebb6dee69dac46146e73915180641132f27bdf509cf32c72"`);
  });
});

describe("T-3 luyện nhanh theo chủ đề và đề thi thử không đổi (REQ-13)", () => {
  it("resolvePlayParam('quick-<topic>') cho 7 chủ đề", () => {
    expect(TOPICS.length).toBe(7);
    const byTopic = Object.fromEntries(
      TOPICS.map((t) => {
        const r = resolvePlayParam(`quick-${t}`);
        expect(r?.mode, t).toBe("quick");
        expect(r?.topic, t).toBe(t);
        return [t, r?.questionIds];
      })
    );
    expect(byTopic).toMatchInlineSnapshot(`
      {
        "alphabet": [
          "m-211",
          "c-193",
          "f-200",
          "l-207",
          "m-212",
        ],
        "animals": [
          "f-010",
          "l-017",
          "p-024",
          "m-025",
          "s-030",
        ],
        "colors": [
          "p-132",
          "m-141",
          "s-144",
          "u-151",
          "c-118",
        ],
        "family": [
          "l-168",
          "m-175",
          "s-180",
          "u-187",
          "c-154",
        ],
        "food": [
          "f-049",
          "l-056",
          "p-063",
          "m-068",
          "s-069",
        ],
        "numbers": [
          "l-234",
          "m-238",
          "s-246",
          "u-253",
          "c-220",
        ],
        "school-things": [
          "s-106",
          "u-113",
          "c-082",
          "f-089",
          "l-091",
        ],
      }
    `);
  });

  it("examPool() cùng danh sách id (giữ thứ tự)", () => {
    const ids = examPool().map((q) => q.id);
    expect(ids.length).toMatchInlineSnapshot(`93`);
    expect(contentHash(ids)).toMatchInlineSnapshot(`"78b615b465c3bff23dc7461343141842d0c83e192ec38b9dfbd2424d8c248976"`);
  });
});

/** Đáp án đúng cho các dạng có sẵn trong vòng lesson-01; dạng khác trả undefined. */
function correctAnswer(q: Question): Answer | undefined {
  switch (q.kind) {
    case "choice":
      return { kind: "choice", optionId: q.correctOptionId };
    case "listening-choice":
      return { kind: "listening-choice", optionId: q.correctOptionId };
    case "picture-choice":
      return { kind: "picture-choice", optionId: q.correctOptionId };
    case "fill":
      return { kind: "fill", text: q.acceptedAnswers[0] };
    case "matching":
      return { kind: "matching", links: Object.fromEntries(q.pairs.map((p) => [p.id, p.id])) };
    default:
      return undefined;
  }
}

describe("T-3 tiến bộ lưu trước thay đổi vẫn tiếp tục và nộp được (REQ-14)", () => {
  it("STORAGE_KEY và SCHEMA_VERSION không đổi", () => {
    expect(STORAGE_KEY).toBe("english-garden:progress:v1");
    expect(SCHEMA_VERSION).toBe(1);
  });

  // Lượt lesson-01 đang làm với danh sách câu của vòng HIỆN TẠI (trước thay đổi), chép tay.
  const OLD_ROUND_IDS = [
    "g-001", "g-006", "g-009", "g-013", "sb-u1-01",
    "g-002", "g-007", "g-011", "g-017", "sb-u1-02",
    "g-008", "g-015", "g-012", "g-019", "sb-u1-03",
    "g-004", "g-018", "g-020", "sb-u1-04", "g-021",
  ];
  const BEST = { score: 190, timeMs: 60_000, achievedAtMs: 1_699_000_000_000 };
  const active: Attempt = {
    id: "att-before-listen-spell",
    mode: "round",
    roundId: "lesson-01",
    questionIds: OLD_ROUND_IDS,
    answersById: { "g-001": { kind: "choice", optionId: "o1" } },
    evaluationsById: { "g-001": { correct: true, score: 10 } },
    currentIndex: 1,
    startedAtMs: 1_700_000_000_000,
    deadlineMs: 1_700_000_000_000 + 1800 * 1000,
    status: "playing",
    audioFallbackIds: [],
  };
  const OLD: Progress = {
    schemaVersion: 1,
    unlockedRoundIds: ["round-1"],
    bestByRound: { "lesson-01": BEST },
    attempts: [active],
    activeAttemptId: active.id,
  };

  it("mẫu dựng tay khớp vòng lesson-01 hiện tại trên dữ liệu BASE", () => {
    const round = getRound("lesson-01");
    expect(round).toBeDefined();
    expect(revertApprovedSwaps(round!).questionIds).toEqual(OLD_ROUND_IDS);
  });

  it("nạp, tiếp tục bằng engine, nộp; best không mất", () => {
    const store = createMemoryStore();
    store.setItem(STORAGE_KEY, JSON.stringify(OLD));
    const loaded = loadProgress(store);
    expect(loaded.recovered).toBe(false);
    expect(loaded.progress).toEqual(OLD);

    let att = loaded.progress.attempts.find((a) => a.id === loaded.progress.activeAttemptId)!;
    expect(att.questionIds).toEqual(OLD_ROUND_IDS);

    // Tiếp tục từ câu thứ 2: mọi id cũ tra được câu; trả lời đúng các dạng chọn/điền/nối.
    let answered = 1;
    for (let i = att.currentIndex; i < att.questionIds.length; i += 1) {
      const id = att.questionIds[i];
      const q = getQuestion(id);
      expect(q, id).toBeDefined();
      const ans = correctAnswer(q!);
      if (ans) {
        att = engineReducer(att, { type: "SUBMIT_ANSWER", questionId: id, answer: ans, question: q! });
        expect(att.evaluationsById[id]?.correct, id).toBe(true);
        answered += 1;
      }
      att = engineReducer(att, { type: "NEXT" });
    }
    const endMs = active.startedAtMs + 120_000;
    att = engineReducer(att, { type: "FINISH", nowMs: endMs });
    expect(att.status).toBe("finished");
    expect(totalScore(att)).toBe(answered * 10);
    expect(totalScore(att)).toBeLessThan(BEST.score);

    const saved = finalizeRoundAttempt(loaded.progress, att);
    expect(saved.activeAttemptId).toBeNull();
    expect(saved.bestByRound["lesson-01"]).toEqual(BEST);
    expect(saved.attempts.find((a) => a.id === active.id)?.status).toBe("finished");

    expect(saveProgress(store, saved)).toBe("persistent");
    const again = loadProgress(store);
    expect(again.recovered).toBe(false);
    expect(again.progress).toEqual(saved);
    expect(again.progress.bestByRound["lesson-01"]).toEqual(BEST);
  });
});
