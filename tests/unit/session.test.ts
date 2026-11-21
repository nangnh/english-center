import { describe, it, expect } from "vitest";
import {
  resolvePlayParam,
  pickQuick,
  nextRoundIdOf,
} from "@/lib/session";
import { pickQuickMixed } from "@/lib/quickPick";
import { getQuestion } from "@/data";
import { TOPICS } from "@/types";

describe("session resolver", () => {
  it("giải mã vòng hợp lệ", () => {
    const r = resolvePlayParam("round-1");
    expect(r?.mode).toBe("round");
    expect(r?.roundId).toBe("round-1");
    expect(r?.questionIds.length).toBe(20);
  });

  it("giải mã luyện nhanh theo chủ đề: 5 câu", () => {
    const r = resolvePlayParam("quick-animals");
    expect(r?.mode).toBe("quick");
    expect(r?.topic).toBe("animals");
    expect(r?.questionIds.length).toBe(5);
  });

  it("param sai trả null", () => {
    expect(resolvePlayParam("khong-ton-tai")).toBeNull();
    expect(resolvePlayParam("quick-khong-co")).toBeNull();
  });

  it("pickQuick ổn định với cùng seed", () => {
    const ids = ["a", "b", "c", "d", "e", "f", "g"];
    const first = pickQuick(ids, 5, "quick-animals");
    const second = pickQuick(ids, 5, "quick-animals");
    expect(first).toEqual(second);
    expect(first.length).toBe(5);
  });

  it("luyện nhanh trộn dạng câu: mọi chủ đề có ≥3 dạng trong 5 câu, không lặp", () => {
    for (const topic of TOPICS) {
      const r = resolvePlayParam(`quick-${topic}`)!;
      const ids = r.questionIds;
      expect(new Set(ids).size).toBe(5);
      const kinds = new Set(ids.map((id) => getQuestion(id)!.kind));
      expect(kinds.size, topic).toBeGreaterThanOrEqual(3);
      // Ổn định với cùng chủ đề.
      expect(resolvePlayParam(`quick-${topic}`)!.questionIds).toEqual(ids);
    }
  });

  it("pickQuickMixed: pool ≤ n trả nguyên pool; thiếu dạng vẫn đủ n câu", () => {
    const pool = [
      { id: "a", kind: "fill" as const },
      { id: "b", kind: "fill" as const },
      { id: "c", kind: "fill" as const },
      { id: "d", kind: "choice" as const },
      { id: "e", kind: "fill" as const },
      { id: "f", kind: "fill" as const },
    ];
    const out = pickQuickMixed(pool, 5, "seed");
    expect(out.length).toBe(5);
    expect(new Set(out).size).toBe(5);
    expect(out).toContain("d");
    expect(pickQuickMixed(pool.slice(0, 3), 5, "x")).toEqual(["a", "b", "c"]);
  });

  it("nextRoundIdOf trả vòng kế, vòng cuối trả undefined", () => {
    expect(nextRoundIdOf("round-1")).toBe("round-2");
    expect(nextRoundIdOf("round-8")).toBeUndefined();
  });
});
