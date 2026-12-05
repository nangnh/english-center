import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PlayClient } from "@/components/PlayClient";
import { ReviewTodayCard } from "@/components/review/ReviewTodayCard";
import { ReviewResult } from "@/components/review/ReviewResult";
import { ReviewBookSection } from "@/components/review/ReviewBookSection";
import { StreakCalendar } from "@/components/review/StreakCalendar";
import * as storeModule from "@/components/review/useReviewStore";
import { QUESTIONS, getQuestion } from "@/data";
import { targetsOf } from "@/lib/review/targetWord";
import { LESSONS } from "@/data";
import { createEmptyReviewStore, REVIEW_STORAGE_KEY } from "@/lib/review/storage";
import { dayKey } from "@/lib/review/day";
import { FORBIDDEN_PHRASES, FORBIDDEN_PATTERNS } from "@/lib/review/labels";
import type { ReviewEntry, ReviewStore } from "@/types/review";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
}));

vi.mock("@/lib/audio", () => ({
  playText: vi.fn(async () => "played-file"),
  stopCurrent: vi.fn(),
  playEncouragement: vi.fn(),
}));

vi.mock("@/lib/audioManifest", () => ({
  getAudioManifest: vi.fn(async () => ({ version: 1, byText: {} })),
}));

vi.mock("@/lib/speech", () => ({
  getBrowserSpeechEnv: vi.fn(() => ({ synth: null, makeUtterance: vi.fn() })),
  speak: vi.fn(() => "unavailable"),
  cancelSpeech: vi.fn(),
}));

vi.mock("@/lib/session", async (orig) => {
  const actual = await orig<typeof import("@/lib/session")>();
  return {
    ...actual,
    resolvePlayParam: (param: string) =>
      param === "qa-normal"
        ? { mode: "quick" as const, questionIds: ["c-001"], titleVi: "Luyện nhanh" }
        : actual.resolvePlayParam(param),
  };
});

vi.mock("@/lib/sound", async (orig) => {
  const actual = await orig<typeof import("@/lib/sound")>();
  return { ...actual, playCorrectSound: vi.fn(), playWrongSound: vi.fn() };
});

// Store giả cho thẻ/lịch; mặc định dùng hook thật (PlayClient cần store thật).
vi.mock("@/components/review/useReviewStore", async (orig) => {
  const actual = await orig<typeof import("@/components/review/useReviewStore")>();
  return { ...actual, useReviewStore: vi.fn(actual.useReviewStore) };
});

const realHook = (await vi.importActual<typeof import("@/components/review/useReviewStore")>(
  "@/components/review/useReviewStore",
)).useReviewStore;
const mockedHook = vi.mocked(storeModule.useReviewStore);

// 05/12/2026 12:00 giờ địa phương (Thứ Bảy).
const NOW = new Date(2026, 11, 5, 12, 0, 0).getTime();
const TODAY = dayKey(NOW);

function entry(wrongCount: number, over: Partial<ReviewEntry> = {}): ReviewEntry {
  return {
    wrongCount,
    firstWrongAtMs: NOW - 5 * 86_400_000,
    lastWrongAtMs: NOW - 5 * 86_400_000,
    lastWrongDay: dayKey(NOW - 5 * 86_400_000),
    correctDays: [],
    ...over,
  };
}

function makeStore(over: Partial<ReviewStore> = {}): ReviewStore {
  return { ...createEmptyReviewStore(), ...over };
}

function fakeHook(store: ReviewStore, ready = true) {
  mockedHook.mockImplementation(
    () =>
      ({
        ready,
        store,
        mode: "persistent",
        nowMs: ready ? NOW : 0,
        update: vi.fn(),
        recordWrongAnswer: vi.fn(),
        recordOutcome: vi.fn(),
        markStudied: vi.fn(),
        markReviewDone: vi.fn(),
        reload: vi.fn(),
      }) as unknown as ReturnType<typeof realHook>,
  );
}

function allText(container: HTMLElement): string {
  return (container.textContent ?? "").replace(/\s+/g, " ");
}

function expectNoForbidden(text: string) {
  const lower = text.toLowerCase();
  for (const p of FORBIDDEN_PHRASES) {
    expect(new RegExp(`(^|[^\\p{L}])${p}([^\\p{L}]|$)`, "u").test(lower), p).toBe(false);
  }
  for (const re of FORBIDDEN_PATTERNS) expect(re.test(text)).toBe(false);
}

beforeEach(() => {
  mockedHook.mockImplementation(realHook);
  vi.spyOn(Date, "now").mockReturnValue(NOW);
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const PROGRESS = { bestByRound: {} };
// next/link trong jsdom bỏ "/" cuối đường dẫn (trailingSlash chỉ áp khi build): so khớp không phụ thuộc dấu "/".
const norm = (href: string | null) => (href ?? "").replace(/\/\?/, "?");
const expectHref = (el: HTMLElement, href: string) => expect(norm(el.getAttribute("href"))).toBe(norm(href));

describe("ReviewTodayCard (C-1..C-6)", () => {
  it("due: tiêu đề, số câu, nút 'Ôn ngay' có tên truy cập, href /play/?round=review", () => {
    const entries = {
      "c-001": entry(1),
      "c-002": entry(2),
      "c-003": entry(1),
    };
    fakeHook(makeStore({ entries }));
    const { container } = render(<ReviewTodayCard progress={PROGRESS} />);
    expect(screen.getByRole("heading", { name: /Ôn tập hôm nay/ })).toBeInTheDocument();
    expect(screen.getByText("3 câu cần ôn")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Ôn ngay 3 câu" });
    expect(link).toHaveTextContent("Ôn ngay");
    expectHref(link, "/play/?round=review");
    expect(container.textContent).not.toMatch(/hay sai/);
    expectNoForbidden(allText(container));
  });

  it("due: số câu của lượt tối đa 5", () => {
    const entries: Record<string, ReviewEntry> = {};
    for (let i = 1; i <= 8; i += 1) entries[`c-00${i}`] = entry(1);
    fakeHook(makeStore({ entries }));
    render(<ReviewTodayCard progress={PROGRESS} />);
    expect(screen.getByRole("link", { name: "Ôn ngay 5 câu" })).toBeInTheDocument();
  });

  it("done-today còn câu: lời khen C-4 và nút 'Ôn thêm' có tên truy cập", () => {
    fakeHook(
      makeStore({
        entries: { "c-001": entry(1), "c-002": entry(1) },
        lastReviewDoneDay: TODAY,
      }),
    );
    render(<ReviewTodayCard progress={PROGRESS} />);
    expect(screen.getByText("Hôm nay bé đã ôn xong. Giỏi lắm!")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Ôn thêm 2 câu" });
    expect(link).toHaveTextContent("Ôn thêm");
    expectHref(link, "/play/?round=review");
  });

  it("done-today hết câu: không có nút ôn", () => {
    fakeHook(makeStore({ lastReviewDoneDay: TODAY }));
    render(<ReviewTodayCard progress={PROGRESS} />);
    expect(screen.getByText("Hôm nay bé đã ôn xong. Giỏi lắm!")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("empty (trẻ mới): C-5 và link Học Bài 1 tới /play/?round=lesson-01", () => {
    fakeHook(makeStore());
    render(<ReviewTodayCard progress={PROGRESS} />);
    expect(screen.getByText("Chưa có câu cần ôn.")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Học Bài 1" });
    expectHref(link, "/play/?round=lesson-01");
    expect(link.getAttribute("href")).not.toMatch(/lessons/);
  });

  it("empty: gợi ý bài đầu chưa đạt, dạng lesson-NN", () => {
    fakeHook(makeStore());
    render(
      <ReviewTodayCard
        progress={{ bestByRound: { "lesson-01": { score: 200, timeMs: 1, achievedAtMs: 1 } } } as never}
      />,
    );
    const link = screen.getByRole("link", { name: "Học Bài 2" });
    expectHref(link, "/play/?round=lesson-02");
  });

  it("chip chuỗi: ẩn khi 0, '1 ngày học' khi 1, 'n ngày liên tiếp' khi n>1", () => {
    fakeHook(makeStore());
    const a = render(<ReviewTodayCard progress={PROGRESS} />);
    expect(a.container.textContent).not.toMatch(/🔥/);
    a.unmount();

    fakeHook(makeStore({ streak: { lastDay: TODAY, length: 1 } }));
    const b = render(<ReviewTodayCard progress={PROGRESS} />);
    expect(screen.getByText("1 ngày học")).toBeInTheDocument();
    expect(b.container.querySelector('[aria-hidden="true"]')).not.toBeNull();
    b.unmount();

    fakeHook(makeStore({ streak: { lastDay: TODAY, length: 4 } }));
    const c = render(<ReviewTodayCard progress={PROGRESS} />);
    expect(screen.getByText("4 ngày liên tiếp")).toBeInTheDocument();
    const fire = within(c.container).getByText("🔥");
    expect(fire).toHaveAttribute("aria-hidden", "true");
  });

  it("chưa ready: khung rỗng, không có link", () => {
    fakeHook(makeStore({ entries: { "c-001": entry(1) } }), false);
    render(<ReviewTodayCard progress={PROGRESS} />);
    expect(screen.getByRole("heading", { name: /Ôn tập hôm nay/ })).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("ReviewResult (C-8)", () => {
  const noop = () => {};

  it("hiện đúng/ra sổ, nút Về trang chủ và Ôn thêm có tên truy cập", async () => {
    const onHome = vi.fn();
    const onMore = vi.fn();
    render(
      <ReviewResult
        firstTryCorrect={3}
        total={5}
        graduated={2}
        moreCount={4}
        onHome={onHome}
        onMore={onMore}
      />,
    );
    expect(screen.getByRole("heading", { name: "Bé ôn xong rồi!" })).toBeInTheDocument();
    expect(screen.getByText("Đúng ngay lần đầu: 3/5 câu")).toBeInTheDocument();
    expect(screen.getByText("2 câu bé đã nhớ, không cần ôn nữa")).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Ôn thêm 4 câu" }));
    expect(onMore).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Về trang chủ" }));
    expect(onHome).toHaveBeenCalledTimes(1);
  });

  it("ẩn dòng 'đúng ngay lần đầu' khi c=0 và dòng 'đã nhớ' khi g=0", () => {
    const { container } = render(
      <ReviewResult firstTryCorrect={0} total={5} graduated={0} moreCount={0} onHome={noop} onMore={noop} />,
    );
    expect(container.textContent).not.toMatch(/Đúng ngay lần đầu/);
    expect(container.textContent).not.toMatch(/đã nhớ/);
    expect(screen.queryByRole("button", { name: /Ôn thêm/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Về trang chủ" })).toBeInTheDocument();
    expectNoForbidden(allText(container));
  });

  it("'Ôn thêm' báo tối đa 5 câu", () => {
    render(
      <ReviewResult firstTryCorrect={1} total={5} graduated={0} moreCount={12} onHome={noop} onMore={noop} />,
    );
    expect(screen.getByRole("button", { name: "Ôn thêm 5 câu" })).toBeInTheDocument();
  });
});

describe("ReviewBookSection (C-9)", () => {
  const catIds = QUESTIONS.filter((q) =>
    targetsOf(q, LESSONS).some((t) => t.type === "word" && t.text.toLowerCase() === "cat"),
  ).map((q) => q.id);
  const dogId = QUESTIONS.find(
    (q) =>
      !catIds.includes(q.id) &&
      targetsOf(q, LESSONS).length === 1 &&
      targetsOf(q, LESSONS)[0].text.toLowerCase() === "dog",
  )?.id as string;

  it("sổ trống: có tiêu đề, '0 câu đang chờ ôn' và câu trống, không có danh sách", () => {
    const { container } = render(<ReviewBookSection store={makeStore()} />);
    expect(screen.getByRole("heading", { level: 2, name: "Sổ ôn tập" })).toBeInTheDocument();
    expect(screen.getByText("0 câu đang chờ ôn")).toBeInTheDocument();
    expect(screen.getByText("Chưa có từ nào cần ôn.")).toBeInTheDocument();
    expect(container.querySelector("ul")).toBeNull();
  });

  it("gộp từ cùng đích, sắp sai nhiều trước, từ trong lang='en'", () => {
    expect(catIds.length).toBeGreaterThanOrEqual(2);
    expect(dogId).toBeTruthy();
    const entries: Record<string, ReviewEntry> = {
      [dogId]: entry(1),
      [catIds[0]]: entry(2),
      [catIds[1]]: entry(1),
    };
    const { container } = render(<ReviewBookSection store={makeStore({ entries })} />);
    expect(screen.getByText("3 câu đang chờ ôn")).toBeInTheDocument();
    const items = Array.from(container.querySelectorAll("li"));
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toBe("cat · 3 lần sai");
    expect(items[1].textContent).toBe("dog · 1 lần sai");
    const span = items[0].querySelector("span");
    expect(span).toHaveAttribute("lang", "en");
    expect(span?.textContent?.toLowerCase()).toBe("cat");
    expect(items[1].querySelector("span")).toHaveAttribute("lang", "en");
    expectNoForbidden(allText(container));
  });

  it("chữ cái hiện 'chữ A'", () => {
    const { container } = render(
      <ReviewBookSection store={makeStore({ entries: { "c-188": entry(2) } })} />,
    );
    expect(screen.getByText("chữ A · 2 lần sai")).toBeInTheDocument();
    expect(container.querySelector("li")?.textContent).toBe("chữ A · 2 lần sai");
  });

  it("câu xếp từ gộp nhóm 'Câu', cả câu trong lang='en'", () => {
    const sbId = "sb-u1-01";
    expect(getQuestion(sbId)).toBeTruthy();
    const { container } = render(
      <ReviewBookSection store={makeStore({ entries: { [sbId]: entry(2) } })} />,
    );
    expect(screen.getByRole("heading", { level: 3, name: "Câu" })).toBeInTheDocument();
    const li = container.querySelector("li") as HTMLElement;
    const span = li.querySelector("span") as HTMLElement;
    expect(span).toHaveAttribute("lang", "en");
    expect(span.textContent).toBe("I like pizza.");
    expect(li.textContent).toBe("I like pizza. · 2 lần sai");
  });

  it("bỏ id không còn trong ngân hàng", () => {
    render(<ReviewBookSection store={makeStore({ entries: { "zz-999": entry(3) } })} />);
    expect(screen.getByText("0 câu đang chờ ôn")).toBeInTheDocument();
  });
});

describe("StreakCalendar (C-9)", () => {
  it("7 ô, đúng nhãn thứ theo lịch thật, đã học/chưa học, cột T2..CN", () => {
    const store = makeStore({
      studyDays: ["2026-12-05", "2026-12-03"],
      streak: { lastDay: "2026-12-05", length: 1 },
    });
    const { container } = render(<StreakCalendar store={store} nowMs={NOW} />);
    expect(screen.getByRole("heading", { name: "Chuỗi ngày học" })).toBeInTheDocument();
    expect(screen.getByText("1 ngày liên tiếp")).toBeInTheDocument();
    expect(container.querySelectorAll("ol > li")).toHaveLength(7);

    // 29/11/2026 là Chủ nhật; 05/12/2026 là Thứ Bảy.
    const expected: [string, string][] = [
      ["Thứ Hai 30/11: chưa học", "T2"],
      ["Thứ Ba 1/12: chưa học", "T3"],
      ["Thứ Tư 2/12: chưa học", "T4"],
      ["Thứ Năm 3/12: đã học", "T5"],
      ["Thứ Sáu 4/12: chưa học", "T6"],
      ["Thứ Bảy 5/12: đã học", "T7"],
    ];
    // 6 ngày cuối + ngày đầu (Chủ nhật 29/11).
    expect(screen.getByText("Chủ nhật 29/11: chưa học")).toBeInTheDocument();
    for (const [label, col] of expected) {
      const li = screen.getByText(label).closest("li") as HTMLElement;
      expect(li).toBeTruthy();
      expect(within(li).getByText(col)).toBeInTheDocument();
    }
    expect(within(screen.getByText("Chủ nhật 29/11: chưa học").closest("li") as HTMLElement).getByText("CN")).toBeInTheDocument();
  });

  it("chuỗi 0 và không ngày nào học: 7 nhãn 'chưa học'", () => {
    render(<StreakCalendar store={makeStore()} nowMs={NOW} />);
    expect(screen.getByText("0 ngày liên tiếp")).toBeInTheDocument();
    expect(screen.getAllByText(/: chưa học$/)).toHaveLength(7);
    expect(screen.queryAllByText(/: đã học$/)).toHaveLength(0);
  });
});

describe("PlayClient lượt ôn /play/?round=review", () => {
  function seedReview(entries: Record<string, ReviewEntry>, extra: Partial<ReviewStore> = {}) {
    const s = makeStore({ entries, ...extra });
    window.localStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(s));
  }

  function readReview(): ReviewStore {
    return JSON.parse(window.localStorage.getItem(REVIEW_STORAGE_KEY) as string);
  }

  async function waitQuestion() {
    await screen.findByRole("heading", { name: /Ôn tập/ }).catch(() => undefined);
    await screen.findByRole("button", { name: "Kiểm tra" });
  }

  function expectProgressUntouched() {
    const raw = window.localStorage.getItem("english-garden:progress:v1");
    if (raw === null) return;
    const p = JSON.parse(raw);
    expect(p.attempts ?? []).toHaveLength(0);
    expect(Object.keys(p.bestByRound ?? {})).toHaveLength(0);
    expect(p.activeAttemptId ?? null).toBeNull();
  }

  it("màn ôn: tiêu đề 'Ôn tập', pill 'Câu 1/1'", async () => {
    seedReview({ "c-001": entry(1) });
    render(<PlayClient param="review" />);
    await waitQuestion();
    expect(screen.getByText("Ôn tập")).toBeInTheDocument();
    expect(screen.getAllByText("Câu 1/1").length).toBeGreaterThan(0);
  });

  it("sổ trống: 'Hôm nay không còn câu cần ôn.'", async () => {
    render(<PlayClient param="review" />);
    expect(await screen.findByText("Hôm nay không còn câu cần ôn.")).toBeInTheDocument();
    expectProgressUntouched();
  });

  it("đúng ngay lần 1: câu ra khỏi sổ khi đủ ngày, tính 'đúng ngay lần đầu', không ghi progress", async () => {
    // Sai ở 2 ngày trước đã có 1 ngày đúng; hôm nay đúng nữa thì ra sổ (xem book.ts).
    seedReview({
      "c-001": entry(1, { correctDays: [dayKey(NOW - 86_400_000)] }),
    });
    const user = userEvent.setup();
    render(<PlayClient param="review" />);
    await waitQuestion();
    await user.click(screen.getByRole("button", { name: /cat$/ }));
    await user.click(screen.getByRole("button", { name: "Kiểm tra" }));
    await user.click(await screen.findByRole("button", { name: /Xem kết quả/ }));
    expect(await screen.findByRole("heading", { name: "Bé ôn xong rồi!" })).toBeInTheDocument();
    expect(screen.getByText("Đúng ngay lần đầu: 1/1 câu")).toBeInTheDocument();
    expect(screen.getByText("1 câu bé đã nhớ, không cần ôn nữa")).toBeInTheDocument();
    expect(readReview().entries["c-001"]).toBeUndefined();

    const rv = readReview();
    expect(rv.lastReviewDoneDay).toBe(TODAY);
    expect(rv.studyDays).toContain(TODAY);
    expectProgressUntouched();
    const keys = Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i));
    for (const k of keys) {
      expect(["english-garden:review:v1", "english-garden:progress:v1"]).toContain(k);
    }
  });

  it("đúng ngay lần 1 (ngày đầu): vẫn tính tiến độ ôn, ghi ngày đúng vào mục sổ", async () => {
    seedReview({ "c-001": entry(1) });
    const user = userEvent.setup();
    render(<PlayClient param="review" />);
    await waitQuestion();
    await user.click(screen.getByRole("button", { name: /cat$/ }));
    await user.click(screen.getByRole("button", { name: "Kiểm tra" }));
    await user.click(await screen.findByRole("button", { name: /Xem kết quả/ }));
    await screen.findByRole("heading", { name: "Bé ôn xong rồi!" });
    expect(screen.getByText("Đúng ngay lần đầu: 1/1 câu")).toBeInTheDocument();
    const e = readReview().entries["c-001"];
    expect(e.correctDays).toContain(TODAY);
    expectProgressUntouched();
  });

  it("sai lần 1: vào sổ (wrongCount tăng), không ghi progress, không có dòng 'đúng ngay lần đầu'", async () => {
    seedReview({ "c-001": entry(1) });
    const user = userEvent.setup();
    render(<PlayClient param="review" />);
    await waitQuestion();
    await user.click(screen.getByRole("button", { name: /dog$/ }));
    await user.click(screen.getByRole("button", { name: "Kiểm tra" }));
    await waitFor(() => expect(readReview().entries["c-001"].wrongCount).toBe(2));
    const e = readReview().entries["c-001"];
    expect(e.lastWrongDay).toBe(TODAY);
    expect(e.lastReviewedAtMs).toBe(NOW);
    expectProgressUntouched();
  });

  it("sổ không có mục nào của lượt học thường bị tạo ra khi mở lượt ôn (chỉ khóa review)", async () => {
    seedReview({ "c-001": entry(1) });
    render(<PlayClient param="review" />);
    await waitQuestion();
    const keys = Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i));
    expect(keys).not.toContain("english-garden:progress:v1");
  });
});

describe("PlayClient lượt học thường ghi sổ", () => {
  async function startNormal() {
    render(<PlayClient param="qa-normal" />);
    await screen.findByRole("button", { name: "Kiểm tra" });
  }
  const readReview = (): ReviewStore =>
    JSON.parse(window.localStorage.getItem(REVIEW_STORAGE_KEY) ?? "null") ?? createEmptyReviewStore();

  it("sai lần 1 vào sổ ôn tập", async () => {
    const user = userEvent.setup();
    await startNormal();
    await user.click(screen.getByRole("button", { name: /dog$/ }));
    await user.click(screen.getByRole("button", { name: "Kiểm tra" }));
    await waitFor(() => expect(readReview().entries["c-001"]?.wrongCount).toBe(1));
  });

  it("đúng ngay lần 1 không vào sổ", async () => {
    const user = userEvent.setup();
    await startNormal();
    await user.click(screen.getByRole("button", { name: /cat$/ }));
    await user.click(screen.getByRole("button", { name: "Kiểm tra" }));
    await screen.findByRole("button", { name: /Xem kết quả/ });
    expect(readReview().entries["c-001"]).toBeUndefined();
  });
});
