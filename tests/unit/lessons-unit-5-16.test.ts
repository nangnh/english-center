// T-11 (run 2026-11-29-lessons-unit-5-16): kiểm dữ liệu bài học Unit 5–16.
// Nguồn kỳ vọng: `.kiro/reference/lession english grade 2.md` và content-decisions.md
// (CỔNG A D-1…D-13, 12.1, 12.2; "Đợt duyệt B" B#1…B#8).
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { ALL_QUESTIONS, LESSONS, LESSON_QUESTIONS, LESSON_ROUNDS, getQuestion } from "@/data";
import { resolvePlayParam, nextRoundIdOf } from "@/lib/session";
import { createAttempt, engineReducer, totalScore, isPass, PASS_SCORE } from "@/lib/engine";
import { createInitialProgress, finalizeRoundAttempt, isRoundUnlocked } from "@/lib/storage";
import { computeBadges } from "@/lib/badges";
import { QUESTION_KINDS } from "@/types";
import type { Attempt, ChoiceQuestion, Lesson, Question } from "@/types";

const ROOT = process.cwd();
const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
// eslint-disable-next-line no-control-regex
const ASCII = /^[\x20-\x7e]+$/;
const UNITS = Array.from({ length: 12 }, (_, i) => i + 5); // 5..16
const pad = (n: number) => String(n).padStart(2, "0");
const NEW_LESSON_IDS = new Set(UNITS.map((u) => `lesson-${pad(u)}`));
const NEW_LESSONS: Lesson[] = LESSONS.filter((l) => NEW_LESSON_IDS.has(l.id));
const NEW_QUESTIONS: Question[] = LESSON_QUESTIONS.filter((q) => q.lessonId && NEW_LESSON_IDS.has(q.lessonId));
const lessonOf = (id: string) => LESSONS.find((l) => l.id === id) as Lesson;

// ---- Bảng tham khảo (file reference) ----
interface RefRow { unit: number; title: string; phonics: string; words: string[] }
const REF: RefRow[] = readFileSync(join(ROOT, ".kiro/reference/lession english grade 2.md"), "utf8")
  .split("\n")
  .filter((line) => /^\d+\t/.test(line))
  .map((line) => {
    const [unit, title, phonics, vocab] = line.split("\t");
    return { unit: Number(unit), title: title.trim(), phonics: phonics.trim(), words: vocab.split(",").map((w) => w.trim()) };
  });

/**
 * Ngoại lệ so với file tham khảo, mỗi mục phải dẫn quyết định D-x.
 * Hiện rỗng: D-2 giữ "In the maths class" và D-7a giữ "At the café" đúng như sách/file tham khảo.
 */
const REF_EXCEPTIONS: Record<number, { decision: string; titleEn?: string; phonics?: string; words?: string[] }> = {};

describe("bài học: 16 bài, Unit duy nhất, đúng thứ tự", () => {
  it("16 bài, unit 1..16 duy nhất và tăng dần, id lesson-NN khớp unit", () => {
    expect(LESSONS).toHaveLength(16);
    expect(LESSONS.map((l) => l.unit)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    for (const l of LESSONS) expect(l.id).toBe(`lesson-${pad(l.unit)}`);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(16);
  });

  it("file tham khảo có đủ 16 dòng", () => {
    expect(REF.map((r) => r.unit)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
  });

  it("ngoại lệ tham khảo đều dẫn quyết định D-x", () => {
    for (const [u, ex] of Object.entries(REF_EXCEPTIONS)) expect(ex.decision, `Unit ${u}`).toMatch(/^D-\d+/);
  });

  it.each(UNITS)("Unit %i: titleEn, phonics, từ vựng khớp file tham khảo", (u) => {
    const l = LESSONS.find((x) => x.unit === u) as Lesson;
    const ref = REF.find((r) => r.unit === u) as RefRow;
    const ex = REF_EXCEPTIONS[u] ?? {};
    expect(l.titleEn).toBe(ex.titleEn ?? ref.title);
    expect(l.phonics).toBe(ex.phonics ?? ref.phonics);
    expect(l.words.map((w) => w.en)).toEqual(ex.words ?? ref.words);
    expect(l.words).toHaveLength(u === 13 ? 4 : 3); // D-7b: Unit 13 có 4 số
  });

  it("D-2 và D-7a: tên bài Unit 13, Unit 12", () => {
    expect(lessonOf("lesson-13").titleEn).toBe("In the maths class");
    expect(lessonOf("lesson-12").titleEn).toBe("At the café");
  });

  it("từ vựng Unit 5–16 là đúng 37 từ của file tham khảo", () => {
    const allowed = new Set(REF.filter((r) => r.unit >= 5).flatMap((r) => r.words));
    expect(allowed.size).toBe(37);
    const used = NEW_LESSONS.flatMap((l) => l.words.map((w) => w.en));
    expect(used).toHaveLength(37);
    for (const w of used) expect(allowed.has(w), w).toBe(true);
  });

  it("D-2: không câu nào dùng từ \"maths\"", () => {
    for (const q of NEW_QUESTIONS) expect(/\bmaths\b/i.test(JSON.stringify(q)), q.id).toBe(false);
  });
});

// ---- Asset, alt, SVG ----
function assetRefs(q: Question): Array<{ asset: string; alt: string | undefined; where: string }> {
  const out: Array<{ asset: string; alt: string | undefined; where: string }> = [];
  const r = q as unknown as Record<string, unknown>;
  const pi = r.promptImage as { asset: string; alt: string } | undefined;
  if (pi) out.push({ asset: pi.asset, alt: pi.alt, where: "promptImage" });
  if (typeof r.hintAsset === "string") out.push({ asset: r.hintAsset, alt: r.hintAlt as string | undefined, where: "hintAsset" });
  for (const o of (r.options as Array<Record<string, unknown>> | undefined) ?? [])
    if (typeof o.asset === "string") out.push({ asset: o.asset, alt: o.alt as string | undefined, where: `option ${String(o.id)}` });
  for (const p of (r.pairs as Array<Record<string, unknown>> | undefined) ?? [])
    if (typeof p.rightAsset === "string") out.push({ asset: p.rightAsset, alt: p.rightAlt as string | undefined, where: `pair ${String(p.id)}` });
  return out;
}

describe("asset và alt tiếng Anh", () => {
  it("mỗi từ Unit 5–16 có asset tồn tại trong public/illustrations và alt tiếng Anh", () => {
    for (const l of NEW_LESSONS)
      for (const w of l.words) {
        expect(w.asset.startsWith("/illustrations/"), w.en).toBe(true);
        expect(existsSync(join(ROOT, "public", w.asset)), `${w.en}: ${w.asset}`).toBe(true);
        expect(w.alt.trim().length, w.en).toBeGreaterThan(0);
        expect(ASCII.test(w.alt), `${w.en}: alt "${w.alt}"`).toBe(true);
      }
  });

  it("mọi asset trong câu Unit 5–16 tồn tại, có alt tiếng Anh", () => {
    for (const q of NEW_QUESTIONS)
      for (const a of assetRefs(q)) {
        expect(a.asset.startsWith("/illustrations/"), `${q.id} ${a.where}`).toBe(true);
        expect(existsSync(join(ROOT, "public", a.asset)), `${q.id} ${a.where}: ${a.asset}`).toBe(true);
        expect(a.alt && a.alt.trim().length > 0, `${q.id} ${a.where} thiếu alt`).toBe(true);
        expect(ASCII.test(a.alt ?? ""), `${q.id} ${a.where}: alt "${a.alt}"`).toBe(true);
      }
  });

  it("alt trong câu trùng alt của từ trong bài (cùng asset)", () => {
    const altByAsset = new Map(LESSONS.flatMap((l) => l.words).map((w) => [w.asset, w.alt]));
    for (const q of NEW_QUESTIONS)
      for (const a of assetRefs(q)) {
        const expected = altByAsset.get(a.asset);
        if (expected !== undefined) expect(a.alt, `${q.id} ${a.where}`).toBe(expected);
      }
  });

  it("Unit 14 (D-8, CR-1): alt không đọc ra đáp án", () => {
    const FAMILY = ["brother", "sister", "grandmother", "mother", "father", "grandma", "mom", "dad"];
    const alts = [
      ...lessonOf("lesson-14").words.map((w) => w.alt),
      ...NEW_QUESTIONS.filter((q) => q.lessonId === "lesson-14").flatMap((q) => assetRefs(q).map((a) => a.alt ?? "")),
    ];
    for (const alt of alts) {
      const words = alt.toLowerCase().split(/[^a-z]+/);
      for (const f of FAMILY) expect(words, `alt "${alt}" lộ "${f}"`).not.toContain(f);
    }
    for (const w of lessonOf("lesson-14").words) expect(w.asset).toBe(`/illustrations/family-${w.en}.svg`);
  });

  const newSvgs = [
    ...new Set(
      NEW_LESSONS.flatMap((l) => l.words.map((w) => w.asset)).filter((a) => !basename(a).startsWith("family-"))
    ),
  ];
  it("34 tranh mới (37 từ trừ 3 tranh family dùng lại)", () => {
    expect(newSvgs).toHaveLength(34);
  });
  it.each(newSvgs)("%s: SVG hợp lệ và an toàn", (asset) => {
    expect(asset.endsWith(".svg")).toBe(true);
    const src = readFileSync(join(ROOT, "public", asset), "utf8");
    expect(src.trimStart().startsWith("<svg")).toBe(true);
    expect(src).toMatch(/<title[\s>]/);
    expect(src).toMatch(/<desc[\s>]/);
    expect(src).not.toMatch(/<script/i);
    expect(src).not.toMatch(/\son[a-z]+\s*=/i);
    expect(src).not.toMatch(/<foreignObject/i);
    expect(src).not.toMatch(/href\s*=/i);
    expect(src).not.toMatch(/url\(\s*['"]?https?:/i);
    const urls = src.match(/https?:\/\/[^\s"'<>)]+/g) ?? [];
    expect(urls.filter((u) => u !== "http://www.w3.org/2000/svg")).toEqual([]);
    const doc = new DOMParser().parseFromString(src, "image/svg+xml");
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
    expect(doc.documentElement.tagName).toBe("svg");
    const title = doc.getElementsByTagName("title")[0]?.textContent ?? "";
    const desc = doc.getElementsByTagName("desc")[0]?.textContent ?? "";
    expect(ASCII.test(title.trim()), `title "${title}"`).toBe(true);
    expect(ASCII.test(desc.trim()), `desc "${desc}"`).toBe(true);
  });
});

// ---- Vòng bài ----
const byId = new Map(ALL_QUESTIONS.map((q) => [q.id, q]));
const NEW_ROUNDS = UNITS.map((u) => `lesson-${pad(u)}`);

describe("12 vòng lesson-05…lesson-16", () => {
  it("LESSON_ROUNDS có 16 vòng theo thứ tự, mỗi vòng gắn bài cùng id", () => {
    expect(LESSON_ROUNDS.map((r) => r.id)).toEqual(LESSONS.map((l) => l.id));
    for (const r of LESSON_ROUNDS) {
      expect(r.kind).toBe("lesson");
      expect(r.lessonId).toBe(r.id);
    }
  });

  it.each(NEW_ROUNDS)("%s: 20 câu, 4 chặng, đủ 7 dạng, ≥14 câu của bài, passScore 150", (rid) => {
    const r = LESSON_ROUNDS.find((x) => x.id === rid);
    expect(r, rid).toBeDefined();
    if (!r) return;
    expect(r.questionIds).toHaveLength(20);
    expect(new Set(r.questionIds).size).toBe(20);
    expect(r.stageSize).toBe(5);
    expect(r.questionIds.length / r.stageSize).toBe(4);
    expect((r as unknown as { passScore?: number }).passScore).toBe(150);
    const qs = r.questionIds.map((id) => byId.get(id));
    for (const [i, q] of qs.entries()) expect(q, `${rid}: thiếu ${r.questionIds[i]}`).toBeDefined();
    const kinds = new Set(qs.map((q) => q?.kind));
    for (const k of QUESTION_KINDS) expect(kinds.has(k), `${rid} thiếu dạng ${k}`).toBe(true);
    expect(kinds.has("sentence-builder"), `${rid} có sentence-builder`).toBe(false);
    expect(kinds.has("odd-one-out"), `${rid} có odd-one-out`).toBe(false);
    const own = qs.filter((q) => q?.lessonId === rid).length;
    expect(own, `${rid}: ${own}/20 câu của bài`).toBeGreaterThanOrEqual(14);
  });

  it("Unit 13: matching 3 cặp eleven/thirteen/fourteen; fifteen vẫn được luyện trong vòng (B#7)", () => {
    const r = LESSON_ROUNDS.find((x) => x.id === "lesson-13");
    const qs = (r?.questionIds ?? []).map((id) => byId.get(id)).filter((q): q is Question => Boolean(q));
    const m = qs.find((q) => q.kind === "matching");
    expect(m?.kind).toBe("matching");
    if (m?.kind === "matching") expect(m.pairs.map((p) => p.leftEn).sort()).toEqual(["eleven", "fourteen", "thirteen"]);
    for (const w of ["eleven", "thirteen", "fourteen", "fifteen"])
      expect(qs.some((q) => q.lessonId === "lesson-13" && JSON.stringify(q).includes(`"${w}"`)), w).toBe(true);
  });
});

describe("luyện nhanh quick-lesson-NN", () => {
  it.each(NEW_ROUNDS)("quick-%s: 5 câu của bài, mode quick, không sentence-builder", (rid) => {
    const res = resolvePlayParam(`quick-${rid}`);
    expect(res, rid).not.toBeNull();
    expect(res?.mode).toBe("quick");
    expect(res?.questionIds).toHaveLength(5);
    expect(new Set(res?.questionIds).size).toBe(5);
    for (const id of res?.questionIds ?? []) {
      const q = getQuestion(id);
      expect(q?.lessonId, `${rid}: ${id}`).toBe(rid);
      expect(q?.kind).not.toBe("sentence-builder");
    }
  });
});

// ---- Mở khóa, chấm điểm, huy hiệu ----
const QS = Array.from({ length: 20 }, (_, i) => ({
  id: `q${i}`,
  kind: "choice",
  topic: "lessons",
  difficulty: 1,
  promptEn: "Look and choose.",
  questionEn: "What is this?",
  options: [{ id: "a", textEn: "box" }, { id: "b", textEn: "fox" }],
  correctOptionId: "a",
})) as unknown as ChoiceQuestion[];

function play(roundId: string, correct: number, nowMs = 1000): Attempt {
  let a = createAttempt({ id: `att-${roundId}-${correct}-${nowMs}`, mode: "round", roundId, questionIds: QS.map((q) => q.id), nowMs });
  QS.forEach((q, i) => {
    const act = { type: "SUBMIT_ANSWER" as const, questionId: q.id, question: q, answer: { kind: "choice" as const, optionId: i < correct ? "a" : "b" } };
    a = engineReducer(a, act);
    a = engineReducer(a, act);
  });
  return engineReducer(a, { type: "FINISH", nowMs: nowMs + 4000 });
}

describe("vòng bài Unit 5–16: mở sẵn, không mở vòng thi, chấm 10đ/câu", () => {
  it.each(NEW_ROUNDS)("%s mở trên Progress rỗng; finalize không thêm id vào unlockedRoundIds", (rid) => {
    const p0 = createInitialProgress();
    expect(isRoundUnlocked(p0, rid)).toBe(true);
    expect(nextRoundIdOf(rid)).toBeUndefined();
    const before = [...p0.unlockedRoundIds];
    const p1 = finalizeRoundAttempt(p0, play(rid, 20), "round-2");
    expect(p1.unlockedRoundIds).toEqual(before);
    expect(p1.unlockedRoundIds).not.toContain(rid);
    expect(isRoundUnlocked(p1, "round-2")).toBe(false);
    const p2 = finalizeRoundAttempt(p0, play(rid, 20), nextRoundIdOf(rid));
    expect(p2.unlockedRoundIds).toEqual(before);
  });

  it.each(NEW_ROUNDS)("%s: 10đ/câu, 15 đúng = 150 đạt, 14 đúng không đạt; best không bị điểm thấp ghi đè", (rid) => {
    expect(totalScore(play(rid, 15))).toBe(PASS_SCORE);
    expect(PASS_SCORE).toBe(150);
    expect(isPass(play(rid, 15))).toBe(true);
    expect(totalScore(play(rid, 14))).toBe(140);
    expect(isPass(play(rid, 14))).toBe(false);
    expect(totalScore(play(rid, 20))).toBe(200);
    let p = finalizeRoundAttempt(createInitialProgress(), play(rid, 18, 1000), undefined);
    expect(p.bestByRound[rid]?.score).toBe(180);
    p = finalizeRoundAttempt(p, play(rid, 12, 9000), undefined);
    expect(p.bestByRound[rid]?.score).toBe(180);
    p = finalizeRoundAttempt(p, play(rid, 20, 20000), undefined);
    expect(p.bestByRound[rid]?.score).toBe(200);
  });

  it("huy hiệu lesson-N-done cho N=5…16: chưa đạt khi rỗng, đạt khi ≥150, chỉ theo bài của nó", () => {
    const empty = computeBadges(createInitialProgress());
    for (const u of UNITS) {
      const rid = `lesson-${pad(u)}`;
      expect(empty.filter((b) => b.id === `lesson-${u}-done`), rid).toHaveLength(1);
      expect(empty.find((b) => b.id === `lesson-${u}-done`)?.earned).toBe(false);
      const p = createInitialProgress();
      p.bestByRound = { [rid]: { score: 150, timeMs: 1000, achievedAtMs: 0 } };
      const badges = computeBadges(p);
      expect(badges.find((b) => b.id === `lesson-${u}-done`)?.earned, rid).toBe(true);
      for (const other of UNITS.filter((x) => x !== u))
        expect(badges.find((b) => b.id === `lesson-${other}-done`)?.earned, `${rid} → ${other}`).toBe(false);
      p.bestByRound = { [rid]: { score: 140, timeMs: 1000, achievedAtMs: 0 } };
      expect(computeBadges(p).find((b) => b.id === `lesson-${u}-done`)?.earned, `${rid} 140`).toBe(false);
    }
  });
});

// ---- Câu hỏi ----
type Opt = { id: string; textEn?: string; asset?: string };
const optionsOf = (q: Question): Opt[] => ((q as unknown as { options?: Opt[] }).options ?? []);
const correctIdOf = (q: Question) => (q as unknown as { correctOptionId?: string }).correctOptionId;

describe("câu hỏi Unit 5–16", () => {
  it("có câu cho mọi bài Unit 5–16, lessonId của mọi câu bài học trỏ tới bài có thật", () => {
    const ids = new Set(LESSONS.map((l) => l.id));
    for (const q of LESSON_QUESTIONS) expect(q.lessonId && ids.has(q.lessonId), q.id).toBe(true);
    for (const l of NEW_LESSONS) expect(NEW_QUESTIONS.some((q) => q.lessonId === l.id), l.id).toBe(true);
  });

  it("mỗi câu chọn có đúng một đáp án; nhiễu khác đáp án", () => {
    for (const q of NEW_QUESTIONS) {
      const opts = optionsOf(q);
      if (!["choice", "picture-choice", "listening-choice"].includes(q.kind)) continue;
      expect(opts.length, q.id).toBeGreaterThanOrEqual(3);
      expect(new Set(opts.map((o) => o.id)).size, q.id).toBe(opts.length);
      const correct = opts.filter((o) => o.id === correctIdOf(q));
      expect(correct, q.id).toHaveLength(1);
      const c = correct[0];
      for (const o of opts.filter((x) => x.id !== c.id)) {
        if (c.textEn !== undefined) expect(o.textEn?.toLowerCase(), q.id).not.toBe(c.textEn.toLowerCase());
        if (c.asset !== undefined) expect(o.asset, q.id).not.toBe(c.asset);
      }
      const keys = opts.map((o) => (o.textEn ?? o.asset ?? "").toLowerCase());
      expect(new Set(keys).size, `${q.id} trùng phương án`).toBe(keys.length);
      if (q.kind === "listening-choice") {
        // câu nghe từ: đáp án là từ được đọc
        if (!/letter/i.test(q.questionEn ?? "")) expect(c.textEn, q.id).toBe(q.speechTextEn);
      }
    }
  });

  it("fill: đáp án chấp nhận không rỗng, không trùng; Unit 13 chỉ nhận chữ (D-7b)", () => {
    for (const q of NEW_QUESTIONS) {
      if (q.kind !== "fill") continue;
      expect(q.acceptedAnswers.length, q.id).toBeGreaterThan(0);
      expect(new Set(q.acceptedAnswers.map((a) => a.toLowerCase())).size, q.id).toBe(q.acceptedAnswers.length);
      if (q.lessonId === "lesson-13") for (const a of q.acceptedAnswers) expect(/\d/.test(a), `${q.id}: ${a}`).toBe(false);
    }
  });
});

describe("phonics: câu có từ ví dụ của bài", () => {
  const RULE = /^Which (?:word|letters?) (starts with|ends with|has the letter|does it start with\?|does it end with\?|is in the word\?)/;
  const qText = (q: Question) => (q as unknown as { questionEn?: string }).questionEn ?? "";
  const satisfies = (word: string, ph: string, rule: string) =>
    rule.startsWith("start") || rule.includes("start") ? word.startsWith(ph) : rule.includes("end") ? word.endsWith(ph) : word.includes(ph);

  it.each(UNITS)("Unit %i: có câu phonics choice và listening, từ ví dụ thuộc bài và đúng quy tắc", (u) => {
    const l = LESSONS.find((x) => x.unit === u) as Lesson;
    const words = new Set(l.words.map((w) => w.en));
    const ph = l.phonics;
    const qs = NEW_QUESTIONS.filter((q) => q.lessonId === l.id && RULE.test(qText(q)));
    const choice = qs.filter((q) => q.kind === "choice");
    const listen = qs.filter((q) => q.kind === "listening-choice");
    expect(choice.length, `${l.id} thiếu phonics choice`).toBeGreaterThan(0);
    expect(listen.length, `${l.id} thiếu phonics listening`).toBeGreaterThan(0);
    for (const q of choice) {
      const rule = qText(q).match(RULE)?.[1] ?? "";
      expect(q.questionEn, q.id).toContain(`"${ph}"`);
      const opts = optionsOf(q);
      const ex = opts.find((o) => o.id === correctIdOf(q))?.textEn ?? "";
      expect(words.has(ex), `${q.id}: từ ví dụ "${ex}" không thuộc bài`).toBe(true);
      expect(satisfies(ex, ph, rule), `${q.id}: "${ex}" ${rule} "${ph}"`).toBe(true);
      for (const o of opts.filter((x) => x.id !== correctIdOf(q)))
        expect(satisfies(o.textEn ?? "", ph, rule), `${q.id}: nhiễu "${o.textEn}" cũng đúng`).toBe(false);
      expect(q.explanationEn, q.id).toContain(`"${ex}"`);
      expect(q.explanationEn, q.id).toContain(`"${ph}"`);
    }
    for (const q of listen) {
      if (q.kind !== "listening-choice") continue;
      const rule = qText(q).match(RULE)?.[1] ?? "";
      expect(words.has(q.speechTextEn), `${q.id}: từ ví dụ "${q.speechTextEn}" không thuộc bài`).toBe(true);
      const opts = optionsOf(q);
      expect(opts.find((o) => o.id === correctIdOf(q))?.textEn, q.id).toBe(ph);
      for (const o of opts) {
        const ok = satisfies(q.speechTextEn, o.textEn ?? "", rule);
        expect(ok, `${q.id}: "${q.speechTextEn}" / "${o.textEn}"`).toBe(o.id === correctIdOf(q));
      }
      expect(q.readingFallback.questionEn, q.id).toBe(q.speechTextEn);
      expect(q.explanationEn, q.id).toContain(`"${q.speechTextEn}"`);
    }
  });
});

describe("không có tiếng Việt trong bài Unit 5–16", () => {
  function strings(v: unknown, path = ""): Array<[string, string]> {
    if (typeof v === "string") return [[path, v]];
    if (Array.isArray(v)) return v.flatMap((x, i) => strings(x, `${path}[${i}]`));
    if (v && typeof v === "object")
      return Object.entries(v).flatMap(([k, x]) => (k === "asset" || k === "rightAsset" || k === "hintAsset" ? [] : strings(x, `${path}.${k}`)));
    return [];
  }

  it("thẻ từ, tên bài: không có chữ Việt; ngoại lệ D-7a chỉ đúng chuỗi \"café\" trong titleEn", () => {
    for (const l of NEW_LESSONS)
      for (const [p, s] of strings(l, l.id)) {
        const text = p === `${l.id}.titleEn` ? s.split("café").join("") : s;
        expect(VI.test(text), `${p}: ${s}`).toBe(false);
      }
    const withCafe = LESSONS.filter((l) => l.titleEn.includes("café")).map((l) => l.id);
    expect(withCafe).toEqual(["lesson-12"]);
  });

  it("đề, câu hỏi, giải thích, phương án, alt của câu: không có chữ Việt, không trường *Vi", () => {
    for (const q of NEW_QUESTIONS) {
      for (const [p, s] of strings(q, q.id)) expect(VI.test(s), `${p}: ${s}`).toBe(false);
      expect(/"[A-Za-z]*Vi"\s*:/.test(JSON.stringify(q)), `${q.id} có trường *Vi`).toBe(false);
      expect(q.promptEn, q.id).toBeTruthy();
      expect(q.explanationEn, q.id).toBeTruthy();
    }
  });
});

// ---- Cặp cấm (D-1, 12.1, D-3, D-5, D-6, D-8; B#1, B#4) ----
// Theo lesson-proposals.md §3 đã duyệt: cặp cấm có chiều "tranh X không có tranh nhiễu là cặp của X"
// (vd square có nhiễu question + quiz, juice có nhiễu jelly + jam là hợp lệ). Matching không áp (B#4).
const PIC_PAIRS: Array<[string, string, string]> = [
  ["question", "quiz", "D-1"],
  ["jam", "jelly", "12.1"],
  ["bike", "riding", "D-3"],
  ["van", "driving", "D-3"],
  ["ox", "zebu", "D-5"],
  ["family-brother", "shirts", "D-8"],
  ["road", "village", "D-6"],
  ["river", "village", "D-6"],
];
// Nhiễu chữ cấm theo đích (đích → chữ nhiễu). "pic": chỉ áp cho câu có tranh (12.1/CT-01 giữ câu nghe
// jam/juice/jelly vì phân biệt bằng âm; D-3 "mọi dạng có tranh"). "all": mọi câu (D-5, D-6).
const TEXT_BANS: Array<[string, string, "pic" | "all", string]> = [
  ["jam", "jelly", "pic", "B#1/CT-01"],
  ["riding", "bike", "pic", "D-3"],
  ["bike", "riding", "pic", "D-3"],
  ["driving", "van", "pic", "D-3"],
  ["van", "driving", "pic", "D-3"],
  ["ox", "zebu", "all", "D-5"],
  ["zebu", "ox", "all", "D-5"],
  ["village", "road", "all", "D-6"],
  ["village", "river", "all", "D-6"],
];
const key = (asset: string) => basename(asset).replace(/\.[a-z]+$/, "");

describe("cặp cấm không làm nhiễu của nhau", () => {
  const scanned = LESSON_QUESTIONS.filter((q) => q.kind !== "matching");

  it("picture-choice và câu có tranh: tranh đích không có tranh nhiễu là cặp cấm", () => {
    for (const q of scanned) {
      const opts = optionsOf(q);
      const r = q as unknown as { promptImage?: { asset: string }; hintAsset?: string };
      const target = new Set<string>();
      const correct = opts.find((o) => o.id === correctIdOf(q));
      if (correct?.asset) target.add(key(correct.asset));
      if (r.promptImage) target.add(key(r.promptImage.asset));
      if (r.hintAsset) target.add(key(r.hintAsset));
      const picDistractors = new Set(opts.filter((o) => o.id !== correct?.id && o.asset).map((o) => key(o.asset as string)));
      for (const [a, b, d] of PIC_PAIRS) {
        if (target.has(a)) expect(picDistractors.has(b), `${q.id} (${d}): tranh ${a} có nhiễu ${b}`).toBe(false);
        if (target.has(b)) expect(picDistractors.has(a), `${q.id} (${d}): tranh ${b} có nhiễu ${a}`).toBe(false);
      }
    }
  });

  it("nhiễu chữ không là cặp cấm của đích (tranh đề hoặc đáp án)", () => {
    for (const q of scanned) {
      const opts = optionsOf(q);
      const r = q as unknown as { promptImage?: { asset: string }; speechTextEn?: string };
      const correct = opts.find((o) => o.id === correctIdOf(q));
      const target = new Set<string>();
      if (correct?.textEn) target.add(correct.textEn);
      if (correct?.asset) target.add(key(correct.asset));
      if (r.promptImage) target.add(key(r.promptImage.asset));
      if (r.speechTextEn) target.add(r.speechTextEn);
      const textDistractors = new Set(opts.filter((o) => o.id !== correct?.id && o.textEn).map((o) => o.textEn as string));
      const hasPicture = Boolean(r.promptImage) || opts.some((o) => o.asset);
      for (const [t, bad, scope, d] of TEXT_BANS) {
        if (scope === "pic" && !hasPicture) continue;
        if (target.has(t)) expect(textDistractors.has(bad), `${q.id} (${d}): đích ${t} có nhiễu chữ ${bad}`).toBe(false);
      }
    }
  });

  it("D-5: ox và zebu không cùng một câu ở mọi dạng", () => {
    for (const q of LESSON_QUESTIONS) {
      const s = JSON.stringify(q);
      const hasOx = /"ox"|\/ox\.svg|\bAn ox\b|\ban ox\b/.test(s);
      const hasZebu = /zebu/i.test(s);
      expect(hasOx && hasZebu, q.id).toBe(false);
    }
  });

  it("B#1/CT-01: câu choice tranh jam có nhiễu juice, milk", () => {
    const qs = NEW_QUESTIONS.filter(
      (q) => q.kind === "choice" && (q as unknown as { promptImage?: { asset: string } }).promptImage?.asset === "/illustrations/jam.svg"
    );
    expect(qs.length).toBeGreaterThan(0);
    for (const q of qs) {
      const opts = optionsOf(q);
      const others = opts.filter((o) => o.id !== correctIdOf(q)).map((o) => o.textEn).sort();
      expect(others, q.id).toEqual(["juice", "milk"]);
    }
  });
});

// ---- 12.2 chữ khuyết ----
const tokens = (pattern: string) => pattern.split(" ");
const matches = (pattern: string, word: string) => {
  const t = tokens(pattern);
  return t.length === word.length && t.every((c, i) => (c === "_" ? /[a-z]/.test(word[i]) : c === word[i]));
};
const maskOf = (word: string, blanks: number[]) => word.split("").map((c, i) => (blanks.includes(i) ? "_" : c)).join(" ");

describe("12.2: mẫu chữ khuyết khớp đúng một phương án", () => {
  it("mẫu chốt trong quyết định 12.2 có trong dữ liệu", () => {
    const EXPECTED: Record<string, string> = {
      shirts: "s h i r _ s",
      shorts: "s h o r _ s",
      shoes: "s h o _ s",
      box: "b _ x",
      fox: "f _ x",
      ox: "_ x",
    };
    for (const [w, pat] of Object.entries(EXPECTED)) {
      const sf = NEW_QUESTIONS.filter((q) => q.kind === "spell-fill" && q.answerEn === w);
      expect(sf.length, w).toBeGreaterThan(0);
      for (const q of sf) if (q.kind === "spell-fill") expect(maskOf(q.answerEn, q.blankIndexes), q.id).toBe(pat);
      const lc = NEW_QUESTIONS.filter((q) => q.kind === "listening-choice" && q.speechTextEn === w && q.readingFallback.questionEn.includes("_"));
      expect(lc.length, w).toBeGreaterThan(0);
      for (const q of lc) if (q.kind === "listening-choice") expect(q.readingFallback.questionEn, q.id).toBe(pat);
    }
  });

  it("câu nghe: mẫu đọc thay thế khớp đúng đáp án, không khớp nhiễu", () => {
    let n = 0;
    for (const q of NEW_QUESTIONS) {
      if (q.kind !== "listening-choice" || !q.readingFallback.questionEn.includes("_")) continue;
      n++;
      const pat = q.readingFallback.questionEn;
      const hits = q.options.filter((o) => matches(pat, o.textEn));
      expect(hits.map((o) => o.id), `${q.id}: "${pat}"`).toEqual([q.correctOptionId]);
    }
    expect(n).toBeGreaterThanOrEqual(37);
  });

  it("spell-fill: mẫu khớp đúng một từ trong bài, không khuyết \"-\", trùng mẫu câu nghe cùng từ", () => {
    for (const q of NEW_QUESTIONS) {
      if (q.kind !== "spell-fill") continue;
      const l = lessonOf(q.lessonId as string);
      const pat = maskOf(q.answerEn, q.blankIndexes);
      const hits = l.words.map((w) => w.en).filter((w) => matches(pat, w));
      expect(hits, `${q.id}: "${pat}"`).toEqual([q.answerEn]);
      for (const i of q.blankIndexes) expect(/[a-z]/.test(q.answerEn[i]), `${q.id} khuyết "${q.answerEn[i]}"`).toBe(true);
      const lc = NEW_QUESTIONS.find(
        (x) => x.kind === "listening-choice" && x.speechTextEn === q.answerEn && x.readingFallback.questionEn.includes("_")
      );
      if (lc?.kind === "listening-choice") expect(lc.readingFallback.questionEn, q.id).toBe(pat);
    }
  });

  it("D-4: yo-yos không dùng unscramble", () => {
    expect(NEW_QUESTIONS.some((q) => q.kind === "unscramble" && q.answerEn === "yo-yos")).toBe(false);
  });
});
