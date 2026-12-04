// T-9 (REQ-4, REQ-12; MG-01): quét mã Luyện âm.
// - Không dùng thẳng Web Speech, không import speak từ speech.ts: mọi tiếng đi qua playText.
// - Không nhận diện giọng nói (SpeechRecognition).
// - Không URL http(s) ngoài; <img> chỉ src cục bộ '/illustrations/'.
import { describe, it, expect } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const DIRS = ["src/components/phonics", "src/lib/phonics", "src/app/sounds"].filter((d) =>
  existsSync(join(ROOT, d))
);

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(name)) out.push(p);
  }
  return out;
}

const FILES = DIRS.flatMap((d) => walk(join(ROOT, d)));
const read = (p: string) => readFileSync(p, "utf8");
const rel = (p: string) => relative(ROOT, p);

function importsOf(code: string): { names: string; from: string }[] {
  const out: { names: string; from: string }[] = [];
  const re = /(?:import|export)\s+([\s\S]*?)\s+from\s+["']([^"']+)["']/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code))) out.push({ names: m[1], from: m[2] });
  const dyn = /import\(\s*["']([^"']+)["']\s*\)/g;
  while ((m = dyn.exec(code))) out.push({ names: "*", from: m[1] });
  const req = /require\(\s*["']([^"']+)["']\s*\)/g;
  while ((m = req.exec(code))) out.push({ names: "*", from: m[1] });
  return out;
}

const isSpeechModule = (from: string) =>
  /(^|\/)speech(\.ts)?$/.test(from) && (from.startsWith("@/lib/") || from.startsWith("."));

describe("MG-01: Luyện âm không gọi thẳng Web Speech", () => {
  it("có file để quét (gồm PhonicsClient, usePhonicsAudio, spoken.ts)", () => {
    const names = FILES.map(rel);
    expect(names).toContain("src/components/phonics/PhonicsClient.tsx");
    expect(names).toContain("src/components/phonics/usePhonicsAudio.ts");
    expect(names).toContain("src/lib/phonics/spoken.ts");
  });

  it("không file nào chứa 'speechSynthesis' hoặc SpeechSynthesisUtterance", () => {
    const bad = FILES.filter((f) => /speechSynthesis|SpeechSynthesisUtterance/.test(read(f))).map(rel);
    expect(bad).toEqual([]);
  });

  it("không SpeechRecognition / webkitSpeechRecognition", () => {
    const bad = FILES.filter((f) => /SpeechRecognition/.test(read(f))).map(rel);
    expect(bad).toEqual([]);
  });

  it("không import speak từ speech.ts (cũng không import * / default)", () => {
    const bad: string[] = [];
    for (const f of FILES) {
      for (const imp of importsOf(read(f))) {
        if (!isSpeechModule(imp.from)) continue;
        const names = imp.names;
        const importsSpeak = /\{[^}]*\bspeak\b(?!\w)[^}]*\}/.test(names);
        const namespace = /\*/.test(names) || /^[A-Za-z_$][\w$]*\s*(,|$)/.test(names.trim());
        if (importsSpeak || namespace) bad.push(`${rel(f)}: ${names} from ${imp.from}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("không gọi speak( trực tiếp", () => {
    const bad = FILES.filter((f) => /(?<![\w.$])speak\s*\(/.test(read(f))).map(rel);
    expect(bad).toEqual([]);
  });

  it("usePhonicsAudio phát qua playText của @/lib/audio", () => {
    const code = read(join(ROOT, "src/components/phonics/usePhonicsAudio.ts"));
    expect(importsOf(code).some((i) => i.from === "@/lib/audio" && /\bplayText\b/.test(i.names))).toBe(true);
    expect(code).toMatch(/playText\(\s*env\s*,/);
  });
});

describe("Không tài nguyên ngoài", () => {
  it("không có URL http(s) (trừ namespace SVG của W3C)", () => {
    const bad: string[] = [];
    for (const f of FILES) {
      const urls = read(f).match(/https?:\/\/[^\s"'`)<>]+/g) ?? [];
      for (const u of urls) {
        if (/^https?:\/\/www\.w3\.org\/(2000\/svg|1999\/xlink)/.test(u)) continue;
        bad.push(`${rel(f)}: ${u}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("<img>/<image>/<source>: không src ngoài; src chuỗi cố định phải là '/illustrations/'", () => {
    const bad: string[] = [];
    for (const f of FILES) {
      const tags = read(f).match(/<(img|image|source|Image)\b[^>]*>/g) ?? [];
      for (const t of tags) {
        if (/\b(src|href|xlinkHref|srcSet)\s*=\s*\{?\s*["'`](https?:)?\/\//.test(t)) bad.push(`${rel(f)}: ${t}`);
        const lit = t.match(/\b(?:src|href|srcSet)\s*=\s*\{?\s*["'`]([^"'`]*)["'`]/);
        if (lit && !lit[1].startsWith("/illustrations/")) bad.push(`${rel(f)}: ${t}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("không dùng next/image hoặc import file ảnh/âm thanh", () => {
    const bad = FILES.filter((f) =>
      /next\/image|from\s+["'][^"']+\.(svg|png|jpe?g|webp|avif|gif|mp3|wav|ogg)["']/.test(read(f))
    ).map(rel);
    expect(bad).toEqual([]);
  });
});
