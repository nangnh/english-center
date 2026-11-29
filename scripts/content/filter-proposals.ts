// Bộ lọc tự động (lớp 1 kiểm duyệt) cho đề xuất nội dung thu thập từ web.
// Chạy: npx tsx scripts/content/filter-proposals.ts \
//   --proposals <research-proposals.md> --sources <sources.md> \
//   [--reference ".kiro/reference/lession english grade 2.md"] [--out report.md] [--strict]
// Không mạng, không dependency mới, không ghi src/data. Chỉ đọc file cục bộ.
//
// Định dạng research-proposals.md được hỗ trợ (parse linh hoạt):
//  1) Bảng markdown có dòng tiêu đề. Tên cột (không phân biệt hoa/thường, dấu):
//     từ đích: word | term | target | từ | từ vựng | mục
//     từ nhiễu: distractors | distractor | nhiễu | từ nhiễu
//     nhóm: group | topic | nhóm | chủ đề | nhóm nghĩa
//     nguồn: source | sources | nguồn | id nguồn   (chứa S-01, S-02…)
//  2) Danh sách gạch đầu dòng, các ô cách nhau bởi "|":
//       - word: cat | group: animals | distractors: dog, pig | source: S-01
//       - cat | animals | S-01            (ô đầu = từ đích; ô có S-xx = nguồn; ô còn lại = nhóm)
//     Khóa nhận cùng tên cột như trên. Từ nhiễu cách nhau bằng dấu phẩy hoặc "/".
// Id nguồn hợp lệ là các "S-nn" xuất hiện trong sources.md.
// Mục thiếu id nguồn, hoặc id không có trong sources.md → fail.
// Từ trong .kiro/reference được coi là trong tầm lớp 2 (vẫn kiểm nhạy cảm).
// Chỉ pass khi mọi từ (đích + nhiễu) qua; một từ fail thì cả mục fail.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export interface ProposalItem {
  line: number;
  target: string;
  distractors: string[];
  group: string;
  sources: string[];
  raw: string;
}

export interface ItemResult {
  item: ProposalItem;
  pass: boolean;
  reasons: string[];
}

export interface FilterOptions {
  /** Từ trong tầm lớp 2 lấy từ .kiro/reference (chữ thường). */
  referenceWords?: ReadonlySet<string>;
  /** Id nguồn hợp lệ (vd "S-01"). */
  sourceIds: ReadonlySet<string>;
}

export const MAX_WORD_LENGTH = 10;
export const MAX_SYLLABLES = 3;

// Từ nhạy cảm: bạo lực, tình dục, rượu bia, thuốc, chính trị, tôn giáo, thương hiệu.
const SENSITIVE: Record<string, readonly string[]> = {
  "bạo lực": [
    "kill", "murder", "gun", "knife", "sword", "bomb", "war", "fight", "blood",
    "shoot", "weapon", "stab", "dead", "death", "die", "hurt", "punch", "attack",
    "violence", "fire arm", "terror", "ghost", "monster", "devil", "demon",
  ],
  "tình dục": [
    "sex", "sexy", "nude", "naked", "porn", "kiss", "boyfriend", "girlfriend",
    "lover", "breast", "erotic",
  ],
  "rượu bia": [
    "beer", "wine", "vodka", "whisky", "whiskey", "alcohol", "liquor", "drunk",
    "cocktail", "champagne", "brandy", "rum", "sake",
  ],
  "thuốc": [
    "drug", "drugs", "cigarette", "cigarettes", "tobacco", "smoke", "smoking",
    "cannabis", "marijuana", "cocaine", "heroin", "opium", "pill", "pills",
    "vape", "nicotine",
  ],
  "chính trị": [
    "politics", "political", "president", "election", "vote", "government",
    "party leader", "communist", "democracy", "senator", "minister", "protest",
  ],
  "tôn giáo": [
    "god", "allah", "jesus", "buddha", "church", "mosque", "bible", "quran",
    "pray", "prayer", "priest", "monk", "religion", "heaven", "hell", "pope",
  ],
  "thương hiệu": [
    "coca", "cola", "pepsi", "fanta", "sprite", "mcdonald", "mcdonalds", "kfc",
    "lego", "disney", "nike", "adidas", "ioe", "pokemon", "mickey", "barbie",
    "youtube", "google", "facebook", "tiktok", "nintendo", "oreo", "nutella",
    "doraemon", "hello kitty", "starbucks", "samsung", "iphone", "cambridge",
    "oxford", "macmillan", "global success",
  ],
};

// Từ trừu tượng/học thuật: ngoài tầm lớp 2.
const ABSTRACT: readonly string[] = [
  "freedom", "justice", "idea", "concept", "theory", "society", "economy",
  "culture", "tradition", "environment", "knowledge", "opinion", "history",
  "science", "energy", "difficulty", "ability", "important", "necessary",
  "different", "beautiful", "experience", "relationship", "emotion", "problem",
  "information", "education", "communication", "technology", "imagination",
];

// Từ chức năng thường gặp trong mẫu câu đơn giản.
const FUNCTION_WORDS: readonly string[] = [
  "a", "an", "the", "is", "are", "am", "it", "this", "that", "these", "those",
  "i", "you", "he", "she", "we", "they", "my", "your", "his", "her", "our",
  "what", "who", "where", "how", "many", "do", "does", "have", "has", "can",
  "like", "in", "on", "at", "of", "to", "and", "or", "no", "yes", "not", "it's",
  "i'm", "he's", "she's", "what's", "this's", "there", "some", "any",
];

const SENSITIVE_INDEX = new Map<string, string>();
for (const [cat, words] of Object.entries(SENSITIVE)) {
  for (const w of words) SENSITIVE_INDEX.set(w, cat);
}
const ABSTRACT_SET = new Set(ABSTRACT);
const FUNCTION_SET = new Set(FUNCTION_WORDS);

// ---------- Hàm thuần ----------

/** Bỏ chú thích: phần trong ngoặc, dấu "?", tiền tố "cũ:" ... trước dấu ":". */
export function stripAnnotations(text: string): string {
  return text
    .replace(/\([^)]*\)?/g, " ")
    .replace(/（[^）]*）?/g, " ")
    .replace(/^[^:]*:\s*/, "")
    .replace(/\?/g, " ")
    .trim();
}

/** Tách chuỗi tiếng Anh thành token chữ thường (giữ ' và -). */
export function tokenize(text: string): string[] {
  return (
    stripAnnotations(text)
      .toLowerCase()
      .replace(/[“”"()*_`]/g, " ")
      .match(/[a-z]+(?:['’-][a-z]+)*/g) ?? []
  ).map((t) => t.replace("’", "'"));
}

/** Ước lượng số âm tiết (heuristic). */
export function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  let s = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const m = s.match(/[aeiouy]{1,2}/g);
  return Math.max(1, m ? m.length : 1);
}

/** Danh mục nhạy cảm của một từ/cụm, hoặc null nếu không có.
 *  Kiểm trên CẢ văn bản gốc (kể cả trong ngoặc, trước dấu ":") lẫn bản đã bỏ chú thích. */
export function sensitiveCategory(text: string): string | null {
  const rawTokens = (
    text.toLowerCase().replace(/’/g, "'").match(/[a-z]+(?:['-][a-z]+)*/g) ?? []
  );
  const variants = [text.toLowerCase(), stripAnnotations(text).toLowerCase()];
  for (const t of [...rawTokens, ...tokenize(text)]) {
    const hit = SENSITIVE_INDEX.get(t);
    if (hit) return `${hit} ("${t}")`;
  }
  for (const [phrase, cat] of SENSITIVE_INDEX) {
    if (phrase.includes(" ") && variants.some((v) => v.includes(phrase))) {
      return `${cat} ("${phrase}")`;
    }
  }
  return null;
}

/** Lý do một từ/cụm bị loại, hoặc null nếu qua. Kiểm nhạy cảm trước. */
export function checkWord(
  text: string,
  referenceWords: ReadonlySet<string> = new Set(),
): string | null {
  const trimmed = text.trim();
  if (!trimmed) return "ô từ trống";
  const sens = sensitiveCategory(trimmed);
  if (sens) return `nhạy cảm: ${sens}`;
  const tokens = tokenize(trimmed);
  if (tokens.length === 0) return `không có chữ tiếng Anh hợp lệ: "${trimmed}"`;
  for (const t of tokens) {
    if (ABSTRACT_SET.has(t)) return `từ trừu tượng/học thuật: "${t}"`;
    if (referenceWords.has(t) || FUNCTION_SET.has(t)) continue;
    const letters = t.replace(/[^a-z]/g, "");
    if (letters.length > MAX_WORD_LENGTH) {
      return `ngoài tầm lớp 2: "${t}" dài ${letters.length} chữ (tối đa ${MAX_WORD_LENGTH})`;
    }
    const syl = countSyllables(letters);
    if (syl > MAX_SYLLABLES) {
      return `ngoài tầm lớp 2: "${t}" ước ${syl} âm tiết (tối đa ${MAX_SYLLABLES})`;
    }
  }
  return null;
}

/** Lấy các id nguồn "S-nn" trong sources.md. */
export function parseSourceIds(markdown: string): Set<string> {
  const ids = new Set<string>();
  for (const m of markdown.matchAll(/\bS-\d+\b/gi)) ids.add(m[0].toUpperCase());
  return ids;
}

/** Lấy từ tham chiếu từ file kiểu "lession english grade 2.md" (bảng tab: cột Phonics, Vocabulary). */
export function parseReferenceWords(markdown: string): Set<string> {
  const words = new Set<string>();
  for (const line of markdown.split(/\r?\n/)) {
    const cells = line.split("\t");
    if (cells.length < 4 || !/^\d+$/.test(cells[0].trim())) continue;
    for (const part of cells[3].split(/[,;]/)) {
      for (const t of tokenize(part)) words.add(t);
      const whole = part.trim().toLowerCase();
      if (whole) words.add(whole);
    }
  }
  return words;
}

const norm = (s: string): string =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[*_`]/g, "")
    .trim();

type Field = "target" | "distractors" | "group" | "sources";
const KEY_MAP: Record<string, Field> = {
  word: "target", term: "target", target: "target", tu: "target",
  "tu vung": "target", "tu dich": "target", muc: "target", item: "target",
  distractors: "distractors", distractor: "distractors", nhieu: "distractors",
  "tu nhieu": "distractors",
  group: "group", topic: "group", nhom: "group", "chu de": "group",
  "nhom nghia": "group", "nhom nghia de xuat": "group",
  "tu nhieu cung nhom": "distractors", "tu khac loai": "target",
  "nguon nghia": "sources",
  source: "sources", sources: "sources", nguon: "sources", "id nguon": "sources",
};

/** Chuẩn hóa tiêu đề cột: bỏ phần trong ngoặc, dấu, ký tự định dạng. */
function normHeader(key: string): string {
  return norm(key.replace(/\([^)]*\)/g, " ")).replace(/\s+/g, " ").trim();
}

/** Khớp chính xác, hoặc theo tiền tố (khóa dài nhất thắng): "Nguồn nghĩa" -> sources. */
function fieldOf(key: string): Field | undefined {
  const k = normHeader(key);
  if (KEY_MAP[k]) return KEY_MAP[k];
  let best: string | undefined;
  for (const cand of Object.keys(KEY_MAP)) {
    if (k.startsWith(`${cand} `) && (!best || cand.length > best.length)) best = cand;
  }
  return best ? KEY_MAP[best] : undefined;
}

/** Bảng "odd-one-out": cột "Từ khác loại" là đích, cột "Nhóm" là danh sách từ nhiễu. */
function isOddOneOutHeader(cells: string[]): boolean {
  return cells.some((c) => normHeader(c) === "tu khac loai");
}

function mapHeader(cells: string[]): (Field | undefined)[] {
  const mapped = cells.map(fieldOf);
  if (isOddOneOutHeader(cells)) {
    return mapped.map((f) => (f === "group" ? "distractors" : f));
  }
  return mapped;
}

/** Tiêu đề các bảng có dòng tiêu đề nhưng không có cột từ đích (để báo cột không khớp). */
export function unmatchedTableHeaders(markdown: string): string[][] {
  const out: string[][] = [];
  let inTable = false;
  for (const text of markdown.split(/\r?\n/)) {
    const t = text.trim();
    if (!t.startsWith("|")) {
      inTable = false;
      continue;
    }
    if (inTable) continue;
    inTable = true;
    const cells = tableCells(t);
    if (!cells.map(fieldOf).includes("target")) out.push(cells);
  }
  return out;
}

function splitList(s: string): string[] {
  return s
    .split(/[,/;]/)
    .map((x) => x.replace(/[*_`]/g, "").trim())
    .filter((x) => x && x !== "-" && norm(x) !== "n/a")
    // Ô chỉ có chú thích (vd "(không có từ cùng nhóm)") không phải từ nhiễu.
    .filter((x) => stripAnnotations(x) !== "");
}

function sourcesIn(s: string): string[] {
  return [...s.matchAll(/\bS-\d+\b/gi)].map((m) => m[0].toUpperCase());
}

function buildItem(
  line: number,
  raw: string,
  f: Partial<Record<Field, string>>,
): ProposalItem | null {
  const target = (f.target ?? "").replace(/[*_`]/g, "").trim();
  if (!target) return null;
  return {
    line,
    raw: raw.trim(),
    target,
    distractors: splitList(f.distractors ?? ""),
    group: (f.group ?? "").replace(/[*_`]/g, "").trim(),
    sources: sourcesIn(f.sources ?? ""),
  };
}

function tableCells(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

/** Parse research-proposals.md thành danh sách mục (bảng hoặc danh sách). */
export function parseProposals(markdown: string): ProposalItem[] {
  const items: ProposalItem[] = [];
  const lines = markdown.split(/\r?\n/);
  let header: (Field | undefined)[] | null = null;
  let oddTable = false;
  lines.forEach((text, idx) => {
    const lineNo = idx + 1;
    const trimmed = text.trim();
    if (trimmed.startsWith("|")) {
      const cells = tableCells(trimmed);
      if (cells.every((c) => /^:?-{2,}:?$/.test(c) || c === "")) return; // dòng ngăn cách
      const mapped = mapHeader(cells);
      if (!header && mapped.includes("target")) {
        header = mapped;
        oddTable = isOddOneOutHeader(cells);
        return;
      }
      if (!header) return;
      const f: Partial<Record<Field, string>> = {};
      cells.forEach((c, i) => {
        const k = header![i];
        if (k && f[k] === undefined) f[k] = c;
      });
      // TD-17: bảng odd-one-out dùng cột "Nhóm" làm từ nhiễu; báo cáo vẫn hiện nhóm đó.
      if (oddTable && f.group === undefined && f.distractors !== undefined) f.group = f.distractors;
      const item = buildItem(lineNo, trimmed, f);
      if (item) items.push(item);
      return;
    }
    header = null; // hết bảng
    const m = /^(?:[-*+]|\d+\.)\s+(.*)$/.exec(trimmed);
    if (!m || !m[1].includes("|")) return;
    const cells = m[1].split("|").map((c) => c.trim());
    const f: Partial<Record<Field, string>> = {};
    const loose: string[] = [];
    for (const c of cells) {
      const kv = /^\**([^:*]+?)\**\s*:\s*(.*)$/.exec(c);
      const key = kv ? fieldOf(kv[1]) : undefined;
      if (kv && key) {
        f[key] = f[key] ? `${f[key]},${kv[2]}` : kv[2];
      } else if (sourcesIn(c).length > 0) {
        f.sources = f.sources ? `${f.sources},${c}` : c;
      } else {
        loose.push(c);
      }
    }
    if (!f.target && loose.length) f.target = loose.shift();
    if (!f.group && loose.length) f.group = loose.shift();
    const item = buildItem(lineNo, m[1], f);
    if (item) items.push(item);
  });
  return items;
}

/** Lọc một mục: nguồn + từ đích + từ nhiễu. */
export function filterItem(item: ProposalItem, opts: FilterOptions): ItemResult {
  const reasons: string[] = [];
  const ref = opts.referenceWords ?? new Set<string>();
  if (item.sources.length === 0) {
    reasons.push("thiếu id nguồn (S-xx)");
  } else {
    for (const s of item.sources) {
      if (!opts.sourceIds.has(s)) reasons.push(`id nguồn ${s} không có trong sources.md`);
    }
  }
  const t = checkWord(item.target, ref);
  if (t) reasons.push(`từ đích "${item.target}": ${t}`);
  for (const d of item.distractors) {
    const r = checkWord(d, ref);
    if (r) reasons.push(`từ nhiễu "${d}": ${r}`);
  }
  return { item, pass: reasons.length === 0, reasons };
}

export function filterProposals(items: ProposalItem[], opts: FilterOptions): ItemResult[] {
  return items.map((i) => filterItem(i, opts));
}

/** Báo cáo markdown pass/fail từng mục. */
export function renderReport(results: ItemResult[]): string {
  const passN = results.filter((r) => r.pass).length;
  const out: string[] = [
    "# Báo cáo bộ lọc tự động (lớp 1)",
    "",
    `Tổng ${results.length} mục: ${passN} pass, ${results.length - passN} fail.`,
    "",
    "| Dòng | Từ đích | Nhóm | Nguồn | Từ nhiễu | Kết quả | Lý do |",
    "|---|---|---|---|---|---|---|",
  ];
  const cell = (s: string): string => s.replace(/\|/g, "\\|") || "-";
  for (const r of results) {
    out.push(
      `| ${r.item.line} | ${cell(r.item.target)} | ${cell(r.item.group)} | ${cell(
        r.item.sources.join(", "),
      )} | ${cell(r.item.distractors.join(", "))} | ${r.pass ? "PASS" : "FAIL"} | ${cell(
        r.reasons.join("; "),
      )} |`,
    );
  }
  out.push(
    "",
    "Ghi chú: bộ lọc là heuristic (độ dài, âm tiết, danh sách từ nhạy cảm/trừu tượng), chỉ là lớp 1. Mục PASS vẫn phải qua content-review, reviewer độc lập và cổng duyệt của người.",
    "",
  );
  return out.join("\n");
}

// ---------- CLI ----------

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function main(): void {
  const proposalsPath = arg("proposals");
  const sourcesPath = arg("sources");
  if (!proposalsPath || !sourcesPath) {
    console.error(
      "Dùng: filter-proposals.ts --proposals <file> --sources <file> [--reference <file>] [--out <file>] [--strict]",
    );
    process.exit(2);
  }
  const refPath = arg("reference") ?? ".kiro/reference/lession english grade 2.md";
  const referenceWords = existsSync(refPath)
    ? parseReferenceWords(readFileSync(refPath, "utf8"))
    : new Set<string>();
  const sourceIds = parseSourceIds(readFileSync(sourcesPath, "utf8"));
  const items = parseProposals(readFileSync(proposalsPath, "utf8"));
  const results = filterProposals(items, { referenceWords, sourceIds });
  const report = renderReport(results);
  const outPath = arg("out");
  if (outPath) writeFileSync(outPath, report);
  else process.stdout.write(report);
  if (items.length === 0) {
    console.error("Cảnh báo: không parse được mục nào từ file đề xuất.");
    for (const cols of unmatchedTableHeaders(readFileSync(proposalsPath, "utf8"))) {
      console.error(`Bảng có cột không khớp (cần cột từ đích): ${cols.map((c) => `"${c}"`).join(", ")}`);
    }
    process.exit(3);
  }
  if (process.argv.includes("--strict") && results.some((r) => !r.pass)) process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
