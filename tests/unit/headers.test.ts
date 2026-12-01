import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Task 9.3 (native-pronunciation, R5.3): public/_headers (Cloudflare Pages)
// phải có khối /audio/* với Cache-Control max-age >= 7 ngày.

/** Tách _headers thành các khối: dòng không thụt lề là đường dẫn, dòng thụt lề là header. */
function parseHeaders(text: string): Map<string, Record<string, string>> {
  const blocks = new Map<string, Record<string, string>>();
  let current: Record<string, string> | null = null;
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === "" || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      current = {};
      blocks.set(line.trim(), current);
      continue;
    }
    if (!current) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    current[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
  }
  return blocks;
}

describe("public/_headers: cache cho audio (task 9.3, R5.3)", () => {
  const blocks = parseHeaders(
    readFileSync(join(process.cwd(), "public", "_headers"), "utf8")
  );

  it("có khối /audio/* với max-age >= 604800", () => {
    const audio = blocks.get("/audio/*");
    expect(audio, "thiếu khối /audio/*").toBeDefined();
    const cacheControl = audio!["cache-control"];
    expect(cacheControl).toBeDefined();
    const m = /max-age=(\d+)/.exec(cacheControl);
    expect(m, cacheControl).not.toBeNull();
    expect(Number(m![1])).toBeGreaterThanOrEqual(604800);
    expect(cacheControl).toMatch(/\bpublic\b/);
  });
});
