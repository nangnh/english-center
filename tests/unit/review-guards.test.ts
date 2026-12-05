import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as labels from "@/lib/review/labels";
import { STORAGE_KEY, SCHEMA_VERSION } from "@/lib/storage";
import { QUESTIONS, ROUNDS } from "@/data";

const ROOT = process.cwd();
// Commit gốc của run daily-review (ghim SHA).
const BASE = "81f655a";

const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const files = (dir: string) =>
  readdirSync(join(ROOT, dir))
    .filter((f) => /\.(ts|tsx)$/.test(f))
    .map((f) => ({ path: `${dir}/${f}`, src: read(`${dir}/${f}`) }));

/** Bỏ chú thích để chỉ xét mã chạy thật. */
const stripComments = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1");

const LIB = files("src/lib/review");
const COMP = files("src/components/review");
const ALL = [...LIB, ...COMP];

function gitShow(path: string): string | null {
  try {
    return execFileSync("git", ["show", `${BASE}:${path}`], {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 50 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}
const gitOk = gitShow("package.json") !== null;

describe("review: quét mã nguồn", () => {
  it("có file để quét", () => {
    expect(LIB.length).toBeGreaterThan(5);
    expect(COMP.length).toBeGreaterThan(3);
  });

  it("không dùng speechSynthesis, không import speak", () => {
    for (const f of ALL) {
      const code = stripComments(f.src);
      expect(code, f.path).not.toMatch(/speechSynthesis/);
      expect(code, f.path).not.toMatch(/import[^;]*\bspeak\b[^;]*from/);
      expect(code, f.path).not.toMatch(/from\s+["'][^"']*\/speech["']/);
    }
  });

  it("không có URL http(s) ngoài", () => {
    for (const f of ALL) expect(stripComments(f.src), f.path).not.toMatch(/https?:\/\//);
  });

  it("src/lib/review không gọi Date.now / new Date() không tham số (chỉ nhận now qua tham số)", () => {
    for (const f of LIB) {
      const code = stripComments(f.src);
      expect(code, f.path).not.toMatch(/Date\.now\s*\(/);
      expect(code, f.path).not.toMatch(/new\s+Date\s*\(\s*\)/);
    }
  });

  it("không dùng toISOString cho ngày", () => {
    for (const f of ALL) expect(stripComments(f.src), f.path).not.toMatch(/toISOString/);
  });
});

// ---- C-12: cụm cấm, so khớp theo từ ----
const L = "\\p{L}\\p{N}";
function phraseRegex(p: string): RegExp {
  const esc = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![${L}])${esc}(?![${L}])`, "iu");
}
const forbidden = (text: string): string[] => [
  ...labels.FORBIDDEN_PHRASES.filter((p) => phraseRegex(p).test(text)),
  ...labels.FORBIDDEN_PATTERNS.filter((r) => r.test(text)).map(String),
];

/** Mọi chuỗi trong labels: giá trị chuỗi/mảng, kết quả hàm với tham số mẫu, và literal trong mã. */
function allLabelStrings(): string[] {
  const out: string[] = [];
  const skip = new Set(["FORBIDDEN_PHRASES", "FORBIDDEN_PATTERNS"]);
  for (const [k, v] of Object.entries(labels)) {
    if (skip.has(k)) continue;
    if (typeof v === "string") out.push(v);
    else if (Array.isArray(v)) out.push(...v.filter((x): x is string => typeof x === "string"));
    else if (typeof v === "function") {
      for (const args of [[0], [1], [2], [7], [1, 5], ["abc", 3], ["2026-12-07"], ["2026-12-07", true], ["2026-12-07", false]]) {
        try {
          const r = (v as (...a: unknown[]) => unknown)(...args);
          if (typeof r === "string" && !r.includes("undefined") && !r.includes("NaN")) out.push(r);
        } catch {
          /* tham số mẫu không hợp */
        }
      }
    }
  }
  const src = stripComments(read("src/lib/review/labels.ts"));
  const cut = src.indexOf("export const FORBIDDEN_PHRASES");
  const body = cut >= 0 ? src.slice(0, cut) : src;
  for (const m of body.matchAll(/"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) out.push(m[1] ?? m[2]);
  return out;
}

/** Chữ hiển thị trong component: literal chuỗi và text JSX. */
function componentTexts(src: string): string[] {
  const code = stripComments(src);
  const out: string[] = [];
  for (const m of code.matchAll(/"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) out.push(m[1] ?? m[2]);
  for (const m of code.matchAll(/>([^<>{}]+)</g)) out.push(m[1]);
  return out.map((s) => s.trim()).filter(Boolean);
}

describe("review: cụm cấm C-12 (so khớp theo từ)", () => {
  it("danh sách cấm đủ và bộ so khớp hoạt động theo từ", () => {
    expect(labels.FORBIDDEN_PHRASES.length).toBeGreaterThanOrEqual(12);
    expect(forbidden("Bé bị mất chuỗi rồi")).toContain("mất chuỗi");
    expect(forbidden("Chỉ còn 2 ngày")).toHaveLength(1);
    expect(forbidden("Chỉ còn 3 phút")).toHaveLength(1);
    expect(forbidden("Chỉ còn 5 giây")).toHaveLength(1);
    // theo từ: "tệp", "kém" trong từ khác không bị bắt nhầm
    expect(forbidden("Tệp học")).toHaveLength(0);
    expect(forbidden("phạt")).toContain("phạt");
    expect(forbidden("trạng thái phát âm")).toHaveLength(0);
  });

  it("FORBIDDEN_PATTERNS bắt cả 'giờ' (\\b của JS không hiểu chữ có dấu)", () => {
    expect(forbidden("Chỉ còn 3 giờ nữa")).toHaveLength(1);
  });

  it("labels.ts không chứa cụm cấm", () => {
    const strings = allLabelStrings();
    expect(strings.length).toBeGreaterThan(30);
    for (const s of strings) expect(forbidden(s), s).toEqual([]);
  });

  it("text render của component review không chứa cụm cấm", () => {
    for (const f of COMP) for (const s of componentTexts(f.src)) expect(forbidden(s), `${f.path}: ${s}`).toEqual([]);
  });
});

describe("review: dữ liệu học không đổi", () => {
  const dataFiles = readdirSync(join(ROOT, "src/data")).filter((f) => f.endsWith(".json"));
  const canon = (raw: string) => JSON.stringify(JSON.parse(raw));

  it("có file dữ liệu để so", () => {
    expect(dataFiles.length).toBeGreaterThanOrEqual(9);
  });

  for (const f of dataFiles) {
    it.skipIf(!gitOk)(`src/data/${f} giống commit gốc ${BASE}`, () => {
      const base = gitShow(`src/data/${f}`);
      expect(base, `thiếu ${f} ở ${BASE}`).not.toBeNull();
      expect(canon(read(`src/data/${f}`))).toBe(canon(base as string));
    });
  }

  it.skipIf(!gitOk)(`không có file dữ liệu mới so với ${BASE}`, () => {
    const listed = execFileSync("git", ["ls-tree", "--name-only", `${BASE}:src/data`], { cwd: ROOT, encoding: "utf8" })
      .split("\n")
      .filter((f) => f.endsWith(".json"))
      .sort();
    expect(dataFiles.sort()).toEqual(listed);
  });

  it.skipIf(!gitOk)("public/audio/manifest.json không đổi", () => {
    const base = gitShow("public/audio/manifest.json");
    expect(base).not.toBeNull();
    expect(canon(read("public/audio/manifest.json"))).toBe(canon(base as string));
  });

  it("ngân hàng câu/vòng không chứa dữ liệu review", () => {
    const blob = JSON.stringify([QUESTIONS, ROUNDS]);
    for (const k of ["wrongCount", "lastWrongDay", "correctDays", "studyDays", "english-garden:review", "firstWrongAtMs"])
      expect(blob, k).not.toContain(k);
  });
});

describe("review: lưu trữ tiến bộ không đổi", () => {
  it("STORAGE_KEY và SCHEMA_VERSION giữ nguyên", () => {
    expect(STORAGE_KEY).toBe("english-garden:progress:v1");
    expect(SCHEMA_VERSION).toBe(1);
  });
  it("storage.ts không nhắc khóa review (khóa riêng)", () => {
    expect(stripComments(read("src/lib/storage.ts"))).not.toMatch(/review:v1/);
  });
});

describe("review: tiếng Việt đủ dấu", () => {
  const BAD = [
    "On tap", "Hom nay", "on tap", "hom nay", "ngay lien tiep", "Chuoi ngay", "So on tap", "Ve trang chu",
    "Hoc Bai", "cau can on", "Gioi lam", "da hoc", "chua hoc", "Chu nhat", "Thu Hai", "xong roi", "Be on",
  ];
  it("labels.ts không có từ không dấu phổ biến", () => {
    const strings = allLabelStrings();
    for (const s of strings) for (const b of BAD) expect(s, `${b} trong "${s}"`).not.toContain(b);
  });
  it("chuỗi tiếng Việt có chữ cái thì có ít nhất một ký tự có dấu (trừ chuỗi viết tắt)", () => {
    const strings = allLabelStrings().filter((s) => /[A-Za-z]{4,}/.test(s) && !/^[\s\S]*https?:/.test(s));
    const withVi = strings.filter((s) => /[^\x00-\x7F]/.test(s));
    expect(withVi.length).toBeGreaterThan(20);
    for (const s of strings) {
      // chuỗi mẫu route (/play/?round=…) và mã không phải câu chữ
      if (/^[@/]|^lesson-|^[A-Za-z0-9\-/?=${}]+$/.test(s)) continue;
      expect(s, s).toMatch(/[\u00C0-\u1EF9]|^[A-Z0-9]{1,3}$/i);
    }
  });
});
