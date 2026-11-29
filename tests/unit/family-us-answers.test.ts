// TD-03 (CT-1), duyệt 29/11/2026: câu điền gia đình nhận cả dạng Mỹ thân mật.
import { describe, it, expect } from "vitest";
import { getQuestion } from "@/data";
import { evaluate } from "@/lib/scoring";

const CASES = [
  { id: "f-160", formal: "mother", us: "mom" },
  { id: "f-161", formal: "father", us: "dad" },
  { id: "f-165", formal: "grandmother", us: "grandma" },
];

describe("câu điền gia đình: mom/dad/grandma", () => {
  for (const c of CASES) {
    it(`${c.id}: nhận "${c.formal}" và "${c.us}", đáp án hiển thị vẫn là "${c.formal}"`, () => {
      const q = getQuestion(c.id);
      expect(q?.kind).toBe("fill");
      if (q?.kind !== "fill") return;
      expect(q.acceptedAnswers[0]).toBe(c.formal);
      expect(evaluate(q, { kind: "fill", text: c.formal }).correct).toBe(true);
      expect(evaluate(q, { kind: "fill", text: ` ${c.us.toUpperCase()} ` }).correct).toBe(true);
      expect(q.explanationVi).toContain(`“${c.formal}”`);
    });
  }
});
