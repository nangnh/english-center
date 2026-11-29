// TD-01 (CT-05): văn bản tiếng Anh có lang="en"; văn bản lẫn chữ Việt kế thừa lang="vi".
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { enLang } from "@/lib/keyword";
import { FillRenderer } from "@/components/renderers/FillRenderer";
import { ListeningRenderer } from "@/components/renderers/ListeningRenderer";
import type { FillQuestion, ListeningChoiceQuestion } from "@/types";

describe("enLang", () => {
  it('trả "en" cho chuỗi thuần tiếng Anh', () => {
    expect(enLang("Look and choose.")).toBe("en");
    expect(enLang('Which picture shows "cat"?')).toBe("en");
  });
  it("trả undefined cho chuỗi rỗng, thiếu, hoặc lẫn chữ Việt", () => {
    expect(enLang(undefined)).toBeUndefined();
    expect(enLang(null)).toBeUndefined();
    expect(enLang("")).toBeUndefined();
    expect(enLang("chữ A → ___")).toBeUndefined();
  });
});

const base = { topic: "animals", difficulty: 1, explanationVi: "x" } as const;

describe("FillRenderer: lang của questionEn", () => {
  it('câu tiếng Anh có lang="en"', () => {
    const q: FillQuestion = {
      ...base,
      id: "f-en",
      kind: "fill",
      promptVi: "Điền từ",
      questionEn: "c _ t",
      acceptedAnswers: ["cat"],
    };
    render(<FillRenderer question={q} draft={undefined} onDraftChange={vi.fn()} locked={false} />);
    expect(screen.getByText("c _ t")).toHaveAttribute("lang", "en");
  });
  it("câu cũ lẫn chữ Việt không gắn lang", () => {
    const q: FillQuestion = {
      ...base,
      id: "f-vi",
      kind: "fill",
      promptVi: "Điền từ",
      questionEn: "táo → ___",
      acceptedAnswers: ["apple"],
    };
    render(<FillRenderer question={q} draft={undefined} onDraftChange={vi.fn()} locked={false} />);
    expect(screen.getByText("táo → ___")).not.toHaveAttribute("lang");
  });
});

describe("ListeningRenderer: lang ở bài đọc thay thế", () => {
  const q: ListeningChoiceQuestion = {
    ...base,
    id: "l-x",
    kind: "listening-choice",
    promptVi: "Nghe",
    speechTextEn: "cat",
    options: [
      { id: "o1", textEn: "mèo" },
      { id: "o2", textEn: "chó" },
    ],
    correctOptionId: "o1",
    readingFallback: { promptVi: "Đọc từ", questionEn: "cat" },
  };
  it('questionEn có lang="en", promptVi thì không', () => {
    render(
      <ListeningRenderer
        question={q}
        draft={undefined}
        onDraftChange={vi.fn()}
        locked={false}
        audioFallback
        onUseFallback={vi.fn()}
      />
    );
    expect(screen.getByText("cat")).toHaveAttribute("lang", "en");
    expect(screen.getByText("Đọc từ")).not.toHaveAttribute("lang");
  });
});
