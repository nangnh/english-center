import { describe, expect, it } from "vitest";
import {
  checkWord,
  countSyllables,
  filterItem,
  filterProposals,
  parseProposals,
  parseReferenceWords,
  parseSourceIds,
  sensitiveCategory,
  tokenize,
  unmatchedTableHeaders,
  type ProposalItem,
} from "../../scripts/content/filter-proposals";

const sourceIds = new Set(["S-01", "S-02"]);

function item(p: Partial<ProposalItem>): ProposalItem {
  return {
    line: 1,
    raw: "",
    target: "cat",
    distractors: [],
    group: "animals",
    sources: ["S-01"],
    ...p,
  };
}

describe("tokenize / countSyllables", () => {
  it("tách token chữ thường, giữ dấu nháy", () => {
    expect(tokenize('The "Cat" isn\'t big')).toEqual(["the", "cat", "isn't", "big"]);
  });
  it("bỏ chú thích: ngoặc, dấu ? và tiền tố 'cũ:'", () => {
    expect(tokenize("road? (không cùng nhóm)")).toEqual(["road"]);
    expect(tokenize("cũ: bread")).toEqual(["bread"]);
    expect(tokenize("cat (con mèo, không phải dog")).toEqual(["cat"]);
  });
  it("chú thích tiếng Việt không tạo mảnh chữ giả trong checkWord", () => {
    expect(checkWord("road? (không cùng nhóm)")).toBeNull();
    expect(checkWord("cũ: bread")).toBeNull();
  });
  it("đếm âm tiết hợp lý", () => {
    expect(countSyllables("cat")).toBe(1);
    expect(countSyllables("apple")).toBeGreaterThanOrEqual(2);
    expect(countSyllables("")).toBe(0);
  });
});

describe("sensitiveCategory", () => {
  it("chặn từ nhạy cảm theo nhóm", () => {
    expect(sensitiveCategory("gun")).toMatch(/bạo lực/);
    expect(sensitiveCategory("beer")).toMatch(/rượu bia/);
    expect(sensitiveCategory("church")).toMatch(/tôn giáo/);
    expect(sensitiveCategory("Pepsi")).toMatch(/thương hiệu/);
  });
  it("chặn cụm nhiều từ", () => {
    expect(sensitiveCategory("my Hello Kitty bag")).toMatch(/thương hiệu/);
  });
  it("từ bình thường trả null", () => {
    expect(sensitiveCategory("cat")).toBeNull();
  });
});

describe("checkWord", () => {
  it("từ hợp lệ lớp 2 qua", () => {
    for (const w of ["cat", "apple", "red", "pencil", "seven"]) {
      expect(checkWord(w)).toBeNull();
    }
  });
  it("từ nhạy cảm bị chặn", () => {
    expect(checkWord("knife")).toMatch(/nhạy cảm/);
  });
  it("nhạy cảm bị chặn dù nằm trong danh sách tham chiếu", () => {
    expect(checkWord("knife", new Set(["knife"]))).toMatch(/nhạy cảm/);
  });
  it("từ trừu tượng bị chặn", () => {
    expect(checkWord("freedom")).toMatch(/trừu tượng/);
  });
  it("từ quá dài bị chặn", () => {
    expect(checkWord("refrigerator")).toMatch(/ngoài tầm lớp 2/);
  });
  it("từ quá nhiều âm tiết bị chặn", () => {
    expect(checkWord("watermelon")).toMatch(/âm tiết/);
  });
  it("từ dài nhưng có trong tham chiếu thì qua", () => {
    expect(checkWord("refrigerator", new Set(["refrigerator"]))).toBeNull();
  });
  it("từ trừu tượng bị chặn kể cả khi có trong tham chiếu", () => {
    expect(checkWord("freedom", new Set(["freedom"]))).toMatch(/trừu tượng/);
  });
  it("ô trống hoặc không có chữ tiếng Anh bị chặn", () => {
    expect(checkWord("  ")).toMatch(/trống/);
    expect(checkWord("123")).toMatch(/không có chữ/);
  });
});

describe("CR-12: nhạy cảm nằm trong chú thích vẫn bị chặn", () => {
  const bad = ["cat (beer)", "beer: cat", "cat (gun", "(beer)"];
  for (const w of bad) {
    it(`checkWord("${w}") bị chặn vì nhạy cảm`, () => {
      expect(checkWord(w)).toMatch(/nhạy cảm/);
    });
    it(`"${w}" là từ đích fail nhạy cảm`, () => {
      const r = filterItem(item({ target: w }), { sourceIds });
      expect(r.pass).toBe(false);
      expect(r.reasons.join(" ")).toMatch(/nhạy cảm/);
    });
    it(`"${w}" là từ nhiễu fail nhạy cảm`, () => {
      const r = filterItem(item({ distractors: ["dog", w] }), { sourceIds });
      expect(r.pass).toBe(false);
      expect(r.reasons.join(" ")).toMatch(/nhạy cảm/);
    });
  }
});

describe("filterItem", () => {
  it("mục hợp lệ qua", () => {
    const r = filterItem(item({ target: "cat", distractors: ["dog", "pig"] }), { sourceIds });
    expect(r.pass).toBe(true);
    expect(r.reasons).toEqual([]);
  });
  it("từ nhạy cảm là từ nhiễu vẫn làm cả mục fail", () => {
    const r = filterItem(item({ target: "cat", distractors: ["dog", "gun"] }), { sourceIds });
    expect(r.pass).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/từ nhiễu "gun".*nhạy cảm/);
  });
  it("từ đích nhạy cảm fail", () => {
    const r = filterItem(item({ target: "beer" }), { sourceIds });
    expect(r.pass).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/từ đích "beer"/);
  });
  it("từ đích ngoài tầm lớp 2 fail", () => {
    const r = filterItem(item({ target: "refrigerator" }), { sourceIds });
    expect(r.pass).toBe(false);
  });
  it("từ nhiễu ngoài tầm lớp 2 fail", () => {
    const r = filterItem(item({ distractors: ["dog", "imagination"] }), { sourceIds });
    expect(r.pass).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/từ nhiễu "imagination"/);
  });
  it("thiếu nguồn fail", () => {
    const r = filterItem(item({ sources: [] }), { sourceIds });
    expect(r.pass).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/thiếu id nguồn/);
  });
  it("nguồn không có trong sources fail", () => {
    const r = filterItem(item({ sources: ["S-99"] }), { sourceIds });
    expect(r.pass).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/S-99.*không có trong sources/);
  });
  it("một nguồn đúng một nguồn sai vẫn fail", () => {
    const r = filterItem(item({ sources: ["S-01", "S-99"] }), { sourceIds });
    expect(r.pass).toBe(false);
  });
  it("filterProposals trả kết quả theo từng mục", () => {
    const res = filterProposals([item({}), item({ sources: [] })], { sourceIds });
    expect(res.map((r) => r.pass)).toEqual([true, false]);
  });
});

describe("parseSourceIds / parseReferenceWords", () => {
  it("lấy id nguồn, viết hoa", () => {
    const ids = parseSourceIds("| S-01 | a |\n| s-02 | b |\nS-1x");
    expect(ids.has("S-01")).toBe(true);
    expect(ids.has("S-02")).toBe(true);
    expect(ids.size).toBe(2);
  });
  it("lấy từ vựng từ bảng tham chiếu phân tách tab", () => {
    const md = "1\tUnit 1\tHello\tcat, dog; ice cream\n";
    const words = parseReferenceWords(md);
    expect(words.has("cat")).toBe(true);
    expect(words.has("dog")).toBe(true);
    expect(words.has("ice cream")).toBe(true);
  });
});

describe("parseProposals", () => {
  it("parse bảng markdown", () => {
    const md = [
      "# Đề xuất",
      "| Word | Group | Distractors | Source |",
      "|---|---|---|---|",
      "| cat | animals | dog, pig | S-01 |",
      "| red | colors | blue / green | S-02 |",
    ].join("\n");
    const items = parseProposals(md);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      target: "cat",
      group: "animals",
      distractors: ["dog", "pig"],
      sources: ["S-01"],
      line: 4,
    });
    expect(items[1].distractors).toEqual(["blue", "green"]);
  });
  it("nhận tên cột tiếng Việt có dấu", () => {
    const md = ["| Từ | Nhóm | Nhiễu | Nguồn |", "|---|---|---|---|", "| cat | animals | dog | S-01 |"].join(
      "\n",
    );
    const items = parseProposals(md);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ target: "cat", group: "animals", distractors: ["dog"] });
  });
  it("mục bảng thiếu nguồn có sources rỗng", () => {
    const md = ["| word | source |", "|---|---|", "| cat | |"].join("\n");
    const items = parseProposals(md);
    expect(items[0].sources).toEqual([]);
  });
  it("parse danh sách gạch đầu dòng có khóa", () => {
    const md = "- word: cat | group: animals | distractors: dog, pig | source: S-01";
    const [it0] = parseProposals(md);
    expect(it0).toMatchObject({
      target: "cat",
      group: "animals",
      distractors: ["dog", "pig"],
      sources: ["S-01"],
    });
  });
  it("parse danh sách ô thả: từ | nhóm | nguồn", () => {
    const [it0] = parseProposals("- cat | animals | S-01");
    expect(it0).toMatchObject({ target: "cat", group: "animals", sources: ["S-01"] });
  });
  it("bỏ qua văn bản thường", () => {
    expect(parseProposals("Chỉ là ghi chú\n\nkhông có bảng")).toEqual([]);
  });
  it("end-to-end: parse rồi lọc", () => {
    const md = [
      "| word | distractors | source |",
      "|---|---|---|",
      "| cat | dog, gun | S-01 |",
      "| pig | cow | S-01 |",
      "| hen | cow | |",
    ].join("\n");
    const res = filterProposals(parseProposals(md), { sourceIds });
    expect(res.map((r) => r.pass)).toEqual([false, true, false]);
  });
});

describe("parseProposals trên định dạng thật của research-proposals.md", () => {
  const tableA = [
    "| Unit | Từ (S-00) | Nhóm nghĩa đề xuất | Nguồn | Từ nhiễu cùng nhóm (đề xuất) | Ghi chú / nghi vấn |",
    "|---|---|---|---|---|---|",
    "| 1 | pasta | food | S-01 | pizza, popcorn; cũ: bread, rice | Nhiễu \"bread/rice\" cùng nhóm food, nên hợp lệ. |",
    "| 1 | popcorn | food (snack) | S-02 | pasta, pizza; cũ: apple, banana, egg | S-02 gọi là \"snack food\". |",
    "| 2 | kitten | animal (young cat) | S-06 | bird, dog, frog, duck, fish | **Nghi vấn**: không đặt cat. |",
  ].join("\n");
  const tableB = [
    "| # | Nhóm (3 từ) | Từ khác loại | Nguồn nghĩa | Gợi ý giải thích (EN, ≤1 câu) | Ghi chú |",
    "|---|---|---|---|---|---|",
    "| OO-01 | pasta, pizza, popcorn | cat | S-01, S-02, S-03 | \"Pasta, pizza and popcorn are food.\" | Dùng nhiễu cũ \"cat\". |",
    "| OO-02 | pasta, pizza, bread | kite | S-01, S-03 (+cũ: bread) | \"Pasta, pizza and bread are food.\" | Kite nghĩa đồ chơi. |",
    "| OO-09 | red, blue, yellow | bike | cũ colors | \"Red, blue and yellow are colors.\" | Nhóm colors cũ. |",
  ].join("\n");
  const md = `Tiêu đề\n\n${tableA}\n\nGhi chú giữa hai bảng\n\n${tableB}\n`;

  it("bảng A: đích ở cột 'Từ (S-00)', nhiễu, nhóm, nguồn", () => {
    const items = parseProposals(tableA);
    expect(items.map((i) => i.target)).toEqual(["pasta", "popcorn", "kitten"]);
    expect(items[0].group).toBe("food");
    expect(items[0].sources).toEqual(["S-01"]);
    expect(items[0].distractors).toEqual(["pizza", "popcorn", "cũ: bread", "rice"]);
    expect(items[2].distractors).toEqual(["bird", "dog", "frog", "duck", "fish"]);
  });
  it("bảng B: 'Từ khác loại' là đích, 'Nhóm (3 từ)' là nhiễu, 'Nguồn nghĩa' là nguồn", () => {
    const items = parseProposals(tableB);
    expect(items.map((i) => i.target)).toEqual(["cat", "kite", "bike"]);
    expect(items[0].distractors).toEqual(["pasta", "pizza", "popcorn"]);
    expect(items[0].sources).toEqual(["S-01", "S-02", "S-03"]);
    expect(items[2].sources).toEqual([]);
    // TD-17: cột "Nhóm" của báo cáo hiện 3 từ của nhóm thay vì "-".
    expect(items[0].group).toBe("pasta, pizza, popcorn");
    expect(parseProposals(tableA)[0].group).toBe("food");
  });
  it("cả hai bảng: parse đủ mục và lọc đúng (OO-09 thiếu nguồn)", () => {
    const items = parseProposals(md);
    expect(items).toHaveLength(6);
    const ids = new Set(["S-01", "S-02", "S-03", "S-06"]);
    const res = filterProposals(items, { sourceIds: ids });
    const failed = res.filter((r) => !r.pass);
    expect(failed).toHaveLength(1);
    expect(failed[0].item.target).toBe("bike");
    expect(failed[0].reasons.join(";")).toContain("thiếu id nguồn");
  });
  it("bảng thấy nhưng không khớp cột: báo tên cột", () => {
    const md2 = "| A | Cột lạ | Khác |\n|---|---|---|\n| 1 | x | y |";
    expect(parseProposals(md2)).toEqual([]);
    expect(unmatchedTableHeaders(md2)).toEqual([["A", "Cột lạ", "Khác"]]);
    expect(unmatchedTableHeaders(md)).toEqual([]);
  });
});
