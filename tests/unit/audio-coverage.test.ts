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
