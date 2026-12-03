// T-15 (REQ-14, REQ-17; MG-01): quét mã Góc chơi.
// - Không dùng thẳng Web Speech (`speechSynthesis`), không import `speak` từ speech.ts:
//   mọi tiếng đi qua playText (mp3 trước).
// - Không URL http(s) ngoài (không hotlink ảnh/âm thanh/script).
// - RaceKart là SVG nội tuyến; không <img> với src ngoài.
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const DIRS = ["src/components/games", "src/lib/games"];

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

/** Gom mọi câu import/export-from (kể cả nhiều dòng) và import() động. */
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

describe("MG-01: Góc chơi không gọi thẳng Web Speech", () => {
  it("có file để quét (thư mục tồn tại, gồm RaceKart và useGameAudio)", () => {
    const names = FILES.map(rel);
    expect(names.length).toBeGreaterThan(5);
    expect(names).toContain("src/components/games/RaceKart.tsx");
    expect(names).toContain("src/components/games/useGameAudio.ts");
  });

  it("không file nào chứa 'speechSynthesis' hoặc SpeechSynthesisUtterance", () => {
    const bad = FILES.filter((f) => /speechSynthesis|SpeechSynthesisUtterance/.test(read(f))).map(rel);
    expect(bad).toEqual([]);
  });

  it("không import speak từ speech.ts (cũng không import * / default từ speech)", () => {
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

  it("không gọi speak( trực tiếp (chỉ playText)", () => {
    const bad = FILES.filter((f) => /(?<![\w.$])speak\s*\(/.test(read(f))).map(rel);
    expect(bad).toEqual([]);
  });
});

describe("Không tài nguyên ngoài", () => {
  it("không có URL http(s) ngoài (trừ namespace SVG của W3C)", () => {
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

  it("không <img>/<image>/<source> với src/href ngoài (http, https, //)", () => {
    const bad: string[] = [];
    for (const f of FILES) {
      const code = read(f);
      const tags = code.match(/<(img|image|source|Image)\b[^>]*>/g) ?? [];
      for (const t of tags) {
        if (/\b(src|href|xlinkHref|srcSet)\s*=\s*\{?\s*["'`](https?:)?\/\//.test(t)) bad.push(`${rel(f)}: ${t}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("RaceKart là SVG nội tuyến: có <svg>, không <img>/<image>/<use href>, không import ảnh", () => {
    const code = read(join(ROOT, "src/components/games/RaceKart.tsx"));
    expect(code).toMatch(/<svg\b/);
    expect(code).not.toMatch(/<img\b/);
    expect(code).not.toMatch(/<image\b/);
    expect(code).not.toMatch(/<use\b[^>]*href/);
    expect(code).not.toMatch(/next\/image/);
    expect(code).not.toMatch(/from\s+["'][^"']+\.(svg|png|jpe?g|webp|avif|gif)["']/);
    expect(code).not.toMatch(/url\(/);
  });
});
