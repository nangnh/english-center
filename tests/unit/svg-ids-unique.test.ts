// TD-25 (30/11/2026): mỗi SVG dùng id riêng cho <title>/<desc> (tên file làm tiền tố), để
// nếu sau này nhúng SVG nội tuyến thì hai tranh trên cùng màn không trùng id.
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const DIR = join(process.cwd(), "public/illustrations");
const files = readdirSync(DIR).filter((f) => f.endsWith(".svg"));

describe("SVG id không trùng giữa các file", () => {
  it("không còn id=\"t\"/id=\"d\" chung; aria-labelledby trỏ đúng id trong file", () => {
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const s = readFileSync(join(DIR, f), "utf8");
      expect(s, f).not.toMatch(/\bid="(t|d)"/);
      const m = s.match(/aria-labelledby="([^"]+)"/);
      if (m) for (const id of m[1].split(/\s+/)) expect(s, `${f} thiếu id ${id}`).toContain(`id="${id}"`);
    }
  });
  it("id của <title>/<desc> là duy nhất trên toàn bộ thư mục", () => {
    const seen = new Map<string, string>();
    for (const f of files) {
      const s = readFileSync(join(DIR, f), "utf8");
      for (const m of s.matchAll(/<(?:title|desc)[^>]*\bid="([^"]+)"/g)) {
        expect(seen.get(m[1]), `id ${m[1]} trùng giữa ${seen.get(m[1])} và ${f}`).toBeUndefined();
        seen.set(m[1], f);
      }
    }
  });
});
