// CR-03: bảng nhãn âm nhỏ (src/lib/phonics/labels.ts) phải khớp dữ liệu Luyện âm
// (titleEn "Sound {x}" trong src/data/phonics.json) và danh sách bài.
import { describe, it, expect } from "vitest";
import phonicsJson from "@/data/phonics.json";
import { LESSONS } from "@/data";
import { PHONICS_LABELS, hasPhonicsSet, phonicsLabel } from "@/lib/phonics/labels";

const sets = phonicsJson as unknown as { lessonId: string; sound: string; titleEn: string }[];

describe("labels.ts khớp phonics.json", () => {
  it("cùng tập lessonId với phonics.json", () => {
    expect(Object.keys(PHONICS_LABELS).sort()).toEqual(sets.map((s) => s.lessonId).sort());
  });

  it("nhãn = phần sau 'Sound ' của titleEn, chữ thường, không gạch chéo", () => {
    for (const s of sets) {
      expect(s.titleEn).toBe(`Sound ${PHONICS_LABELS[s.lessonId]}`);
      expect(PHONICS_LABELS[s.lessonId]).toBe(PHONICS_LABELS[s.lessonId].toLowerCase());
      expect(PHONICS_LABELS[s.lessonId]).not.toContain("/");
    }
    expect(PHONICS_LABELS["lesson-05"]).toBe("qu");
  });

  it("phonicsLabel dùng bảng cho bài có bộ âm, Lesson.phonics cho bài không có", () => {
    for (const l of LESSONS) {
      if (hasPhonicsSet(l.id)) expect(phonicsLabel(l)).toBe(PHONICS_LABELS[l.id]);
      else expect(phonicsLabel(l)).toBe((l.phonics ?? "").trim().toLowerCase());
    }
    expect(phonicsLabel({ id: "lesson-99", phonics: " Sh " })).toBe("sh");
    expect(phonicsLabel({ id: "lesson-99" })).toBe("");
    expect(hasPhonicsSet("toString")).toBe(false);
  });
});
