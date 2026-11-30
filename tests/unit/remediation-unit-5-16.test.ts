// Remediation run lessons-unit-5-16 (cổng 3, 30/11/2026): CR-2, CR-3, CT-06.
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  extractPronounceableTexts,
  MOCK_EXAM_ENCOURAGEMENTS,
} from "../../scripts/audio/extract";
import { autoSpeakText, cardListenText, replayText, speechText } from "@/lib/keyword";
import { normalizeText } from "@/lib/audio-key";
import { lessonRoundId } from "@/lib/badges";
import { LESSONS, LESSON_ROUNDS } from "@/data";
import type { AudioManifest } from "@/lib/audio";
import type { Lesson, Question } from "@/types";

const ROOT = join(__dirname, "..", "..");
const readJson = <T>(rel: string): T =>
  JSON.parse(readFileSync(join(ROOT, rel), "utf8")) as T;

const manifest = readJson<AudioManifest>("public/audio/manifest.json");
const questions = [
  ...readJson<Question[]>("src/data/questions.json"),
  ...readJson<Question[]>("src/data/lesson-questions.json"),
  ...readJson<Question[]>("src/data/odd-questions.json"),
];
const lessons = readJson<Lesson[]>("src/data/lessons.json");
const byId = new Map(questions.map((q) => [q.id, q]));
const q = (id: string) => {
  const found = byId.get(id);
  if (!found) throw new Error(`thiếu câu ${id}`);
  return found;
};

const mp3For = (text: string): string | undefined =>
  (manifest.byText as Record<string, string>)[normalizeText(text)];

describe("CR-2: văn bản phát không chứa dấu gạch dưới", () => {
  it("cardListenText/replayText/autoSpeakText của MỌI câu không có '_'", () => {
    const bad: string[] = [];
    for (const question of questions) {
      for (const [fn, t] of [
        ["cardListenText", cardListenText(question)],
        ["replayText", replayText(question)],
        ["autoSpeakText", autoSpeakText(question)],
      ] as const) {
        if (t && t.includes("_")) bad.push(`${question.id}.${fn}: ${t}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("extractPronounceableTexts (toàn bộ dữ liệu) không có '_'", () => {
    const texts = extractPronounceableTexts(questions, lessons, MOCK_EXAM_ENCOURAGEMENTS);
    expect(texts.length).toBeGreaterThan(100);
    expect(texts.filter((t) => t.includes("_"))).toEqual([]);
  });

  it.each([
    ["g-085", "She's answering a ..."],
    ["g-087", "He's doing a ..."],
    ["g-226", "She's ... a bike."],
  ])("%s đọc đúng '%s' và có mp3 trong manifest", (id, expected) => {
    const question = q(id);
    expect(autoSpeakText(question)).toBe(expected);
    expect(cardListenText(question)).toBe(expected);
    const texts = extractPronounceableTexts(questions, lessons, MOCK_EXAM_ENCOURAGEMENTS);
    expect(texts).toContain(expected);
    const mp3 = mp3For(expected);
    expect(mp3, `manifest thiếu "${expected}"`).toBeTruthy();
    expect(existsSync(join(ROOT, "public", (mp3 as string).replace(/^\//, "")))).toBe(true);
  });

  it("g-085/g-087 replayText (sau nộp) cũng là câu có '...'", () => {
    expect(replayText(q("g-085"))).toBe("She's answering a ...");
    expect(replayText(q("g-087"))).toBe("He's doing a ...");
    // fill: sau nộp đọc từ đúng.
    expect(replayText(q("g-226"))).toBe("riding");
  });

  it("câu không có '___' giữ nguyên văn bản (khóa mp3 cũ không đổi)", () => {
    const plain = questions.filter(
      (x) =>
        (x.kind === "choice" || x.kind === "picture-choice") &&
        !x.questionEn.includes("_")
    );
    // Lấy mẫu cả câu cũ (c-/p-) lẫn câu bài học (g-).
    expect(plain.some((x) => !x.id.startsWith("g-"))).toBe(true);
    expect(plain.some((x) => x.id.startsWith("g-"))).toBe(true);
    for (const x of plain) {
      if (x.kind !== "choice" && x.kind !== "picture-choice") continue;
      expect(autoSpeakText(x), x.id).toBe(x.questionEn);
      expect(speechText(x.questionEn), x.id).toBe(x.questionEn);
    }
    const samples = plain.filter((x) => !x.id.startsWith("g-")).slice(0, 5);
    expect(samples.length).toBeGreaterThan(0);
    for (const x of samples) {
      const t = cardListenText(x);
      if (t) expect(mp3For(t), `${x.id}: mp3 cũ`).toBeTruthy();
    }
  });
});

describe("CR-3: lessonRoundId", () => {
  it("16 bài, mỗi bài → lesson-NN và khớp LESSON_ROUNDS", () => {
    expect(LESSONS).toHaveLength(16);
    for (const l of LESSONS) {
      const id = lessonRoundId(l);
      expect(id, l.id).toBe(`lesson-${String(l.unit).padStart(2, "0")}`);
      const round = LESSON_ROUNDS.find((r) => r.id === id);
      expect(round, l.id).toBeDefined();
      expect(round!.lessonId).toBe(l.id);
      expect(LESSON_ROUNDS.find((r) => r.lessonId === l.id)!.id).toBe(id);
    }
    expect(new Set(LESSONS.map(lessonRoundId)).size).toBe(16);
  });
});

describe("CT-06: g-096 phương án q (đúng), p, r", () => {
  it("options và đáp án", () => {
    const x = q("g-096");
    expect(x.kind).toBe("listening-choice");
    if (x.kind !== "listening-choice") return;
    expect(x.speechTextEn).toBe("question");
    expect(x.options.map((o) => o.textEn).sort()).toEqual(["p", "q", "r"]);
    expect(x.options.find((o) => o.id === x.correctOptionId)!.textEn).toBe("q");
  });
});

// Cổng 4, lượt 1 (30/11/2026): CR-6, CT-10.
describe("CR-6: không còn mp3 '___' thừa", () => {
  const DELETED = ["02ce5d84efb3f7e0", "63aaa614b90642a4", "b1f11982a052e4eb"];

  it("manifest không có khóa/văn bản chứa '___'", () => {
    const m = manifest as unknown as {
      byText: Record<string, string>;
      [k: string]: unknown;
    };
    expect(Object.keys(m.byText).filter((k) => k.includes("___"))).toEqual([]);
    for (const [section, value] of Object.entries(m)) {
      if (!value || typeof value !== "object") continue;
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        expect(k.includes("___"), `${section}: khóa "${k}"`).toBe(false);
        const text = (v as { text?: unknown })?.text;
        if (typeof text === "string") expect(text.includes("___"), `${section}.${k}: "${text}"`).toBe(false);
      }
    }
    const raw = readFileSync(join(ROOT, "public/audio/manifest.json"), "utf8");
    expect(raw.includes("___")).toBe(false);
  });

  it.each(DELETED)("%s.mp3 đã bị xóa và không còn được tham chiếu", (hash) => {
    expect(existsSync(join(ROOT, "public", "audio", `${hash}.mp3`))).toBe(false);
    const raw = readFileSync(join(ROOT, "public/audio/manifest.json"), "utf8");
    expect(raw.includes(hash)).toBe(false);
  });
});

describe("CT-10: riding = \"A woman riding a bike.\"", () => {
  const ALT = "A woman riding a bike.";

  it("lessons.json: từ riding có alt mới", () => {
    const words = lessons.flatMap((l) => l.words ?? []);
    const riding = words.filter((w) => w.en === "riding");
    expect(riding.length).toBeGreaterThan(0);
    for (const w of riding) expect(w.alt).toBe(ALT);
  });

  it("lesson-questions.json: mọi alt gắn với riding.svg là alt mới, không còn 'girl'", () => {
    const raw = readFileSync(join(ROOT, "src/data/lesson-questions.json"), "utf8");
    expect(raw).not.toContain("A girl riding a bike.");
    const alts: string[] = [];
    const walk = (v: unknown) => {
      if (Array.isArray(v)) return v.forEach(walk);
      if (!v || typeof v !== "object") return;
      const o = v as Record<string, unknown>;
      if (o.asset === "/illustrations/riding.svg") alts.push(String(o.alt));
      if (o.hintAsset === "/illustrations/riding.svg") alts.push(String(o.hintAlt));
      Object.values(o).forEach(walk);
    };
    walk(JSON.parse(raw));
    expect(alts.length).toBeGreaterThan(0);
    expect(new Set(alts)).toEqual(new Set([ALT]));
  });

  it("riding.svg: <desc> là alt mới", () => {
    const svg = readFileSync(join(ROOT, "public/illustrations/riding.svg"), "utf8");
    const desc = svg.match(/<desc[^>]*>([^<]*)<\/desc>/)?.[1];
    expect(desc).toBe(ALT);
    expect(svg).not.toContain("A girl riding a bike.");
  });
});
