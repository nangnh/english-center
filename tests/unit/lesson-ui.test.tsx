import { describe, it, expect, vi } from "vitest";
import { useState } from "react";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LessonsClient } from "@/components/LessonsClient";
import { WordCard } from "@/components/WordCard";
import { OddOneOutRenderer } from "@/components/renderers/OddOneOutRenderer";
import { LESSONS, LESSON_QUESTIONS, ODD_QUESTIONS } from "@/data";
import { ListeningRenderer } from "@/components/renderers/ListeningRenderer";
import { MatchingRenderer } from "@/components/renderers/MatchingRenderer";
import type { Answer, ListeningChoiceQuestion, MatchingQuestion, OddOneOutQuestion } from "@/types";

const state = vi.hoisted(() => ({ empty: false }));
vi.mock("@/data", async (orig) => {
  const actual = await orig<typeof import("@/data")>();
  return {
    ...actual,
    get LESSONS() {
      return state.empty ? [] : actual.LESSONS;
    },
  };
});

const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const odd = ODD_QUESTIONS[0] as OddOneOutQuestion;

describe("WordCard", () => {
  it("mọi từ của mọi bài hiển thị không có chữ tiếng Việt", () => {
    for (const l of LESSONS) {
      for (const w of l.words) {
        const { container } = render(<WordCard word={w} />);
        expect(VI.test(container.textContent ?? ""), w.en).toBe(false);
        expect(container.querySelector("img")?.getAttribute("alt")).toBe(w.alt);
        expect(VI.test(w.alt)).toBe(false);
        expect(screen.getByText(w.en)).toBeTruthy();
        cleanup();
      }
    }
  });
});

describe("LessonsClient", () => {
  it("danh sách bài rỗng không crash và hiện thông báo", () => {
    state.empty = true;
    render(<LessonsClient unitParam="" />);
    expect(screen.getByText(/Bài học sắp có/)).toBeTruthy();
    cleanup();
    render(<LessonsClient unitParam="99" />);
    expect(screen.getByRole("status")).toBeTruthy();
    state.empty = false;
  });
});

describe("OddOneOutRenderer bàn phím", () => {
  function setup() {
    const submitted: Answer[] = [];
    const Harness = () => {
      const [draft, setDraft] = useState<Answer | undefined>();
      return (
        <OddOneOutRenderer
          question={odd}
          draft={draft}
          locked={false}
          onDraftChange={(a) => {
            submitted.push(a);
            setDraft(a);
          }}
        />
      );
    };
    render(<Harness />);
    return submitted;
  }

  it("mũi tên di chuyển và chọn, đúng optionId", async () => {
    const user = userEvent.setup();
    const sent = setup();
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(odd.options.length);
    radios[0].focus();
    await user.keyboard("{ArrowDown}");
    const last = sent[sent.length - 1];
    expect(last.kind).toBe("odd-one-out");
    const id = (last as { optionId: string }).optionId;
    expect(odd.options.some((o) => o.id === id)).toBe(true);
    const checked = screen.getAllByRole("radio").filter((r) => r.getAttribute("aria-checked") === "true");
    expect(checked).toHaveLength(1);
    expect(document.activeElement).toBe(checked[0]);
  });

  it("Enter và Space chọn đúng ô đang focus", async () => {
    const user = userEvent.setup();
    const sent = setup();
    const radios = screen.getAllByRole("radio");
    for (const [i, key] of [
      [1, "{Enter}"],
      [2, " "],
    ] as const) {
      radios[i].focus();
      await user.keyboard(key);
      const text = radios[i].textContent ?? "";
      const opt = odd.options.find((o) => text.includes(o.textEn));
      expect(opt).toBeDefined();
      expect(sent[sent.length - 1]).toEqual({ kind: "odd-one-out", optionId: (opt as { id: string }).id });
    }
  });

  it("mỗi hàng radio có aria-label là từ tiếng Anh; ảnh trang trí không đọc lần hai", () => {
    const { container } = render(
      <OddOneOutRenderer question={odd} draft={undefined} locked={false} onDraftChange={() => {}} />
    );
    const rows = screen.getAllByRole("radio");
    expect(rows).toHaveLength(odd.options.length);
    for (const row of rows) {
      const word = odd.options.find((o) => o.textEn === row.getAttribute("aria-label"));
      expect(word).toBeDefined();
    }
    for (const img of Array.from(container.querySelectorAll("img"))) {
      expect(img).toHaveAttribute("alt", "");
      expect(img).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("khi locked, bàn phím không đổi đáp án", async () => {
    const user = userEvent.setup();
    const fn = vi.fn();
    render(<OddOneOutRenderer question={odd} draft={undefined} locked onDraftChange={fn} />);
    screen.getAllByRole("radio")[0].focus();
    await user.keyboard("{Enter}{ArrowDown}");
    expect(fn).not.toHaveBeenCalled();
  });
});

describe("MatchingRenderer nhãn cột phải", () => {
  const base = { id: "m-test", kind: "matching", topic: "lessons", difficulty: 1 };
  const props = { draft: undefined, onDraftChange: () => {}, locked: false, correct: false };

  it("có hình: aria-label Pictures, không chứa Việt", () => {
    const q = {
      ...base,
      pairs: [1, 2, 3].map((n) => ({
        id: `p${n}`,
        leftEn: `w${n}`,
        rightAsset: `/illustrations/w${n}.svg`,
        rightAlt: `Picture ${n}`,
      })),
    } as unknown as MatchingQuestion;
    const { container } = render(<MatchingRenderer question={q} {...props} />);
    expect(screen.getByRole("list", { name: "Pictures" })).toBeTruthy();
    expect(screen.getByText(/Bấm một từ, rồi bấm hình để nối/)).toBeTruthy();
    const labels = Array.from(container.querySelectorAll("[aria-label]")).map((e) =>
      e.getAttribute("aria-label")
    );
    expect(labels.some((l) => /Việt/.test(l ?? ""))).toBe(false);
  });

  it("câu cũ (rightVi) giữ nhãn Nghĩa tiếng Việt", () => {
    const q = {
      ...base,
      pairs: [1, 2, 3].map((n) => ({ id: `p${n}`, leftEn: `w${n}`, rightVi: `nghĩa ${n}` })),
    } as unknown as MatchingQuestion;
    render(<MatchingRenderer question={q} {...props} />);
    expect(screen.getByRole("list", { name: "Nghĩa tiếng Việt" })).toBeTruthy();
  });
});

describe("ListeningRenderer questionEn", () => {
  const base = LESSON_QUESTIONS.find((q) => q.id === "g-012") as ListeningChoiceQuestion;
  const renderIt = (q: ListeningChoiceQuestion, fallback = false) =>
    render(
      <ListeningRenderer
        question={q}
        draft={undefined}
        onDraftChange={() => {}}
        locked={false}
        audioFallback={fallback}
        onUseFallback={() => {}}
      />
    );

  it("hiển thị questionEn ở chế độ nghe bình thường", () => {
    expect(base.questionEn).toBe("Which letter does it start with?");
    renderIt(base);
    expect(screen.getByText("Which letter does it start with?")).toBeTruthy();
    cleanup();
  });

  it("không hiện questionEn khi câu không có questionEn", () => {
    const { questionEn: _omit, ...rest } = base;
    void _omit;
    const { container } = renderIt(rest as ListeningChoiceQuestion);
    expect(container.textContent).not.toContain("Which letter");
    cleanup();
  });

  it("DA-010: câu bài học dùng legend tiếng Anh, câu cũ giữ chữ cũ", () => {
    renderIt(base);
    expect(screen.getByText("Choose the right answer:")).toBeTruthy();
    expect(screen.queryByText(/nghĩa tiếng Việt/)).toBeNull();
    cleanup();
    const { lessonId: _l, promptEn: _p, ...legacy } = base;
    void _l;
    void _p;
    renderIt(legacy as ListeningChoiceQuestion);
    expect(screen.getByText("Chọn nghĩa tiếng Việt đúng:")).toBeTruthy();
    cleanup();
  });
});
