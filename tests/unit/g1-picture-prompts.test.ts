import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { QUESTIONS } from "@/data";
import { withApprovedAnswers } from "./approved-content-changes";

const ROOT = process.cwd();
// Commit ngay trước G1. So với HEAD sẽ vô nghĩa sau khi G1 được commit/merge (HEAD đã chứa dữ liệu mới).
const BASE = "f2c1782b13cc57e1b664161f03513e4a16af639d";

function gitShow(path: string): string | null {
  try {
    return execFileSync("git", ["show", `${BASE}:${path}`], {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}

type Q = Record<string, unknown> & { id: string; kind: string; topic: string };

const headQuestionsRaw = gitShow("src/data/questions.json");
const headRoundsRaw = gitShow("src/data/rounds.json");
const gitOk = headQuestionsRaw !== null && headRoundsRaw !== null;
const HEAD: Q[] = headQuestionsRaw ? (JSON.parse(headQuestionsRaw) as Q[]) : [];
const NOW = QUESTIONS as unknown as Q[];

interface Target {
  id: string;
  kind: "choice" | "fill";
  topic: "family" | "numbers";
  word: string;
  file: string;
  /** numbers: alt phải chứa chữ số. family: không dùng (alt không được nêu đáp án). */
  altHas?: string;
  digit?: string;
}

const FAMILY = ["mother", "father", "sister", "brother", "baby", "grandmother"];
const NUMS: [string, string][] = [
  ["one", "1"],
  ["two", "2"],
  ["three", "3"],
  ["four", "4"],
  ["five", "5"],
  ["ten", "10"],
  ["twenty", "20"],
];

const TARGETS: Target[] = [];
FAMILY.forEach((w, i) => {
  TARGETS.push({ id: `c-${154 + i}`, kind: "choice", topic: "family", word: w, file: `family-${w}.svg` });
  TARGETS.push({ id: `f-${160 + i}`, kind: "fill", topic: "family", word: w, file: `family-${w}.svg` });
});
NUMS.forEach(([w, d], i) => {
  TARGETS.push({ id: `c-${214 + i}`, kind: "choice", topic: "numbers", word: w, file: `number-${d}.svg`, altHas: d, digit: d });
  TARGETS.push({ id: `f-${221 + i}`, kind: "fill", topic: "numbers", word: w, file: `number-${d}.svg`, altHas: d, digit: d });
});
const TARGET_IDS = new Set(TARGETS.map((t) => t.id));
const ALPHABET_IDS = [
  ...[188, 189, 190, 191, 192, 193, 194].map((n) => `c-${n}`),
  ...[195, 196, 197, 198, 199, 200, 201].map((n) => `f-${n}`),
];
const byId = (list: Q[]) => new Map(list.map((q) => [q.id, q]));
const nowById = byId(NOW);
const headById = byId(HEAD);

describe("g1-picture-prompts: phạm vi", () => {
  it("có đúng 26 câu mục tiêu (12 family + 14 numbers)", () => {
    expect(TARGETS).toHaveLength(26);
    expect(TARGETS.filter((t) => t.topic === "family")).toHaveLength(12);
    expect(TARGETS.filter((t) => t.topic === "numbers")).toHaveLength(14);
  });
});

describe("REQ: 26 câu có tranh đề (promptImage)", () => {
  for (const t of TARGETS) {
    it(`${t.id} (${t.topic}/${t.word}) có promptImage đúng`, () => {
      const q = nowById.get(t.id) as (Q & { promptImage?: { asset: string; alt: string } }) | undefined;
      expect(q, `thiếu ${t.id}`).toBeDefined();
      expect(q!.kind).toBe(t.kind);
      expect(q!.topic).toBe(t.topic);
      const img = q!.promptImage;
      expect(img, `${t.id} thiếu promptImage`).toBeDefined();
      expect(img!.asset.startsWith("/illustrations/")).toBe(true);
      expect(img!.asset).toBe(`/illustrations/${t.file}`);
      expect(existsSync(join(ROOT, "public", img!.asset))).toBe(true);
      expect(img!.alt.trim().length).toBeGreaterThan(0);
      // eslint-disable-next-line no-control-regex
      expect(/^[\x20-\x7e]+$/.test(img!.alt), `alt không phải ASCII: ${img!.alt}`).toBe(true);
      if (t.altHas) expect(img!.alt.toLowerCase()).toContain(t.altHas);
      if (t.topic === "family") {
        // CR-1: alt mô tả hình, không đọc ra đáp án cho trình đọc màn hình.
        const words = img!.alt.toLowerCase().split(/[^a-z]+/);
        for (const w of [...FAMILY, "mom", "dad", "grandma"]) {
          expect(words, `${t.id}: alt "${img!.alt}" lộ đáp án "${w}"`).not.toContain(w);
        }
      }
    });
  }
});

describe("alphabet không có promptImage", () => {
  it("14 câu alphabet tồn tại và không có promptImage", () => {
    for (const id of ALPHABET_IDS) {
      const q = nowById.get(id);
      expect(q, `thiếu ${id}`).toBeDefined();
      expect(q!.topic).toBe("alphabet");
      expect(q).not.toHaveProperty("promptImage");
    }
  });
});

describe.skipIf(!gitOk)("so sánh với HEAD", () => {
  it("số câu 253, thứ tự id không đổi", () => {
    expect(HEAD).toHaveLength(253);
    expect(NOW).toHaveLength(253);
    expect(NOW.map((q) => q.id)).toEqual(HEAD.map((q) => q.id));
  });

  it("rounds.json bằng HEAD (so chuỗi JSON)", () => {
    const now = readFileSync(join(ROOT, "src/data/rounds.json"), "utf8");
    expect(JSON.stringify(JSON.parse(now))).toBe(JSON.stringify(JSON.parse(headRoundsRaw!)));
  });

  it("alphabet (14 id) và mọi câu ngoài 26 id không đổi so với HEAD", () => {
    // Đổi alt đã được người dùng duyệt (commit dfd5ce1: thay hình bằng Noto Emoji).
    // Chỉ đúng các chuỗi alt này được phép khác BASE; mọi thay đổi khác vẫn bị bắt.
    const APPROVED_ALT: Record<string, string> = {
      "Con vịt màu vàng": "Con vịt đầu xanh",
      "Con cá màu cam": "Con cá màu xanh",
      "Một hộp sữa": "Một cốc sữa",
      "Một cây thước kẻ vàng": "Một cây thước kẻ",
      // Người dùng duyệt 28/11/2026: khớp <desc> của family-sister.svg.
      "A girl with two buns and pink bows": "A girl with two pigtails and pink bows",
    };
    const withApprovedAlt = (q: Q): string =>
      JSON.stringify(q, (k, v) => (k === "alt" && typeof v === "string" ? (APPROVED_ALT[v] ?? v) : v));
    const changed: string[] = [];
    for (const h of HEAD) {
      if (TARGET_IDS.has(h.id)) continue;
      if (JSON.stringify(nowById.get(h.id)) !== withApprovedAlt(h)) changed.push(h.id);
    }
    expect(changed).toEqual([]);
    for (const id of ALPHABET_IDS) {
      expect(nowById.get(id)).toEqual(headById.get(id));
    }
  });

  it("26 câu: chỉ promptImage, promptVi, questionEn được đổi", () => {
    const MUTABLE = new Set(["promptImage", "promptVi", "questionEn"]);
    for (const t of TARGETS) {
      const now = nowById.get(t.id)!;
      expect(headById.get(t.id), `HEAD thiếu ${t.id}`).toBeDefined();
      // Đáp án đã duyệt thêm sau BASE (TD-03, 29/11/2026).
      const head = withApprovedAnswers(headById.get(t.id)!);
      const keys = new Set([...Object.keys(now), ...Object.keys(head)]);
      for (const k of keys) {
        if (MUTABLE.has(k)) continue;
        expect(now[k], `${t.id}.${k} bị đổi`).toEqual(head[k]);
      }
      // các trường bất biến phải có mặt
      for (const k of ["id", "kind", "topic", "difficulty", "explanationVi"]) {
        expect(now[k], `${t.id}.${k}`).toEqual(head[k]);
      }
      if (t.kind === "choice") {
        expect(now.options).toEqual(head.options);
        expect(now.correctOptionId).toEqual(head.correctOptionId);
      } else {
        expect(now.acceptedAnswers).toEqual(head.acceptedAnswers);
      }
    }
  });
});

describe("đề không lộ đáp án", () => {
  const wordRe = (w: string) => new RegExp(`(^|[^a-z])${w}([^a-z]|$)`, "i");
  for (const t of TARGETS) {
    it(`${t.id}: promptVi/questionEn không chứa từ đích`, () => {
      const q = nowById.get(t.id)!;
      const promptVi = q.promptVi as string;
      const questionEn = q.questionEn as string;
      for (const text of [promptVi, questionEn]) {
        expect(typeof text).toBe("string");
        for (const w of [...FAMILY, ...NUMS.map(([n]) => n)]) {
          expect(wordRe(w).test(text), `${t.id} lộ "${w}" trong "${text}"`).toBe(false);
        }
        if (t.digit) {
          expect(new RegExp(`(^|\\D)${t.digit}(\\D|$)`).test(text), `${t.id} lộ chữ số ${t.digit}`).toBe(false);
        }
      }
    });
    it(`${t.id}: dùng mẫu đề đã chốt`, () => {
      const q = nowById.get(t.id)!;
      expect(q.promptVi).toBe(
        t.kind === "choice" ? "Nhìn tranh, chọn từ tiếng Anh đúng." : "Điền từ tiếng Anh thích hợp với tranh.",
      );
      expect(q.questionEn).toBe(t.topic === "family" ? "Who is this?" : "What number is this?");
    });
  }
});

describe("SVG mới (family-*, number-*)", () => {
  const files = [...new Set(TARGETS.map((t) => t.file))];
  it("có 13 file SVG", () => {
    expect(files).toHaveLength(13);
  });
  for (const f of files) {
    it(`${f} hợp lệ và an toàn`, () => {
      const p = join(ROOT, "public/illustrations", f);
      expect(existsSync(p)).toBe(true);
      const src = readFileSync(p, "utf8");
      expect(src.trimStart().startsWith("<svg")).toBe(true);
      expect(src).toMatch(/<title[\s>]/);
      expect(src).toMatch(/<desc[\s>]/);
      expect(src).not.toMatch(/<script/i);
      expect(src).not.toMatch(/\son[a-z]+\s*=/i);
      expect(src).not.toMatch(/<foreignObject/i);
      expect(src).not.toMatch(/href\s*=/i);
      expect(src).not.toMatch(/url\(\s*['"]?https?:/i);
      const urls = src.match(/https?:\/\/[^\s"'<>)]+/g) ?? [];
      expect(urls.filter((u) => u !== "http://www.w3.org/2000/svg")).toEqual([]);
      const doc = new DOMParser().parseFromString(src, "image/svg+xml");
      expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
      expect(doc.documentElement.tagName).toBe("svg");
    });
  }
});

describe("fill: acceptedAnswers không có mạo từ", () => {
  const fills = TARGETS.filter((t) => t.kind === "fill");
  it("có 13 câu fill", () => {
    expect(fills).toHaveLength(13);
  });
  for (const t of fills) {
    it(`${t.id}: acceptedAnswers khớp từ đích, không bắt đầu bằng a/an`, () => {
      const q = nowById.get(t.id) as Q & { acceptedAnswers: string[] };
      expect(q.acceptedAnswers).toContain(t.word);
      for (const a of q.acceptedAnswers) {
        expect(/^(a|an)\s/i.test(a), `${t.id} có mạo từ: "${a}"`).toBe(false);
      }
    });
  }
});
