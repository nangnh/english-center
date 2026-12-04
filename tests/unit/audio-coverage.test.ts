import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  extractPronounceableTexts,
  MOCK_EXAM_ENCOURAGEMENTS,
} from "../../scripts/audio/extract";
import { autoSpeakText, cardListenText, replayText, isEnglishOnly } from "@/lib/keyword";
import { normalizeText } from "@/lib/audio-key";
import { playText, type AudioEnv, type AudioManifest } from "@/lib/audio";
import { ENCOURAGEMENTS } from "@/lib/encouragements";
import { mockEncouragement } from "@/lib/mockExam";
import { LESSON_IDS_IN_ORDER, wordsOf } from "@/lib/games/lessonPool";
import { buildSentenceSource, GAME_SENTENCE_REFS } from "@/lib/games/sentenceSources";
import { PHONICS_SETS } from "@/data/phonics";
import { isBareSound, spokenTextsOf, vocabularyOf } from "@/lib/phonics/spoken";
import type { Lesson, Question } from "@/types";
import type { SpeechEnv } from "@/lib/speech";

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

const mp3Exists = (publicPath: string) =>
  existsSync(join(ROOT, "public", publicPath.replace(/^\//, "")));

const hasEntry = (text: string) => {
  const key = normalizeText(text);
  return Object.prototype.hasOwnProperty.call(manifest.byText, key);
};

describe("Audio coverage (real data, no network)", () => {
  it("every pronounceable text has a manifest key and an existing mp3", () => {
    const raw = extractPronounceableTexts(questions, lessons, MOCK_EXAM_ENCOURAGEMENTS);
    expect(raw.length).toBeGreaterThan(100);
    const missing: string[] = [];
    const noFile: string[] = [];
    for (const text of raw) {
      const key = normalizeText(text);
      if (!key) continue;
      if (!hasEntry(key)) missing.push(key);
      else if (!mp3Exists(manifest.byText[key])) noFile.push(key);
    }
    expect([...new Set(missing)]).toEqual([]);
    expect([...new Set(noFile)]).toEqual([]);
  });

  it("every text read by cardListenText/replayText/autoSpeakText is in the manifest", () => {
    const bad: string[] = [];
    for (const q of questions) {
      for (const fn of [cardListenText, replayText, autoSpeakText]) {
        const t = fn(q);
        if (t === null || !isEnglishOnly(t)) continue;
        const key = normalizeText(t);
        if (!hasEntry(key) || !mp3Exists(manifest.byText[key])) {
          bad.push(`${q.id} ${fn.name}: ${t}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("includes all encouragements and both mock-exam praises", () => {
    const texts = [
      ...ENCOURAGEMENTS,
      ...MOCK_EXAM_ENCOURAGEMENTS,
      mockEncouragement(0.9),
      mockEncouragement(0.6),
      mockEncouragement(0.1),
    ];
    // Hardcoded copy in extract.ts must match what mockExam really returns.
    expect(MOCK_EXAM_ENCOURAGEMENTS).toContain(mockEncouragement(0.6));
    expect(MOCK_EXAM_ENCOURAGEMENTS).toContain(mockEncouragement(0.1));
    for (const t of texts) {
      expect(hasEntry(t), t).toBe(true);
      expect(mp3Exists(manifest.byText[normalizeText(t)]), t).toBe(true);
    }
  });

  it("covers the 12 new lesson words explicitly", () => {
    const words = [
      "pasta", "popcorn", "pizza", "kite", "bike", "kitten",
      "sail", "sand", "sea", "rainbow", "river", "road",
    ];
    for (const w of words) {
      expect(hasEntry(w), w).toBe(true);
      expect(mp3Exists(manifest.byText[w]), w).toBe(true);
    }
  });

  it("covers the Unit 5–16 lesson words explicitly", () => {
    const byHash = (
      manifest as unknown as { byHash: Record<string, { text: string; voice?: string }> }
    ).byHash;
    const newLessons = lessons.filter((l) => l.unit >= 5);
    expect(newLessons.length).toBe(12);
    const lessonIds = new Set(newLessons.map((l) => l.id));
    const unitQuestions = questions.filter(
      (q) => (q as { lessonId?: string }).lessonId !== undefined &&
        lessonIds.has((q as { lessonId?: string }).lessonId as string),
    );
    expect(unitQuestions.length).toBeGreaterThan(0);
    // Mỗi bài Unit 5–16 đều có câu hỏi.
    for (const id of lessonIds) {
      expect(
        unitQuestions.some((q) => (q as { lessonId?: string }).lessonId === id),
        id,
      ).toBe(true);
    }

    const texts: string[] = [];
    for (const l of newLessons) {
      expect(l.words.length, l.id).toBeGreaterThan(0);
      for (const w of l.words) texts.push(w.en);
    }
    for (const q of unitQuestions) {
      const f = q as {
        promptEn?: string;
        explanationEn?: string;
        speechTextEn?: string;
      };
      // questionEn chỉ được đọc qua autoSpeakText (choice/picture-choice); với
      // listening-choice nó chỉ hiển thị, không phát.
      for (const t of [f.promptEn, f.explanationEn, f.speechTextEn]) {
        if (t) texts.push(t);
      }
      for (const fn of [cardListenText, replayText, autoSpeakText]) {
        const t = fn(q);
        if (t !== null) texts.push(t);
      }
    }

    const bad: string[] = [];
    for (const text of new Set(texts)) {
      const key = normalizeText(text);
      if (!key) continue;
      if (!isEnglishOnly(text)) {
        bad.push(`not English-only: ${text}`);
        continue;
      }
      if (!hasEntry(key)) {
        bad.push(`no key: ${key}`);
        continue;
      }
      const path = manifest.byText[key];
      if (!mp3Exists(path)) bad.push(`no mp3: ${key} -> ${path}`);
      const hash = path.replace(/^\/audio\//, "").replace(/\.mp3$/, "");
      const entry = byHash[hash];
      if (!entry) bad.push(`no byHash: ${key}`);
      else if (entry.voice !== "en-US-AriaNeural") {
        bad.push(`voice ${entry.voice}: ${key}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("covers speechTextEn of every g- listening-choice question", () => {
    const listening = questions.filter(
      (q) => q.id.startsWith("g-") && q.kind === "listening-choice",
    );
    expect(listening.length).toBeGreaterThan(0);
    for (const q of listening) {
      if (q.kind !== "listening-choice") continue;
      expect(hasEntry(q.speechTextEn), `${q.id}: ${q.speechTextEn}`).toBe(true);
      expect(mp3Exists(manifest.byText[normalizeText(q.speechTextEn)]), q.id).toBe(true);
    }
  });

  it("covers every listen-spell question", () => {
    const spell = questions.filter((q) => q.kind === "listen-spell");
    expect(spell.length).toBeGreaterThan(0);
    const bad: string[] = [];
    for (const q of spell) {
      if (q.kind !== "listen-spell") continue;
      const replay = replayText(q);
      // Sau khi nộp phải đọc lại đúng văn bản đã nghe.
      if (replay !== q.speechTextEn) bad.push(`${q.id} replayText: ${String(replay)}`);
      const texts: Array<[string, string | undefined | null]> = [
        ["speechTextEn", q.speechTextEn],
        ["promptEn", q.promptEn],
        ["explanationEn", q.explanationEn],
        ["replayText", replay],
      ];
      for (const [field, text] of texts) {
        if (!text) {
          bad.push(`${q.id} ${field}: empty`);
          continue;
        }
        const key = normalizeText(text);
        if (!hasEntry(key)) bad.push(`${q.id} ${field} no key: ${key}`);
        else if (!mp3Exists(manifest.byText[key])) {
          bad.push(`${q.id} ${field} no mp3: ${key} -> ${manifest.byText[key]}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("covers every Game Corner spoken text", () => {
    // C-10: Góc chơi chỉ đọc to từ của trò từ (Lật thẻ, Nghe và tìm, Câu thiếu từ) và câu
    // nguồn của trò câu; không đọc chuỗi mới. Mọi văn bản đó phải có mp3 (MG-01).
    const words = LESSON_IDS_IN_ORDER.flatMap((id) => wordsOf(id));
    expect(LESSON_IDS_IN_ORDER.length).toBe(lessons.length);
    expect(words.length).toBeGreaterThan(0);
    const sentences = GAME_SENTENCE_REFS.map(buildSentenceSource);
    expect(sentences.length).toBe(GAME_SENTENCE_REFS.length);
    expect(sentences.length).toBeGreaterThan(0);

    const texts: Array<[string, string]> = [
      ...words.map((w): [string, string] => [`word ${w.lessonId}`, w.en]),
      ...sentences.map((s): [string, string] => [`sentence ${s.sourceQuestionId}`, s.text]),
    ];
    const bad: string[] = [];
    for (const [label, text] of texts) {
      const key = normalizeText(text);
      if (!key) {
        bad.push(`${label} empty: ${text}`);
        continue;
      }
      if (!isEnglishOnly(text)) bad.push(`${label} not English-only: ${text}`);
      if (!hasEntry(key)) bad.push(`${label} no key: ${key}`);
      else if (!mp3Exists(manifest.byText[key])) {
        bad.push(`${label} no mp3: ${key} -> ${manifest.byText[key]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("covers every phonics spoken text", () => {
    // REQ-4/REQ-10/MG-01: Luyện âm chỉ phát từ trong spokenTextsOf(set), qua mp3;
    // không bao giờ phát chữ/âm đứng riêng.
    expect(PHONICS_SETS.length).toBeGreaterThan(0);
    const bad: string[] = [];
    let count = 0;
    for (const set of PHONICS_SETS) {
      const texts = spokenTextsOf(set);
      if (texts.length === 0) bad.push(`${set.lessonId}: no spoken texts`);
      const vocab = vocabularyOf(set);
      for (const text of texts) {
        count += 1;
        const label = `${set.lessonId} "${text}"`;
        if (isBareSound(text, vocab)) bad.push(`${label} is a bare sound`);
        const key = normalizeText(text);
        if (!key) {
          bad.push(`${label} empty key`);
          continue;
        }
        if (!isEnglishOnly(text)) bad.push(`${label} not English-only`);
        if (!hasEntry(key)) bad.push(`${label} no key: ${key}`);
        else if (!mp3Exists(manifest.byText[key])) {
          bad.push(`${label} no mp3: ${key} -> ${manifest.byText[key]}`);
        }
      }
    }
    expect(count).toBeGreaterThan(0);
    expect(bad).toEqual([]);
  });

  it("every manifest entry points to an existing mp3", () => {
    const entries = Object.entries(manifest.byText);
    expect(entries.length).toBeGreaterThan(0);
    for (const [text, path] of entries) {
      expect(mp3Exists(path), `${text} -> ${path}`).toBe(true);
    }
  });

  it("byHash is consistent with byText and the mp3 files on disk", () => {
    const hashes = Object.entries(
      (manifest as unknown as { byHash: Record<string, { text: string }> }).byHash,
    );
    const mp3s = readdirSync(join(ROOT, "public", "audio")).filter((f) => f.endsWith(".mp3"));
    const bad: string[] = [];
    for (const [hash, entry] of hashes) {
      const path = `/audio/${hash}.mp3`;
      const key = normalizeText(entry.text);
      if (!mp3Exists(path)) bad.push(`no mp3: ${hash} ${entry.text}`);
      if (manifest.byText[key] !== path) bad.push(`byText mismatch: ${hash} ${entry.text}`);
      if (!isEnglishOnly(entry.text)) bad.push(`not English-only: ${hash} ${entry.text}`);
    }
    expect(bad).toEqual([]);
    expect(hashes.length).toBe(Object.keys(manifest.byText).length);
    expect(hashes.length).toBe(mp3s.length);
  });

  it("keeps the 51 old keys from 05ebf7b with identical values", (ctx) => {
    let old: AudioManifest;
    try {
      old = JSON.parse(
        execFileSync("git", ["show", "05ebf7b:public/audio/manifest.json"], {
          cwd: ROOT,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        }),
      ) as AudioManifest;
    } catch {
      ctx.skip();
      return;
    }
    const oldEntries = Object.entries(old.byText);
    expect(oldEntries.length).toBe(51);
    for (const [text, path] of oldEntries) {
      expect(manifest.byText[text], text).toBe(path);
    }
  });
});

describe("playText fallback for text missing from manifest", () => {
  it("uses Web Speech and creates no Audio element", async () => {
    const created: string[] = [];
    const spoken: string[] = [];
    const speechEnv = {
      synth: {
        getVoices: () => [{ lang: "en-US", name: "en" }],
        cancel: () => {},
        speak: (u: { text?: string }) => {
          spoken.push(u.text ?? "");
        },
      },
      makeUtterance: (text: string) =>
        ({ text, lang: "", rate: 1, voice: undefined }) as unknown as SpeechSynthesisUtterance,
    } as unknown as SpeechEnv;
    const env: AudioEnv = {
      manifest,
      createAudio: (src: string) => {
        created.push(src);
        throw new Error("must not create audio on miss");
      },
      speechEnv,
      now: () => 0,
    };
    const text = "zzz-not-in-manifest-qwerty";
    expect(hasEntry(text)).toBe(false);
    const outcome = await playText(env, text);
    expect(created).toEqual([]);
    expect(outcome).toBe("fallback-spoken");
  });
});
