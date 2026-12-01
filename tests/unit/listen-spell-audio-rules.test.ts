// T-5 (run 2026-12-01-listen-and-spell) — REQ-9, REQ-10, REQ-12.
// Quy tắc phát và trích xuất audio cho dạng "listen-spell" (Nghe rồi ghép chữ),
// canh giữ MG-01 (.kiro/steering/memory-grid.md): mọi văn bản phát đi qua
// playText/AudioButton, không gọi thẳng speak()/speechSynthesis.speak() từ UI,
// không tự phát văn bản nghe khi câu hiện ra.
import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { extractQuestionTexts } from "../../scripts/audio/extract";
import { autoSpeakText, cardListenText, isEnglishOnly, replayText } from "@/lib/keyword";
import { normalizeText } from "@/lib/audio-key";
import type { ListenSpellQuestion, Question } from "@/types";

const ROOT = join(__dirname, "..", "..");
const COMPONENTS = join(ROOT, "src", "components");

// ---------------------------------------------------------------------------
// Câu giả hai biến thể. Mỗi trường KHÔNG được trích xuất mang giá trị riêng
// (khác hẳn các trường được trích xuất) để nếu rò rỉ thì test bắt được.
// ---------------------------------------------------------------------------
const WORD_Q: ListenSpellQuestion = {
  id: "g-test-ls-word",
  kind: "listen-spell",
  variant: "word",
  topic: "animals",
  difficulty: 1,
  lessonId: "lesson-test",
  promptEn: "Listen and spell.",
  explanationEn: "The word is duck.",
  answerEn: "duck",
  speechTextEn: "duck",
  hintAsset: "/illustrations/duck.svg",
  hintAlt: "A yellow duck",
  readingFallback: { promptEn: "Read and spell: a yellow bird that swims." },
};

const SENTENCE_Q: ListenSpellQuestion = {
  id: "g-test-ls-sentence",
  kind: "listen-spell",
  variant: "sentence",
  topic: "school-things",
  difficulty: 2,
  lessonId: "lesson-test",
  promptEn: "Listen and spell the word.",
  explanationEn: "This is a bike.",
  answerEn: "bike",
  speechTextEn: "I can ride a bike.",
  hintAsset: "/illustrations/bike.svg",
  hintAlt: "A red bike",
  readingFallback: { promptEn: "Read the sentence and spell the missing word." },
  // Chuỗi tiếng Việt (trường cũ, không được phát).
  promptVi: "Nghe rồi ghép chữ.",
  explanationVi: "Đây là chiếc xe đạp.",
};

const norm = (texts: string[]) => new Set(texts.map((t) => normalizeText(t)));

describe("listen-spell: không tự phát trước khi nộp (REQ-9)", () => {
  for (const q of [WORD_Q, SENTENCE_Q]) {
    it(`${q.variant}: autoSpeakText và cardListenText trả null`, () => {
      expect(autoSpeakText(q)).toBeNull();
      expect(cardListenText(q)).toBeNull();
    });
  }
});

describe("listen-spell: replayText sau khi nộp (REQ-12)", () => {
  it("nghe-từ: phát từ đích (answerEn)", () => {
    expect(replayText(WORD_Q)).toBe(WORD_Q.answerEn);
  });

  it("nghe-câu: phát cả câu nguồn, không phải từ lẻ", () => {
    expect(replayText(SENTENCE_Q)).toBe(SENTENCE_Q.speechTextEn);
    expect(replayText(SENTENCE_Q)).not.toBe(SENTENCE_Q.answerEn);
  });
});

describe("listen-spell: extractQuestionTexts (REQ-10)", () => {
  it("nghe-từ: đóng góp đúng {speechTextEn, promptEn, explanationEn}", () => {
    const got = norm(extractQuestionTexts([WORD_Q]));
    expect(got).toEqual(
      norm([WORD_Q.speechTextEn, WORD_Q.promptEn!, WORD_Q.explanationEn!])
    );
  });

  it("nghe-câu: đúng tập, không có answerEn riêng, readingFallback hay tiếng Việt", () => {
    const raw = extractQuestionTexts([SENTENCE_Q]);
    const got = norm(raw);
    expect(got).toEqual(
      norm([SENTENCE_Q.speechTextEn, SENTENCE_Q.promptEn!, SENTENCE_Q.explanationEn!])
    );
    expect(got.has(normalizeText(SENTENCE_Q.answerEn))).toBe(false);
    expect(got.has(normalizeText(SENTENCE_Q.readingFallback.promptEn))).toBe(false);
    expect(got.has(normalizeText(SENTENCE_Q.hintAlt))).toBe(false);
    for (const t of raw) expect(isEnglishOnly(t), t).toBe(true);
  });

  it("văn bản Nghe lại của cả hai biến thể nằm trong tập trích xuất", () => {
    const got = norm(extractQuestionTexts([WORD_Q, SENTENCE_Q]));
    for (const q of [WORD_Q, SENTENCE_Q]) {
      const r = replayText(q);
      expect(r).not.toBeNull();
      expect(got.has(normalizeText(r!))).toBe(true);
    }
  });

  // Dữ liệu thật do T-4 sinh; khi chưa có câu listen-spell nào thì bỏ qua
  // (T-11 chạy lại toàn bộ sau khi sinh dữ liệu).
  const realLs = (
    JSON.parse(
      readFileSync(join(ROOT, "src/data/lesson-questions.json"), "utf8")
    ) as Question[]
  ).filter((q): q is ListenSpellQuestion => q.kind === "listen-spell");

  it.skipIf(realLs.length === 0)(
    "dữ liệu thật: replayText = speechTextEn, không tự phát, có trong trích xuất",
    () => {
      const got = norm(extractQuestionTexts(realLs));
      for (const q of realLs) {
        expect(autoSpeakText(q), q.id).toBeNull();
        expect(cardListenText(q), q.id).toBeNull();
        expect(replayText(q), q.id).toBe(q.speechTextEn);
        if (q.variant === "word") expect(q.speechTextEn, q.id).toBe(q.answerEn);
        expect(got.has(normalizeText(q.speechTextEn)), q.id).toBe(true);
      }
    }
  );
});

// ---------------------------------------------------------------------------
// Quét mã nguồn (MG-01). Bỏ comment trước khi quét để chú thích như
// "trước đây gọi thẳng speak()" không gây báo nhầm.
// ---------------------------------------------------------------------------
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

function readSource(abs: string): string {
  return stripComments(readFileSync(abs, "utf8"));
}

function listSources(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name);
    if (statSync(abs).isDirectory()) out.push(...listSources(abs));
    else if (/\.(tsx?|jsx?)$/.test(name)) out.push(abs);
  }
  return out;
}

/** Các tên được import từ module speech (alias @/lib/speech hoặc đường dẫn tương đối). */
function importedFromSpeech(src: string): string[] {
  const names: string[] = [];
  const re = /import\s+([^;]*?)\s+from\s+["']((?:@\/lib\/|(?:\.\.?\/)+(?:lib\/)?)speech)["']/g;
  for (const m of src.matchAll(re)) {
    const clause = m[1];
    if (/\*\s+as\s+\w+/.test(clause)) names.push("*");
    const braces = /\{([^}]*)\}/.exec(clause);
    if (braces) {
      for (const part of braces[1].split(",")) {
        const name = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0].trim();
        if (name) names.push(name);
      }
    }
  }
  return names;
}

function violations(src: string): string[] {
  const v: string[] = [];
  if (/speechSynthesis\s*\.\s*speak\s*\(/.test(src)) v.push("speechSynthesis.speak(");
  const names = importedFromSpeech(src);
  if (names.includes("speak")) v.push("import { speak } from speech");
  if (names.includes("*")) v.push("import * from speech (có thể gọi speak)");
  return v;
}

describe("MG-01: tự kiểm bộ quét (bộ quét phải bắt được vi phạm)", () => {
  it("bắt speechSynthesis.speak, import speak (alias, tương đối, đổi tên) và import *", () => {
    expect(violations("window.speechSynthesis.speak(u);")).not.toEqual([]);
    expect(violations('import { speak } from "@/lib/speech";')).not.toEqual([]);
    expect(violations("import { cancelSpeech, speak as say } from '../../lib/speech';")).not.toEqual([]);
    expect(violations('import * as s from "@/lib/speech";')).not.toEqual([]);
    expect(
      violations('import { getBrowserSpeechEnv, cancelSpeech } from "@/lib/speech";\n// gọi thẳng speak()')
    ).toEqual([]);
  });
});

describe("MG-01: quét src/components (REQ-9)", () => {
  it("không component nào gọi thẳng speechSynthesis.speak", () => {
    const bad = listSources(COMPONENTS)
      .filter((f) => /speechSynthesis\s*\.\s*speak\s*\(/.test(readSource(f)))
      .map((f) => relative(ROOT, f));
    expect(bad).toEqual([]);
  });

  // ListenSpellRenderer (T-6) và ListenSpellResult (T-9) có thể chưa tồn tại ở
  // wave 2: ca tương ứng bỏ qua có điều kiện (it.skipIf) và tự bật khi file
  // xuất hiện; T-9/T-18 (và T-11 chạy lại toàn bộ) phải thấy các ca này CHẠY.
  const targets = [
    { rel: "src/components/PlayClient.tsx", mustPlayViaAudio: false },
    { rel: "src/components/renderers/ListenSpellRenderer.tsx", mustPlayViaAudio: true },
    { rel: "src/components/ListenSpellResult.tsx", mustPlayViaAudio: true },
  ];

  for (const { rel, mustPlayViaAudio } of targets) {
    const abs = join(ROOT, rel);
    const exists = existsSync(abs);

    it.skipIf(!exists)(`${rel}: không speechSynthesis.speak, không import speak()`, () => {
      expect(violations(readSource(abs))).toEqual([]);
    });

    it.skipIf(!exists)(`${rel}: nút phát dùng AudioButton hoặc playText`, () => {
      const src = readSource(abs);
      const usesAudio = /\bAudioButton\b/.test(src) || /\bplayText\s*\(/.test(src);
      expect(usesAudio).toBe(true);
      if (mustPlayViaAudio) {
        // Không tự tạo đường phát riêng (Audio/utterance) bỏ qua manifest mp3.
        expect(/new\s+(?:window\.)?SpeechSynthesisUtterance\b/.test(src)).toBe(false);
        expect(/new\s+(?:window\.)?Audio\s*\(/.test(src)).toBe(false);
      }
    });
  }
});
