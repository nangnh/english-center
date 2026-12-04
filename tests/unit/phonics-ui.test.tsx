// T-9 (REQ-4, REQ-5, REQ-6, REQ-11, REQ-12): component Luyện âm với bộ âm giả.
// Không phụ thuộc dữ liệu thật; playText giả (MG-01: mọi tiếng đi qua playText).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { PlayEndReason, PlayOutcome } from "@/lib/audio";

const audioMock = vi.hoisted(() => ({
  playText: vi.fn(),
  stopCurrent: vi.fn(),
}));
vi.mock("@/lib/audio", () => ({
  playText: audioMock.playText,
  stopCurrent: audioMock.stopCurrent,
  ENDED_TIMEOUT_MS: 8000,
}));
vi.mock("@/lib/sound", () => ({ playCorrectSound: vi.fn(), playWrongSound: vi.fn() }));
vi.mock("@/lib/speech", () => ({
  cancelSpeech: vi.fn(),
  getBrowserSpeechEnv: vi.fn(() => ({ synth: null, Utterance: null })),
}));
vi.mock("@/lib/audioManifest", () => ({
  getAudioManifest: vi.fn(() => Promise.resolve({ version: 1, byText: {} })),
}));

import { PhonicsClient, PHONICS_VI } from "@/components/phonics/PhonicsClient";
import { StepBar } from "@/components/phonics/StepBar";
import { SoundCard } from "@/components/phonics/SoundCard";
import { PictureTile } from "@/components/phonics/PictureTile";
import { FeedbackBar, FEEDBACK_VI } from "@/components/phonics/FeedbackBar";
import { PhonicsResult } from "@/components/phonics/PhonicsResult";
import { usePhonicsAudio } from "@/components/phonics/usePhonicsAudio";
import type { PhonicsOption, PhonicsSet } from "@/types/phonics";

// ---- Bộ âm giả (lesson-99, không có trong dữ liệu thật) ----
const opt = (id: string, en: string, hasSound: boolean): PhonicsOption => ({
  id,
  en,
  asset: `/illustrations/fake-${en}.svg`,
  alt: `a fake ${en}`,
  hasSound,
});

const FIND_EXPL = "Fakekey starts with the target.";
const ODD_EXPL = "Fakesun has no target.";

const SET: PhonicsSet = {
  lessonId: "lesson-99",
  unit: 99,
  sound: "k",
  titleEn: "Fake sound k",
  meet: [
    { en: "kite", asset: "/illustrations/fake-kite.svg", alt: "a fake kite", marks: [{ start: 0, end: 1 }], position: "start" },
    { en: "milk", asset: "/illustrations/fake-milk.svg", alt: "a fake milk", marks: [{ start: 3, end: 4 }], position: "end" },
  ],
  items: [
    {
      id: "ph-u99-f1",
      step: "find",
      promptEn: "Find the fake k picture.",
      explanationEn: FIND_EXPL,
      options: [opt("a", "key", true), opt("b", "doll", false), opt("c", "ball", false)],
      correctOptionId: "a",
      difficulty: 1,
    },
    {
      id: "ph-u99-o1",
      step: "odd",
      promptEn: "Find the fake odd one.",
      explanationEn: ODD_EXPL,
      options: [opt("a", "kid", true), opt("b", "sun", false), opt("c", "kiwi", true)],
      correctOptionId: "b",
      difficulty: 1,
    },
  ],
};

const ALL_OPTION_WORDS = SET.items.flatMap((i) => i.options.map((o) => o.en));

let outcome: PlayOutcome = "played-file";
let endReason: PlayEndReason = "ended";

beforeEach(() => {
  outcome = "played-file";
  endReason = "ended";
  window.localStorage.clear();
  audioMock.playText.mockReset();
  audioMock.stopCurrent.mockReset();
  audioMock.playText.mockImplementation(
    (_env: unknown, _text: string, opts?: { onEnded?: (r: PlayEndReason) => void }) => {
      queueMicrotask(() => opts?.onEnded?.(endReason));
      return Promise.resolve(outcome);
    }
  );
});

afterEach(() => {
  vi.clearAllMocks();
});

const playedTexts = () => audioMock.playText.mock.calls.map((c) => c[1] as string);
const tilesList = (promptEn: string) => screen.getByRole("list", { name: promptEn });
const tile = (alt: string) => screen.getByRole("button", { name: alt });
const checkBtn = () => screen.getByRole("button", { name: FEEDBACK_VI.check });
const nextBtn = () => screen.getByRole("button", { name: new RegExp(`^${FEEDBACK_VI.next}`) });

function renderClient(onComplete = vi.fn()) {
  const utils = render(<PhonicsClient set={SET} backHref="/lessons/?unit=99" onComplete={onComplete} />);
  return { ...utils, onComplete };
}

async function tabTo(user: UserEvent, el: HTMLElement, max = 40) {
  for (let i = 0; i < max && document.activeElement !== el; i++) await user.tab();
  expect(el).toHaveFocus();
}

/** Từ Meet sang câu Find. */
async function goFind(user: UserEvent) {
  await user.click(nextBtn());
  await screen.findByRole("heading", { name: SET.items[0].promptEn });
}

describe("Meet", () => {
  it("tô đúng chữ đích (marks) trong từ mẫu, có tranh với alt tiếng Anh, chữ âm hiện", () => {
    const { container } = renderClient();
    const card = screen.getByRole("region", { name: "Từ mẫu" });
    const marks = Array.from(card.querySelectorAll("mark")).map((m) => m.textContent);
    expect(marks).toEqual(["k", "k"]);
    // kite: "k" tô ở đầu; milk: "k" tô ở cuối
    const kiteMark = card.querySelectorAll("mark")[0];
    expect(kiteMark.parentElement?.textContent).toBe("kite");
    expect(kiteMark.nextSibling?.textContent).toBe("ite");
    const milkMark = card.querySelectorAll("mark")[1];
    expect(milkMark.previousSibling?.textContent).toBe("mil");
    expect(milkMark.nextSibling).toBeNull();
    expect(within(card).getByRole("img", { name: "a fake kite" })).toBeInTheDocument();
    // mọi <img> đều là ảnh cục bộ /illustrations/
    container.querySelectorAll("img").forEach((img) =>
      expect(img.getAttribute("src")).toMatch(/^\/illustrations\//)
    );
  });

  it("không có câu chấm điểm ở Meet: không nút Kiểm tra, có nút Tiếp", () => {
    renderClient();
    expect(screen.queryByRole("button", { name: FEEDBACK_VI.check })).toBeNull();
    expect(nextBtn()).toBeEnabled();
  });

  it("loa ở Meet gọi playText đúng từ; không tự phát khi mở/đổi bước", async () => {
    const user = userEvent.setup();
    renderClient();
    expect(audioMock.playText).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Nghe từ: milk" }));
    await waitFor(() => expect(audioMock.playText).toHaveBeenCalledTimes(1));
    expect(audioMock.playText).toHaveBeenLastCalledWith(expect.anything(), "milk", expect.anything());
    await goFind(user);
    expect(audioMock.playText).toHaveBeenCalledTimes(1);
  });
});

describe("Find: trước khi chấm, thử lại, chấm", () => {
  it("trước khi chấm: không chữ dưới tranh, không giải thích; tên tranh = alt; Kiểm tra tắt khi chưa chọn", async () => {
    const user = userEvent.setup();
    renderClient();
    await goFind(user);
    const list = tilesList(SET.items[0].promptEn);
    for (const o of SET.items[0].options) {
      expect(within(list).getByRole("button", { name: o.alt })).toBeInTheDocument();
      expect(within(list).queryByText(o.en)).toBeNull();
    }
    expect(screen.queryByText(FIND_EXPL)).toBeNull();
    expect(document.body.textContent).not.toContain(FIND_EXPL);
    expect(checkBtn()).toBeDisabled();
    await user.click(tile("a fake doll"));
    expect(tile("a fake doll")).toHaveAttribute("aria-pressed", "true");
    expect(checkBtn()).toBeEnabled();
    // vẫn chưa lộ chữ hay giải thích sau khi chọn
    expect(within(list).queryByText("doll")).toBeNull();
    expect(document.body.textContent).not.toContain(FIND_EXPL);
  });

  it("sai lần 1 → 'Thử lại', không lộ đáp án; bỏ chọn, Kiểm tra tắt lại", async () => {
    const user = userEvent.setup();
    renderClient();
    await goFind(user);
    await user.click(tile("a fake doll"));
    await user.click(checkBtn());
    expect(screen.getByText(FEEDBACK_VI.retry)).toBeInTheDocument();
    const list = tilesList(SET.items[0].promptEn);
    expect(within(list).queryByText("✓")).toBeNull();
    expect(within(list).queryByText(/đáp án đúng/)).toBeNull();
    expect(within(list).queryByText("key")).toBeNull();
    expect(document.body.textContent).not.toContain(FIND_EXPL);
    expect(screen.queryByRole("button", { name: /^Tiếp/ })).toBeNull();
    expect(checkBtn()).toBeDisabled();
    for (const o of SET.items[0].options) {
      expect(tile(o.alt)).toHaveAttribute("aria-pressed", "false");
    }
  });

  it("đúng (lần 2) → 'Đúng rồi!', hiện giải thích và chữ dưới tranh, khóa chọn", async () => {
    const user = userEvent.setup();
    renderClient();
    await goFind(user);
    await user.click(tile("a fake doll"));
    await user.click(checkBtn());
    await user.click(tile("a fake key"));
    await user.click(checkBtn());
    expect(screen.getByText(FEEDBACK_VI.correct)).toBeInTheDocument();
    expect(screen.getByText(FIND_EXPL)).toBeInTheDocument();
    const list = tilesList(SET.items[0].promptEn);
    for (const o of SET.items[0].options) expect(within(list).getByText(o.en)).toBeInTheDocument();
    expect(nextBtn()).toBeEnabled();
  });

  it("sai 2 lần → phản hồi sai, đánh dấu đáp án đúng, có giải thích", async () => {
    const user = userEvent.setup();
    renderClient();
    await goFind(user);
    await user.click(tile("a fake doll"));
    await user.click(checkBtn());
    await user.click(tile("a fake ball"));
    await user.click(checkBtn());
    expect(screen.getByText(FEEDBACK_VI.wrong)).toBeInTheDocument();
    expect(screen.getByText(FIND_EXPL)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /a fake key.*đáp án đúng/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /a fake ball.*chưa đúng/ })).toBeInTheDocument();
  });

  it("loa trên tranh gọi playText đúng từ của tranh", async () => {
    const user = userEvent.setup();
    renderClient();
    await goFind(user);
    const list = tilesList(SET.items[0].promptEn);
    const speakers = within(list).getAllByRole("button", { name: /^Nghe từ [a-z]+$/ });
    // CR-04: mỗi loa có tên riêng gồm từ của tranh, để trình đọc màn hình phân biệt.
    expect(speakers.map((b) => b.getAttribute("aria-label"))).toEqual(
      SET.items[0].options.map((o) => `Nghe từ ${o.en}`)
    );
    await user.click(speakers[2]);
    await waitFor(() => expect(audioMock.playText).toHaveBeenCalled());
    expect(audioMock.playText).toHaveBeenLastCalledWith(expect.anything(), "ball", expect.anything());
    // chip từ mẫu (compact) vẫn nghe lại được
    await user.click(screen.getByRole("button", { name: "Nghe từ: kite" }));
    await waitFor(() => expect(playedTexts()).toEqual(["ball", "kite"]));
  });
});

describe("Bàn phím", () => {
  it("Tab + Enter chọn tranh, Tab + Space bấm Kiểm tra, Enter bấm Tiếp", async () => {
    const user = userEvent.setup();
    renderClient();
    await tabTo(user, nextBtn());
    await user.keyboard("{Enter}");
    await screen.findByRole("heading", { name: SET.items[0].promptEn });
    await tabTo(user, tile("a fake key"));
    await user.keyboard("{Enter}");
    expect(tile("a fake key")).toHaveAttribute("aria-pressed", "true");
    await tabTo(user, checkBtn());
    await user.keyboard(" ");
    expect(screen.getByText(FEEDBACK_VI.correct)).toBeInTheDocument();
    await tabTo(user, nextBtn());
    await user.keyboard("{Enter}");
    await screen.findByRole("heading", { name: SET.items[1].promptEn });
    await tabTo(user, tile("a fake sun"));
    await user.keyboard(" ");
    expect(tile("a fake sun")).toHaveAttribute("aria-pressed", "true");
  });
});

describe("Đi đủ lượt và kết quả", () => {
  it("Meet → Find → Odd → kết quả: StepBar aria-current đúng, focus tiêu đề kết quả, onComplete gọi 1 lần", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    const { rerender } = renderClient(onComplete);
    const current = () => screen.getByRole("navigation", { name: "Các bước" }).querySelector('[aria-current="step"]');
    expect(current()?.textContent).toContain("Meet");

    await goFind(user);
    expect(current()?.textContent).toContain("Find");
    await user.click(tile("a fake key"));
    await user.click(checkBtn());
    await user.click(nextBtn());

    await screen.findByRole("heading", { name: SET.items[1].promptEn });
    expect(current()?.textContent).toContain("Odd one out");
    expect(screen.getAllByText("(đã xong)")).toHaveLength(2); // Meet + Find
    await user.click(tile("a fake sun"));
    await user.click(checkBtn());
    expect(screen.getByText(ODD_EXPL)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Xem kết quả/ }));

    const heading = await screen.findByRole("heading", { name: /Hoàn thành/ });
    expect(heading).toHaveFocus();
    expect(screen.getByText(/Đúng 2\/2 câu · 20\/20 điểm/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "3 trên 3 sao" })).toBeInTheDocument();
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ lessonId: "lesson-99", stars: 3, correct: 2, total: 2 });

    // render lại với hàm mới không gọi lại
    const another = vi.fn();
    rerender(<PhonicsClient set={SET} backHref="/lessons/?unit=99" onComplete={another} />);
    await act(async () => {});
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(another).not.toHaveBeenCalled();
  });

  it("onComplete trả isNewBest → hiện 'Kết quả tốt nhất mới!'", async () => {
    const user = userEvent.setup();
    renderClient(vi.fn(() => ({ isNewBest: true })));
    await goFind(user);
    await user.click(tile("a fake key"));
    await user.click(checkBtn());
    await user.click(nextBtn());
    await user.click(tile("a fake sun"));
    await user.click(checkBtn());
    await user.click(screen.getByRole("button", { name: /Xem kết quả/ }));
    expect(await screen.findByText("Kết quả tốt nhất mới!")).toBeInTheDocument();
  });

  it("chỉ phát văn bản không phải âm đứng riêng (không bao giờ 'k')", async () => {
    const user = userEvent.setup();
    renderClient();
    for (const name of ["Nghe từ: kite", "Nghe từ: milk"]) await user.click(screen.getByRole("button", { name }));
    await goFind(user);
    const list = tilesList(SET.items[0].promptEn);
    for (const b of within(list).getAllByRole("button", { name: /^Nghe từ [a-z]+$/ })) await user.click(b);
    await waitFor(() => expect(audioMock.playText).toHaveBeenCalledTimes(5));
    const texts = playedTexts();
    expect(texts).not.toContain("k");
    for (const t of texts) {
      expect(t.split(/[^A-Za-z]+/).some((w) => w.length > 2)).toBe(true);
      expect(["kite", "milk", ...ALL_OPTION_WORDS]).toContain(t);
    }
    // chữ đích hiển thị không phải là nút
    expect(screen.queryByRole("button", { name: "k" })).toBeNull();
  });
});

describe("Không phát được âm thanh (unavailable)", () => {
  it("thông báo tiếng Việt, hiện chữ dưới tranh, loa tắt, điểm vẫn tính đủ", async () => {
    outcome = "unavailable";
    const user = userEvent.setup();
    const onComplete = vi.fn();
    renderClient(onComplete);
    await goFind(user);
    const list = tilesList(SET.items[0].promptEn);
    await user.click(within(list).getAllByRole("button", { name: /^Nghe từ [a-z]+$/ })[0]);
    expect(await screen.findByRole("alert")).toHaveTextContent(PHONICS_VI.audioFallback);
    // chữ dưới tranh hiện ngay cả khi chưa chấm
    for (const o of SET.items[0].options) expect(within(list).getByText(o.en)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain(FIND_EXPL);
    const offSpeakers = within(list).getAllByRole("button", { name: /^Không phát được âm thanh từ [a-z]+$/ });
    expect(offSpeakers).toHaveLength(SET.items[0].options.length);
    for (const b of offSpeakers) expect(b).toBeDisabled();
    await user.click(tile("a fake key"));
    await user.click(checkBtn());
    expect(screen.getByText(FEEDBACK_VI.correct)).toBeInTheDocument();
    await user.click(nextBtn());
    // câu sau vẫn ở chế độ thay thế
    const list2 = await screen.findByRole("list", { name: SET.items[1].promptEn });
    for (const o of SET.items[1].options) expect(within(list2).getByText(o.en)).toBeInTheDocument();
    await user.click(tile("a fake sun"));
    await user.click(checkBtn());
    await user.click(screen.getByRole("button", { name: /Xem kết quả/ }));
    expect(await screen.findByText(/Đúng 2\/2 câu · 20\/20 điểm/)).toBeInTheDocument();
    expect(onComplete).toHaveBeenCalledWith({ lessonId: "lesson-99", stars: 3, correct: 2, total: 2 });
  });
});

describe("usePhonicsAudio", () => {
  it("chặn âm đứng riêng và văn bản ngoài bộ âm; phát từ hợp lệ qua playText", async () => {
    const { result } = renderHook(() => usePhonicsAudio(SET));
    for (const bad of ["k", "/k/", "k, k", FIND_EXPL, SET.titleEn, SET.items[0].promptEn, "dog"]) {
      expect(result.current.canPlay(bad)).toBe(false);
      let out: string | undefined;
      await act(async () => {
        out = await result.current.play(bad);
      });
      expect(out).toBe("blocked");
    }
    expect(audioMock.playText).not.toHaveBeenCalled();
    let out: string | undefined;
    await act(async () => {
      out = await result.current.play("key");
    });
    expect(out).toBe("played-file");
    expect(audioMock.playText).toHaveBeenCalledTimes(1);
    expect(audioMock.playText).toHaveBeenLastCalledWith(expect.anything(), "key", expect.anything());
  });

  it("readPrompts: true cho phép đọc đề; unavailable → unavailable = true", async () => {
    const { result } = renderHook(() => usePhonicsAudio(SET, { readPrompts: true }));
    expect(result.current.canPlay(SET.items[0].promptEn)).toBe(true);
    outcome = "unavailable";
    await act(async () => {
      await result.current.play("kite");
    });
    expect(result.current.unavailable).toBe(true);
    expect(result.current.playingText).toBeNull();
  });
});

describe("Component đơn lẻ", () => {
  it("StepBar: aria-current='step' chỉ ở bước hiện tại, bước xong có '(đã xong)'", () => {
    render(<StepBar current="find" labels={{ meet: "Meet", find: "Find", odd: "Odd one out" }} />);
    const items = screen.getAllByRole("listitem");
    expect(items.map((li) => li.getAttribute("aria-current"))).toEqual([null, "step", null]);
    expect(items[0]).toHaveTextContent("(đã xong)");
    expect(items[2]).not.toHaveTextContent("(đã xong)");
  });

  it("SoundCard compact: chip từ gọi onPlay với cả từ; chữ đích không phải nút", async () => {
    const user = userEvent.setup();
    const onPlay = vi.fn();
    render(
      <SoundCard
        variant="compact"
        sound="k"
        words={SET.meet}
        onPlay={onPlay}
        playingText={null}
        audioUnavailable={false}
        canPlay={() => true}
      />
    );
    await user.click(screen.getByRole("button", { name: "Nghe từ: kite" }));
    expect(onPlay).toHaveBeenCalledWith("kite");
    expect(screen.getAllByRole("button")).toHaveLength(2);
  });

  it("PictureTile: showWord=false không hiện chữ; locked không gọi onSelect", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const o = SET.items[0].options[0];
    const props = {
      option: o,
      state: "idle" as const,
      shake: false,
      onSelect,
      onPlay: vi.fn(),
      playing: false,
      audioUnavailable: false,
      canPlay: true,
    };
    const { rerender } = render(<PictureTile {...props} showWord={false} locked={false} />);
    expect(screen.queryByText(o.en)).toBeNull();
    await user.click(screen.getByRole("button", { name: o.alt }));
    expect(onSelect).toHaveBeenCalledWith("a");
    onSelect.mockClear();
    rerender(<PictureTile {...props} showWord locked />);
    expect(screen.getByText(o.en)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: o.alt }));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("FeedbackBar: choosing không hiện giải thích kể cả khi được truyền; Kiểm tra tắt khi chưa chọn", () => {
    const { rerender } = render(
      <FeedbackBar mode="choosing" hasSelection={false} explanationEn="SECRET" onCheck={vi.fn()} onNext={vi.fn()} />
    );
    expect(screen.getByRole("button", { name: FEEDBACK_VI.check })).toBeDisabled();
    expect(screen.queryByText("SECRET")).toBeNull();
    rerender(<FeedbackBar mode="retry" hasSelection={false} explanationEn="SECRET" onCheck={vi.fn()} onNext={vi.fn()} />);
    expect(screen.queryByText("SECRET")).toBeNull();
    rerender(<FeedbackBar mode="correct" hasSelection explanationEn="SECRET" onCheck={vi.fn()} onNext={vi.fn()} isLast />);
    expect(screen.getByText("SECRET")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Xem kết quả/ })).toBeInTheDocument();
  });

  it("PhonicsResult: focus tiêu đề khi hiện, Làm lại gọi onRestart", async () => {
    const user = userEvent.setup();
    const onRestart = vi.fn();
    render(
      <PhonicsResult
        summary={{ correct: 1, total: 2, score: 10, maxScore: 20, stars: 1 }}
        titleEn="Fake sound k"
        onRestart={onRestart}
        backHref="/lessons/?unit=99"
        animate={false}
      />
    );
    expect(screen.getByRole("heading", { name: /Hoàn thành/ })).toHaveFocus();
    expect(screen.getByText(/Đúng 1\/2 câu · 10\/20 điểm/)).toBeInTheDocument();
    expect(screen.queryByText("Kết quả tốt nhất mới!")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Làm lại" }));
    expect(onRestart).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "Về bài học" })).toHaveAttribute("href", expect.stringMatching(/^\/lessons\/?\?unit=99$/));
  });
});

// Remediation run 2026-12-04-phonics-practice: DA-01, DA-02, DA-04, DA-05, DA-06, CR-04, CR-05.
describe("Remediation: hiển thị đủ chữ, tương phản, tên loa", () => {
  const tileProps = (en: string, audioUnavailable = false) => ({
    option: opt("a", en, true),
    state: "correct" as const,
    showWord: true,
    locked: true,
    shake: false,
    onSelect: vi.fn(),
    onPlay: vi.fn(),
    playing: false,
    audioUnavailable,
    canPlay: true,
  });

  it("PictureTile: chữ dưới tranh không truncate, co theo bề rộng thẻ; loa tên 'Nghe từ {từ}'", () => {
    const { container, rerender } = render(<PictureTile {...tileProps("volleyball")} />);
    const word = screen.getByText("volleyball");
    expect(word.closest("li > span")).toHaveAttribute("lang", "en");
    expect(container.querySelector(".truncate")).toBeNull();
    expect(word.style.whiteSpace).toBe("nowrap");
    expect(word.style.fontSize).toContain("cqi");
    expect(screen.getByRole("button", { name: "Nghe từ volleyball" })).toBeEnabled();
    rerender(<PictureTile {...tileProps("volleyball", true)} />);
    expect(screen.getByRole("button", { name: "Không phát được âm thanh từ volleyball" })).toBeDisabled();
  });

  it("chữ đích tô bằng garden-deep (≥4.5:1), giữ gạch chân", () => {
    render(
      <SoundCard variant="full" sound="k" words={SET.meet} onPlay={vi.fn()} playingText={null} audioUnavailable={false} canPlay={() => true} />
    );
    for (const m of Array.from(document.querySelectorAll("mark"))) {
      expect(m.className).toContain("text-garden-deep");
      expect(m.className).not.toContain("text-garden-grass");
      expect(m.className).toContain("underline");
    }
  });

  it("SoundCard full: từ co theo ô, không truncate; lưới theo số từ", async () => {
    const { meetGridLayout } = await import("@/components/phonics/SoundCard");
    expect(meetGridLayout([{ en: "eleven" }, { en: "thirteen" }, { en: "fourteen" }, { en: "fifteen" }]))
      .toEqual({ ul: "grid-cols-2 sm:grid-cols-4", lastSpan: false });
    expect(meetGridLayout([{ en: "brother" }, { en: "sister" }, { en: "grandmother" }]))
      .toEqual({ ul: "grid-cols-2 sm:grid-cols-3", lastSpan: true });
    expect(meetGridLayout([{ en: "kite" }, { en: "bike" }, { en: "kitten" }]))
      .toEqual({ ul: "grid-cols-3", lastSpan: false });
    const words = [
      { en: "brother", asset: "/illustrations/a.svg", alt: "a", marks: [{ start: 5, end: 7 }], position: "end" as const },
      { en: "sister", asset: "/illustrations/b.svg", alt: "b", marks: [{ start: 4, end: 6 }], position: "end" as const },
      { en: "grandmother", asset: "/illustrations/c.svg", alt: "c", marks: [{ start: 9, end: 11 }], position: "end" as const },
    ];
    const { container } = render(
      <SoundCard variant="full" sound="er" words={words} onPlay={vi.fn()} playingText={null} audioUnavailable={false} canPlay={() => true} />
    );
    expect(container.querySelector(".truncate")).toBeNull();
    const items = container.querySelectorAll("li");
    expect(items[2].className).toContain("col-span-2");
    const fit = items[2].querySelector("mark")!.parentElement!.parentElement as HTMLElement;
    expect(fit.style.fontSize).toContain("cqi");
  });

  it("SoundCard compact khi không có âm thanh: nút tắt nhưng chữ không bị làm mờ", () => {
    render(
      <SoundCard variant="compact" sound="k" words={SET.meet} onPlay={vi.fn()} playingText={null} audioUnavailable canPlay={() => true} />
    );
    const chip = screen.getByRole("button", { name: "Không phát được âm thanh: kite" });
    expect(chip).toBeDisabled();
    expect(chip.className).not.toMatch(/opacity/);
    expect(chip.querySelector('[aria-hidden="true"]')!.className).toContain("group-disabled:opacity-50");
  });

  it("StepBar: không cắt nhãn bước (không truncate)", () => {
    const { container } = render(
      <StepBar current="meet" labels={{ meet: "Meet", find: "Find", odd: "Odd one out" }} />
    );
    expect(container.querySelector(".truncate")).toBeNull();
    expect(screen.getByText("Odd one out")).toHaveClass("whitespace-nowrap");
  });

  it("PhonicsResult: hiện thông báo lưu trữ (role=status) khi có", () => {
    render(
      <PhonicsResult
        summary={{ correct: 1, total: 2, score: 10, maxScore: 20, stars: 1 }}
        titleEn="Fake sound k"
        storageMessage="Kết quả luyện âm chỉ giữ tạm trong phiên này."
        onRestart={vi.fn()}
        backHref="/lessons/?unit=99"
        animate={false}
      />
    );
    expect(screen.getByRole("status")).toHaveTextContent("chỉ giữ tạm");
  });

  it("PhonicsClient: message từ onComplete hiện ở màn kết quả", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn(() => ({ isNewBest: false, message: "Dữ liệu luyện âm bị hỏng nên đã khởi tạo lại an toàn." }));
    renderClient(onComplete);
    await goFind(user);
    await user.click(tile("a fake key"));
    await user.click(checkBtn());
    await user.click(nextBtn());
    await user.click(tile("a fake sun"));
    await user.click(checkBtn());
    await user.click(screen.getByRole("button", { name: /Xem kết quả/ }));
    expect(await screen.findByRole("status")).toHaveTextContent("khởi tạo lại an toàn");
  });
});
