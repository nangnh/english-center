// T-14 (run lessons-unit-5-16): UI danh sách bài, LessonView Unit 5–16, CTA và trang tiến bộ.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LessonsClient } from "@/components/LessonsClient";
import ProgressPage from "@/app/progress/page";
import { LESSONS } from "@/data";
import { STORAGE_KEY, createInitialProgress } from "@/lib/storage";
import type { Progress } from "@/types";

const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const pad = (n: number) => String(n).padStart(2, "0");

// Kỳ vọng theo content-decisions.md (D-2 maths, D-7a café, D-7b Unit 13 = 4 số, D-10 phonics).
const EXPECTED: ReadonlyArray<[unit: number, titleEn: string, phonics: string, words: number]> = [
  [1, "At my birthday party", "p", 3],
  [2, "In the backyard", "k", 3],
  [3, "At the seaside", "s", 3],
  [4, "In the countryside", "r", 3],
  [5, "In the classroom", "q", 3],
  [6, "On the farm", "x", 3],
  [7, "In the kitchen", "j", 3],
  [8, "In the village", "v", 3],
  [9, "In the grocery store", "y", 3],
  [10, "At the zoo", "z", 3],
  [11, "In the playground", "i", 3],
  [12, "At the café", "a", 3],
  [13, "In the maths class", "n", 4],
  [14, "At home", "er", 3],
  [15, "In the clothes shop", "sh", 3],
  [16, "At the campsite", "t", 3],
];

function seed(best: Record<string, number>): void {
  const p: Progress = createInitialProgress();
  for (const [rid, score] of Object.entries(best)) {
    p.bestByRound[rid] = { score, timeMs: 60_000, achievedAtMs: 1 };
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
}

const passed = (units: number[]) =>
  Object.fromEntries(units.map((u) => [`lesson-${pad(u)}`, 180]));

// next/link trong jsdom bỏ "/" cuối đường dẫn (trailingSlash chỉ áp khi build), nên so khớp không phụ thuộc dấu "/".
const norm = (href: string | null) => (href ?? "").replace(/\/\?/, "?");
const expectHref = (el: HTMLElement, href: string) => expect(norm(el.getAttribute("href"))).toBe(norm(href));

const cardLinks = () =>
  screen
    .getAllByRole("link")
    .filter((a) => /^\/lessons\/?\?unit=\d+$/.test(a.getAttribute("href") ?? "") && a.closest("li"));

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("/lessons: 16 thẻ bài", () => {
  it("đủ 16 thẻ theo thứ tự Unit 1→16, có số unit, titleEn, nhãn âm, 'N từ mới'", () => {
    render(<LessonsClient unitParam="" />);
    const cards = cardLinks();
    expect(cards).toHaveLength(16);
    cards.forEach((card, i) => {
      const [unit, title, phonics, words] = EXPECTED[i];
      expectHref(card, `/lessons/?unit=${unit}`);
      const text = card.textContent ?? "";
      expect(text).toContain(`Unit ${unit}`);
      expect(within(card).getByText(title)).toHaveAttribute("lang", "en");
      // CR-02/CT-01 (run phonics-practice): nhãn âm chung, không "/…/"; U5 hiện "qu".
      expect(within(card).getByText(phonics === "q" ? "qu" : phonics)).toHaveAttribute("lang", "en");
      expect(text).not.toContain(`/${phonics}/`);
      expect(text).toContain(`${words} từ mới`);
    });
  });

  it("dữ liệu bài khớp kỳ vọng (Unit 13 có 4 từ)", () => {
    expect(LESSONS.map((l) => [l.unit, l.titleEn, l.phonics, l.words.length])).toEqual(EXPECTED);
  });

  it("Tab đi qua đủ 16 thẻ theo thứ tự; Enter kích hoạt thẻ đang focus", async () => {
    const user = userEvent.setup();
    render(<LessonsClient unitParam="" />);
    const cards = cardLinks();
    const visited: HTMLElement[] = [];
    for (let i = 0; i < 60 && visited.length < 16; i++) {
      await user.tab();
      const el = document.activeElement as HTMLElement;
      if (cards.includes(el) && !visited.includes(el)) visited.push(el);
    }
    expect(visited).toEqual(cards);

    // Enter trên thẻ đang focus phát sự kiện click của đúng liên kết bài.
    const target = cards[11];
    target.focus();
    let clickedHref: string | null = null;
    const onClick = (e: MouseEvent) => {
      clickedHref = norm((e.currentTarget as HTMLElement).getAttribute("href"));
      e.preventDefault();
    };
    target.addEventListener("click", onClick);
    await user.keyboard("{Enter}");
    target.removeEventListener("click", onClick);
    expect(clickedHref).toBe(norm("/lessons/?unit=12"));
  });
});

describe("LessonView Unit 5…16", () => {
  for (const [unit, title, , words] of EXPECTED.filter(([u]) => u >= 5)) {
    it(`Unit ${unit}: ${words} thẻ từ, ảnh alt tiếng Anh, nút Listen, không chữ Việt, liên kết luyện`, () => {
      const lesson = LESSONS.find((l) => l.unit === unit);
      expect(lesson).toBeDefined();
      render(<LessonsClient unitParam={String(unit)} />);

      const heading = screen.getByText(`Unit ${unit}: ${title}`);
      // Ngoại lệ hẹp D-7a: chỉ chuỗi "café" trong tên Unit 12.
      expect(VI.test((heading.textContent ?? "").replace("café", "cafe"))).toBe(false);

      expect(screen.getByText(`1 / ${words}`)).toBeTruthy();
      const seen: string[] = [];
      for (let i = 0; i < words; i++) {
        const section = screen.getByRole("region", { name: "Word card" });
        const w = lesson!.words[i];
        const img = section.querySelector("img");
        expect(img).not.toBeNull();
        const alt = img!.getAttribute("alt") ?? "";
        expect(alt).toBe(w.alt);
        expect(alt.trim().length).toBeGreaterThan(0);
        expect(alt).toMatch(/^[A-Za-z0-9 ,.'’"!?()-]+$/);
        expect(within(section).getByText(w.en)).toBeTruthy();
        expect(within(section).getByRole("button", { name: /Listen/ })).toBeTruthy();
        expect(VI.test(section.textContent ?? ""), `${unit}:${w.en}`).toBe(false);
        seen.push(w.en);
        if (i < words - 1) fireEvent.click(screen.getByRole("button", { name: "Từ sau" }));
      }
      expect(screen.getByRole("button", { name: "Từ sau" })).toBeDisabled();
      expect(new Set(seen).size).toBe(words);

      expectHref(screen.getByRole("link", { name: /Luyện bài này/ }), `/play/?round=lesson-${pad(unit)}`);
      expectHref(screen.getByRole("link", { name: /Luyện nhanh/ }), `/play/?round=quick-lesson-${pad(unit)}`);
    });
  }
});

describe("CTA 'Học bài tiếp theo'", () => {
  const cta = () => screen.getByRole("link", { name: /Học bài tiếp theo/ });

  it("đạt 1–4: CTA tới Unit 5", async () => {
    seed(passed([1, 2, 3, 4]));
    render(<LessonsClient unitParam="" />);
    await screen.findAllByLabelText("Đã hoàn thành");
    expectHref(cta(), "/lessons/?unit=5");
  });

  it("đạt 1–15: CTA tới Unit 16", async () => {
    seed(passed(EXPECTED.slice(0, 15).map(([u]) => u)));
    render(<LessonsClient unitParam="" />);
    expect(await screen.findAllByLabelText("Đã hoàn thành")).toHaveLength(15);
    expectHref(cta(), "/lessons/?unit=16");
  });

  it("đạt cả 16 bài: không hỏng, CTA về Unit 1", async () => {
    seed(passed(EXPECTED.map(([u]) => u)));
    render(<LessonsClient unitParam="" />);
    expect(await screen.findAllByLabelText("Đã hoàn thành")).toHaveLength(16);
    expectHref(cta(), "/lessons/?unit=1");
  });
});

describe("/progress: điểm tốt nhất và huy hiệu 16 bài", () => {
  // Unit n điểm 100 + 6n: n ≤ 8 chưa đạt (<150), n ≥ 9 đạt.
  const score = (u: number) => 100 + u * 6;

  it("mỗi bài hiện điểm tốt nhất và huy hiệu đúng trạng thái", async () => {
    seed(Object.fromEntries(EXPECTED.map(([u]) => [`lesson-${pad(u)}`, score(u)])));
    render(<ProgressPage />);
    const lessonsRegion = screen.getByRole("region", { name: "Bài học" });
    await within(lessonsRegion).findByText(`Điểm tốt nhất: ${score(16)}/200`);
    const items = within(lessonsRegion).getAllByRole("listitem");
    expect(items).toHaveLength(16);
    items.forEach((li, i) => {
      const [unit, title] = EXPECTED[i];
      expect(within(li).getByText(title)).toBeTruthy();
      expect(li).toHaveTextContent(`Điểm tốt nhất: ${score(unit)}/200`);
      const earned = score(unit) >= 150;
      expect(li).toHaveTextContent(`Hoàn thành Bài ${unit}`);
      expect((li.textContent ?? "").includes("(chưa đạt)")).toBe(!earned);
    });

    const badges = screen.getByRole("region", { name: "Huy hiệu" });
    for (const [unit] of EXPECTED) {
      const el = within(badges).getByText(new RegExp(`^Hoàn thành Bài ${unit}\\b`));
      expect((el.textContent ?? "").includes("(chưa đạt)")).toBe(score(unit) < 150);
    }
  });

  it("chưa làm bài nào: 16 dòng 'Chưa làm', 16 huy hiệu chưa đạt", async () => {
    render(<ProgressPage />);
    const lessonsRegion = screen.getByRole("region", { name: "Bài học" });
    expect(await within(lessonsRegion).findAllByText(/Chưa làm/)).toHaveLength(16);
    const badges = screen.getByRole("region", { name: "Huy hiệu" });
    expect(within(badges).getAllByText(/^Hoàn thành Bài \d+ \(chưa đạt\)/)).toHaveLength(16);
  });
});
