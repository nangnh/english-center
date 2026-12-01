import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  ALL_QUESTIONS,
  LESSONS,
  LESSON_QUESTIONS,
  LESSON_ROUNDS,
  ODD_QUESTIONS,
  QUESTIONS,
  ROUNDS,
} from "@/data";
import { validateBank, validateQuestion } from "@/lib/validation";
import { QUESTION_KINDS } from "@/types";
import type { Question } from "@/types";

const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const NEW_QUESTIONS: Question[] = [...LESSON_QUESTIONS, ...ODD_QUESTIONS];

/** Gom mọi chuỗi trong một giá trị JSON (kèm đường dẫn) trừ đường dẫn file asset. */
function strings(v: unknown, path = ""): Array<[string, string]> {
  if (typeof v === "string") return [[path, v]];
  if (Array.isArray(v)) return v.flatMap((x, i) => strings(x, `${path}[${i}]`));
  if (v && typeof v === "object")
    return Object.entries(v).flatMap(([k, x]) =>
      k === "asset" || k === "rightAsset" ? [] : strings(x, `${path}.${k}`)
    );
  return [];
}

describe("(a) bài học mới không có tiếng Việt", () => {
  it("LESSONS: titleEn, phonics, word, alt không có ký tự tiếng Việt", () => {
    expect(LESSONS.length).toBeGreaterThan(0);
    for (const l of LESSONS) {
      for (const [p, s] of strings(l, l.id)) {
        // Ngoại lệ hẹp D-7a (Unit 12 "At the café", theo sách): chỉ bỏ đúng chuỗi "café" trong titleEn.
        const text = p === `${l.id}.titleEn` ? s.split("café").join("") : s;
        expect(VI.test(text), `${p}: ${s}`).toBe(false);
      }
      for (const w of l.words) {
        expect(w.en.length).toBeGreaterThan(0);
        expect(w.alt.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("LESSON_QUESTIONS và ODD_QUESTIONS: mọi chuỗi hiển thị không có ký tự tiếng Việt", () => {
    expect(LESSON_QUESTIONS.length).toBeGreaterThan(0);
    expect(ODD_QUESTIONS.length).toBeGreaterThan(0);
    for (const q of NEW_QUESTIONS) {
      for (const [p, s] of strings(q, q.id)) expect(VI.test(s), `${p}: ${s}`).toBe(false);
    }
  });

  it("câu mới không có promptVi/explanationVi/rightVi/ *Vi", () => {
    for (const q of NEW_QUESTIONS) {
      expect(q.promptVi, q.id).toBeUndefined();
      expect(q.explanationVi, q.id).toBeUndefined();
      expect(q.promptEn, q.id).toBeTruthy();
      expect(q.explanationEn, q.id).toBeTruthy();
      const json = JSON.stringify(q);
      expect(/"[A-Za-z]*Vi"\s*:/.test(json), `${q.id} có trường *Vi`).toBe(false);
      if (q.kind === "matching") for (const p of q.pairs) expect(p.rightVi, q.id).toBeUndefined();
      if (q.kind === "listening-choice") expect(q.readingFallback.promptVi, q.id).toBeUndefined();
    }
  });
});

describe("(b) vòng bài", () => {
  it("mỗi bài có đúng một vòng bài, mỗi vòng gắn một bài có thật", () => {
    // Trước run lessons-unit-5-16 là 4 vòng; nay 16 bài (Unit 1–16) nên số vòng = LESSONS.length.
    expect(LESSON_ROUNDS).toHaveLength(LESSONS.length);
    expect(LESSON_ROUNDS).toHaveLength(16);
    for (const r of LESSON_ROUNDS) {
      expect(r.kind).toBe("lesson");
      expect(LESSONS.some((l) => l.id === r.lessonId)).toBe(true);
    }
  });

  it.each(LESSON_ROUNDS.map((r) => [r.id, r] as const))(
    "%s: 20 câu, 4 chặng, đủ 7 dạng, >= 70%% câu thuộc bài",
    (_id, r) => {
      const byId = new Map(ALL_QUESTIONS.map((q) => [q.id, q]));
      expect(r.questionIds).toHaveLength(20);
      expect(new Set(r.questionIds).size).toBe(20);
      expect(r.stageSize).toBe(5);
      expect(r.questionIds.length / r.stageSize).toBe(4);
      const qs = r.questionIds.map((id) => {
        const q = byId.get(id);
        expect(q, `thiếu câu ${id}`).toBeDefined();
        return q as Question;
      });
      const kinds = new Set(qs.map((q) => q.kind));
      for (const k of QUESTION_KINDS) expect(kinds.has(k), `${r.id} thiếu dạng ${k}`).toBe(true);
      const own = qs.filter((q) => q.lessonId === r.lessonId).length;
      expect(own / 20).toBeGreaterThanOrEqual(0.7);
    }
  );

  it("validateBank(ALL_QUESTIONS, [...ROUNDS, ...LESSON_ROUNDS]) hợp lệ", () => {
    const res = validateBank(ALL_QUESTIONS, [...ROUNDS, ...LESSON_ROUNDS], {
      lessons: LESSONS,
      assetExists: (a) => existsSync(join(process.cwd(), "public", a)),
    });
    expect(res.errors).toEqual([]);
    expect(res.ok).toBe(true);
  });

  it("id câu duy nhất trong ALL_QUESTIONS và QUESTIONS giữ 253 câu", () => {
    expect(new Set(ALL_QUESTIONS.map((q) => q.id)).size).toBe(ALL_QUESTIONS.length);
    expect(ALL_QUESTIONS.length).toBe(QUESTIONS.length + LESSON_QUESTIONS.length + ODD_QUESTIONS.length);
    expect(QUESTIONS).toHaveLength(253);
  });
});

describe("(c2) sửa P1 content review (CT-01..CT-04)", () => {
  it("mọi spell-fill/unscramble của bài có hintAsset tồn tại, hintAlt tiếng Anh, khớp từ đích", () => {
    const words = new Map(LESSONS.flatMap((l) => l.words).map((w) => [w.en, w]));
    const qs = LESSON_QUESTIONS.filter((q) => q.kind === "spell-fill" || q.kind === "unscramble");
    // CR-4 (30/11/2026): số chính xác đếm từ dữ liệu sinh ra lúc này. Unit 1–4: 24; Unit 5–16 thêm 73
    // (yo-yos không có unscramble theo D-4). Đổi số này chỉ khi nội dung đã qua cổng duyệt.
    expect(qs).toHaveLength(97);
    for (const q of qs) {
      if (q.kind !== "spell-fill" && q.kind !== "unscramble") continue;
      expect(q.hintAsset, q.id).toBeTruthy();
      expect(existsSync(join(process.cwd(), "public", q.hintAsset as string)), q.id).toBe(true);
      expect(q.hintAlt, q.id).toBeTruthy();
      expect(VI.test(q.hintAlt as string), q.id).toBe(false);
      const w = words.get(q.answerEn);
      expect(w?.asset, q.id).toBe(q.hintAsset);
      expect(w?.alt, q.id).toBe(q.hintAlt);
    }
  });

  // 01/12/2026 (run listen-and-spell, người dùng duyệt): vòng có thêm câu "Nghe rồi ghép chữ" ls-u01-.
  it("lesson-01 chỉ chứa câu g-, sb-u1- hoặc ls-u01-, không chứa câu cũ", () => {
    const r = LESSON_ROUNDS.find((x) => x.id === "lesson-01");
    expect(
      r?.questionIds.every(
        (id) => id.startsWith("g-") || id.startsWith("sb-u1-") || id.startsWith("ls-u01-")
      )
    ).toBe(true);
    for (const old of ["c-043", "p-060", "l-056", "s-070", "u-079"])
      expect(r?.questionIds).not.toContain(old);
  });

  it("g-036 và g-055 là picture-choice, đáp án là hình từ đích", () => {
    const byId = new Map(LESSON_QUESTIONS.map((q) => [q.id, q]));
    for (const [id, asset] of [["g-036", "/illustrations/kitten.svg"], ["g-055", "/illustrations/sail.svg"]]) {
      const q = byId.get(id);
      expect(q?.kind).toBe("picture-choice");
      if (q?.kind !== "picture-choice") continue;
      expect(q.options.find((o) => o.id === q.correctOptionId)?.asset).toBe(asset);
      const assets = q.options.map((o) => o.asset);
      expect(assets).not.toContain("/illustrations/cat.svg");
      if (id === "g-055") expect(assets).not.toContain("/illustrations/sea.svg");
    }
  });

  it("validateQuestion: hintAsset không có hintAlt hoặc hintAlt tiếng Việt bị từ chối", () => {
    const base = { id: "t", kind: "spell-fill", topic: "lessons", difficulty: 1, promptEn: "x", explanationEn: "y", answerEn: "cat", blankIndexes: [1] } as unknown as Question;
    expect(validateQuestion(base)).toEqual([]);
    expect(validateQuestion({ ...base, hintAsset: "/a.svg" } as Question).length).toBeGreaterThan(0);
    expect(validateQuestion({ ...base, hintAsset: "/a.svg", hintAlt: "con mèo" } as Question).length).toBeGreaterThan(0);
    expect(validateQuestion({ ...base, hintAsset: "/a.svg", hintAlt: "A cat." } as Question)).toEqual([]);
  });
});

describe("(d) odd-one-out chỉ dùng từ có sẵn", () => {
  it("mọi từ nằm trong bài học hoặc questions.json", () => {
    const allowed = new Set<string>();
    for (const l of LESSONS) for (const w of l.words) allowed.add(w.en.toLowerCase());
    const add = (s: unknown) => typeof s === "string" && allowed.add(s.trim().toLowerCase());
    for (const q of QUESTIONS) {
      if (q.kind === "choice" || q.kind === "listening-choice") q.options.forEach((o) => add(o.textEn));
      if (q.kind === "fill") q.acceptedAnswers.forEach(add);
      if (q.kind === "matching") q.pairs.forEach((p) => add(p.leftEn));
      if (q.kind === "spell-fill" || q.kind === "unscramble") add(q.answerEn);
      if (q.kind === "listening-choice") add(q.speechTextEn);
    }
    expect(ODD_QUESTIONS.length).toBeGreaterThan(0);
    for (const q of ODD_QUESTIONS) {
      if (q.kind !== "odd-one-out") throw new Error(`${q.id} không phải odd-one-out`);
      for (const o of q.options) expect(allowed.has(o.textEn.toLowerCase()), `${q.id}: ${o.textEn}`).toBe(true);
    }
    const res = validateBank(ALL_QUESTIONS, [...ROUNDS, ...LESSON_ROUNDS], {
      lessons: LESSONS,
      allowedWords: allowed,
    });
    expect(res.errors).toEqual([]);
  });

  it("mỗi câu có đúng một đáp án khác nhóm với các nhiễu cùng nhóm", () => {
    for (const q of ODD_QUESTIONS) {
      if (q.kind !== "odd-one-out") continue;
      expect(q.options.length).toBeGreaterThanOrEqual(3);
      const correct = q.options.find((o) => o.id === q.correctOptionId);
      expect(correct, q.id).toBeDefined();
      const others = q.options.filter((o) => o.id !== q.correctOptionId);
      expect(new Set(others.map((o) => o.group)).size, q.id).toBe(1);
      expect(others[0].group, q.id).not.toBe(correct?.group);
    }
  });
});

describe("(e) odd-one-out: hình cho mọi lựa chọn (CT-11)", () => {
  it("mọi option có asset tồn tại và alt tiếng Anh", () => {
    for (const q of ODD_QUESTIONS) {
      if (q.kind !== "odd-one-out") continue;
      for (const o of q.options) {
        expect(o.asset, `${q.id}/${o.id}`).toBeTruthy();
        expect(existsSync(join(process.cwd(), "public", String(o.asset))), `${q.id}/${o.id} ${o.asset}`).toBe(true);
        expect(o.alt && o.alt.trim().length > 0, `${q.id}/${o.id} alt`).toBe(true);
        expect(VI.test(o.alt ?? ""), `${q.id}/${o.id} alt tiếng Việt`).toBe(false);
      }
    }
  });
});

describe("(f) sửa theo remediation 28/11/2026", () => {
  it("CT-05/06: alt pizza và sail", () => {
    const alt = (en: string) => LESSONS.flatMap((l) => l.words).find((w) => w.en === en)?.alt;
    expect(alt("pizza")).toBe("A round pizza with cheese, red toppings and green bits, cut into slices.");
    expect(alt("sail")).toBe("A red boat with a big white sail and a yellow sail on blue water.");
  });
  it("CT-08: độ khó g-020, g-032, g-042 = 2", () => {
    for (const id of ["g-020", "g-032", "g-042"])
      expect(LESSON_QUESTIONS.find((q) => q.id === id)?.difficulty, id).toBe(2);
  });
  it("CT-13: câu nghe chữ cái có questionEn", () => {
    for (const id of ["g-012", "g-033", "g-054", "g-075"]) {
      const q = LESSON_QUESTIONS.find((x) => x.id === id);
      expect(q?.kind).toBe("listening-choice");
      expect(q && "questionEn" in q ? q.questionEn : undefined, id).toBe("Which letter does it start with?");
    }
  });
});

describe("CT-14: alt câu odd-one-out", () => {
  it("alt family-sister khớp desc SVG; family-/number- có dấu chấm cuối", () => {
    const opts = ODD_QUESTIONS.flatMap((q) => q.kind === "odd-one-out" ? q.options : []);
    const sister = opts.find((o) => o.asset === "/illustrations/family-sister.svg");
    expect(sister?.alt).toBe("A girl with two pigtails and pink bows.");
    for (const o of opts.filter((x) => /family-|number-/.test(x.asset ?? ""))) {
      expect(o.alt, o.id).toMatch(/\.$/);
    }
  });
});
