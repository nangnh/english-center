import { describe, it, expect } from "vitest";
import {
  generateAudio,
  type AudioManifest,
  type FsLike,
} from "../../scripts/audio/generate-audio";
import type { TtsClient, SynthesizeOptions } from "../../scripts/audio/edge-tts-client";
import {
  DEFAULT_TTS_RATE_PERCENT,
  DEFAULT_TTS_VOICE,
  MAX_TTS_RATE_PERCENT,
  MIN_TTS_RATE_PERCENT,
  clampRatePercent,
  loadTtsConfig,
  ssmlRate,
} from "../../scripts/audio/config";
import { hashText } from "../../src/lib/audio-key";
import { ENCOURAGEMENTS } from "../../src/lib/encouragements";
import type { Question } from "../../src/types";

// Task 4.6 (native-pronunciation): ví dụ cụ thể cho TTS_Generator, bổ trợ các
// property test ở generate-audio.completeness/lifecycle. Không mạng, không đĩa:
// fs trong bộ nhớ + TtsClient giả ghi lại từng lần gọi.

const OUT_DIR = "/public/audio";
const MANIFEST_PATH = "/public/audio/manifest.json";
const QUESTIONS_PATH = "/src/data/questions.json";

function createMemFs(questions: Question[]) {
  const files = new Map<string, Buffer>();
  const texts = new Map<string, string>([[QUESTIONS_PATH, JSON.stringify(questions)]]);
  const fs: FsLike = {
    async readTextFile(path) {
      const t = texts.get(path);
      if (t === undefined) throw new Error(`ENOENT: ${path}`);
      return t;
    },
    async readManifest(path) {
      const raw = texts.get(path);
      return raw === undefined ? null : (JSON.parse(raw) as AudioManifest);
    },
    async listMp3Files(dir) {
      return [...files.keys()]
        .filter((p) => p.startsWith(dir + "/") && p.endsWith(".mp3"))
        .map((p) => p.slice(dir.length + 1));
    },
    async existsFile(path) {
      return files.has(path);
    },
    async writeFile(path, data) {
      files.set(path, data);
    },
    async writeTextFile(path, data) {
      texts.set(path, data);
    },
    async deleteFile(path) {
      files.delete(path);
    },
  };
  return { fs, files, texts };
}

function recordingTts(failOn: Set<string> = new Set()) {
  const calls: { text: string; opts: SynthesizeOptions }[] = [];
  const client: TtsClient = {
    async synthesize(text, opts) {
      calls.push({ text, opts });
      if (failOn.has(text)) throw new Error("quota exceeded");
      return Buffer.from(`mp3:${text}`);
    },
  };
  return { client, calls };
}

const spell = (id: string, answerEn: string): Question => ({
  id,
  kind: "spell-fill",
  topic: "animals",
  difficulty: 1,
  promptVi: "Điền chữ còn thiếu",
  explanationVi: "Đây là từ tiếng Anh.",
  answerEn,
  blankIndexes: [0],
});

const OPTS = {
  voice: DEFAULT_TTS_VOICE,
  ratePercent: DEFAULT_TTS_RATE_PERCENT,
  questionsPath: QUESTIONS_PATH,
  outDir: OUT_DIR,
  manifestPath: MANIFEST_PATH,
};

describe("generateAudio: ví dụ (task 4.6)", () => {
  it("ghi mỗi văn bản thành tệp <hash>.mp3 trong outDir (R2.2)", async () => {
    const { fs, files } = createMemFs([spell("s1", "cat")]);
    const { client } = recordingTts();
    await generateAudio({ ...OPTS, fs, ttsClient: client });

    const path = `${OUT_DIR}/${hashText("cat")}.mp3`;
    expect(files.has(path)).toBe(true);
    expect(files.get(path)!.toString()).toBe("mp3:cat");
    for (const p of files.keys()) expect(p).toMatch(/^\/public\/audio\/[0-9a-f]{16}\.mp3$/);
  });

  it("manifest.json có byText -> /audio/<hash>.mp3 và byHash {text, voice, rate} (R2.3)", async () => {
    const { fs, texts } = createMemFs([spell("s1", "  big   dog ")]);
    const { client } = recordingTts();
    await generateAudio({ ...OPTS, fs, ttsClient: client });

    const manifest = JSON.parse(texts.get(MANIFEST_PATH)!) as AudioManifest;
    const hash = hashText("big dog");
    expect(manifest.version).toBe(1);
    expect(manifest.byText["big dog"]).toBe(`/audio/${hash}.mp3`);
    expect(manifest.byHash[hash]).toEqual({
      text: "big dog",
      voice: DEFAULT_TTS_VOICE,
      rate: DEFAULT_TTS_RATE_PERCENT,
    });
    // Mọi câu động viên cũng có mục trong manifest.
    for (const enc of ENCOURAGEMENTS) expect(manifest.byText[enc]).toBeDefined();
  });

  it("giọng mặc định là giọng neural en-US/en-GB (R1.4)", () => {
    expect(DEFAULT_TTS_VOICE).toMatch(/^en-(US|GB)-\w+Neural$/);
    expect(loadTtsConfig({}).voice).toBe(DEFAULT_TTS_VOICE);
    expect(loadTtsConfig({ TTS_VOICE: "  " }).voice).toBe(DEFAULT_TTS_VOICE);
  });

  it("tốc độ luôn trong [80, 90] và đổi thành SSML rate âm (R1.5)", () => {
    expect(DEFAULT_TTS_RATE_PERCENT).toBeGreaterThanOrEqual(MIN_TTS_RATE_PERCENT);
    expect(DEFAULT_TTS_RATE_PERCENT).toBeLessThanOrEqual(MAX_TTS_RATE_PERCENT);
    expect(MIN_TTS_RATE_PERCENT).toBe(80);
    expect(MAX_TTS_RATE_PERCENT).toBe(90);
    expect(clampRatePercent(50)).toBe(80);
    expect(clampRatePercent(120)).toBe(90);
    expect(clampRatePercent(Number.NaN)).toBe(DEFAULT_TTS_RATE_PERCENT);
    expect(loadTtsConfig({ TTS_RATE: "200" }).ratePercent).toBe(90);
    expect(loadTtsConfig({ TTS_RATE: "abc" }).ratePercent).toBe(DEFAULT_TTS_RATE_PERCENT);
    expect(ssmlRate(85)).toBe("-15%");
    expect(ssmlRate(80)).toBe("-20%");
    expect(ssmlRate(90)).toBe("-10%");
  });

  it("từ đơn được gửi nguyên văn cho TTS đúng một lần, dù xuất hiện nhiều câu (R1.6)", async () => {
    const { fs } = createMemFs([spell("s1", "cat"), spell("s2", " cat "), spell("s3", "cat")]);
    const { client, calls } = recordingTts();
    await generateAudio({ ...OPTS, fs, ttsClient: client });

    const catCalls = calls.filter((c) => c.text.includes("cat"));
    expect(catCalls).toHaveLength(1);
    expect(catCalls[0].text).toBe("cat");
    expect(catCalls[0].opts).toEqual({
      voice: DEFAULT_TTS_VOICE,
      ratePercent: DEFAULT_TTS_RATE_PERCENT,
    });
  });

  it("mục lỗi được báo kèm đúng văn bản để CLI dừng build (R2.8)", async () => {
    const { fs, files, texts } = createMemFs([spell("s1", "cat"), spell("s2", "frog")]);
    const { client } = recordingTts(new Set(["frog"]));
    const report = await generateAudio({ ...OPTS, fs, ttsClient: client });

    expect(report.failed).toEqual([{ text: "frog", reason: "quota exceeded" }]);
    expect(report.missing).toEqual(["frog"]);
    expect(files.has(`${OUT_DIR}/${hashText("frog")}.mp3`)).toBe(false);
    // Văn bản tạo được vẫn có tệp; manifest không trỏ vào tệp thiếu.
    expect(files.has(`${OUT_DIR}/${hashText("cat")}.mp3`)).toBe(true);
    const manifest = JSON.parse(texts.get(MANIFEST_PATH)!) as AudioManifest;
    expect(manifest.byText.frog).toBeUndefined();
  });
});
