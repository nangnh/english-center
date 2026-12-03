// T-15 (REQ-10, REQ-11, REQ-14, REQ-17): component Góc chơi. Từ giả (không phụ thuộc dữ liệu thật).
// playText giả: mọi tiếng đi qua useGameAudio → playText (MG-01).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useCallback, useRef, useState } from "react";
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

import { PairsBoard } from "@/components/games/PairsBoard";
import { GameResult } from "@/components/games/GameResult";
import { GameClock } from "@/components/games/GameClock";
import { useGameAudio } from "@/components/games/useGameAudio";
import { buildBoard } from "@/lib/games/pairs";
import { ListenFindBoard } from "@/components/games/ListenFindBoard";
import { PauseOverlay } from "@/components/games/PauseOverlay";
import { nextItem } from "@/lib/games/listenFind";
import { applyAnswer, createRunState } from "@/lib/games/scoring";
import type { GameWord, LessonId } from "@/types/games";

// Bài giả "lesson-99" không có trong LESSONS → không lấy thêm từ thật.
const FAKE_LESSON = "lesson-99" as LessonId;
const fw = (en: string): GameWord => ({
  lessonId: FAKE_LESSON,
  en,
  asset: `/illustrations/fake-${en}.svg`,
  alt: `a fake ${en}`,
});
const POOL: GameWord[] = [fw("kite"), fw("doll"), fw("ball")];

let outcome: PlayOutcome = "played-file";
let endReason: PlayEndReason = "ended";

beforeEach(() => {
  outcome = "played-file";
  endReason = "ended";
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
  vi.useRealTimers();
});

const noop = () => {};

/** Màn chơi tối giản: khớp cặp → đọc từ qua useGameAudio (như GamePlayClient). */
function PairsHarness({ onAnswer = noop }: { onAnswer?: (c: boolean) => void }) {
  const audio = useGameAudio({ pause: noop, resume: noop, soundOn: false });
  const onMatch = useCallback((w: GameWord) => void audio.play(w.en), [audio]);
  return (
    <PairsBoard
      pool={POOL}
      selection={FAKE_LESSON}
      seed="ui-seed"
      active
      reducedMotion
      onAnswer={onAnswer}
      onMatch={onMatch}
    />
  );
}

function cardButtons() {
  return screen.getAllByRole("button");
}

describe("PairsBoard", () => {
  it("úp: mỗi thẻ là button có tên truy cập 'Thẻ số N', không lộ chữ/tranh", () => {
    render(<PairsHarness />);
    const btns = cardButtons();
    expect(btns.length).toBe(POOL.length * 2);
    btns.forEach((b, i) => expect(b).toHaveAccessibleName(`Thẻ số ${i + 1}`));
    expect(screen.queryByRole("img")).toBeNull();
    for (const w of POOL) expect(screen.queryByText(w.en)).toBeNull();
  });

  it("Tab + Enter lật thẻ; tên truy cập đổi thành chữ (thẻ chữ) hoặc alt tiếng Anh (thẻ tranh)", async () => {
    const user = userEvent.setup();
    render(<PairsHarness />);
    const cards = buildBoard(POOL, FAKE_LESSON, "ui-seed", 0).cards;
    await user.tab();
    expect(cardButtons()[0]).toHaveFocus();
    await user.keyboard("{Enter}");
    const first = cards[0];
    const expectedName = first.face === "word" ? first.word.en : first.word.alt;
    expect(cardButtons()[0]).toHaveAccessibleName(expectedName);
    if (first.face === "picture") {
      const img = within(cardButtons()[0]).getByRole("img");
      expect(img).toHaveAttribute("alt", first.word.alt);
      expect(img).toHaveAttribute("src", first.word.asset);
    }
  });

  it("Tab + Space lật thẻ thứ hai khớp → onAnswer(true) và playText giả được gọi với đúng từ", async () => {
    const user = userEvent.setup();
    const onAnswer = vi.fn();
    render(<PairsHarness onAnswer={onAnswer} />);
    const cards = buildBoard(POOL, FAKE_LESSON, "ui-seed", 0).cards;
    const first = cards[0];
    const partner = cards.findIndex((c) => c.pairKey === first.pairKey && c.face !== first.face);
    expect(partner).toBeGreaterThan(0);

    await user.tab();
    await user.keyboard(" ");
    for (let i = 0; i < partner; i += 1) await user.tab();
    expect(cardButtons()[partner]).toHaveFocus();
    await user.keyboard(" ");

    expect(onAnswer).toHaveBeenCalledWith(true);
    await vi.waitFor(() => expect(audioMock.playText).toHaveBeenCalledTimes(1));
    expect(audioMock.playText.mock.calls[0][1]).toBe(first.word.en);
    // Hai thẻ đã khớp vẫn mở.
    const names = [first, cards[partner]].map((c) => (c.face === "word" ? c.word.en : c.word.alt));
    expect(cardButtons()[0]).toHaveAccessibleName(names[0]);
    expect(cardButtons()[partner]).toHaveAccessibleName(names[1]);
  });

  it("lật hai thẻ không khớp → onAnswer(false), không phát tiếng", async () => {
    const user = userEvent.setup();
    const onAnswer = vi.fn();
    render(<PairsHarness onAnswer={onAnswer} />);
    const cards = buildBoard(POOL, FAKE_LESSON, "ui-seed", 0).cards;
    const other = cards.findIndex((c) => c.pairKey !== cards[0].pairKey);
    await user.click(cardButtons()[0]);
    await user.click(cardButtons()[other]);
    expect(onAnswer).toHaveBeenCalledWith(false);
    expect(onAnswer).not.toHaveBeenCalledWith(true);
    await act(async () => {
      await Promise.resolve();
    });
    expect(audioMock.playText).not.toHaveBeenCalled();
  });

  it("active=false (chưa Go!/tạm dừng): không lật được", async () => {
    const user = userEvent.setup();
    const onAnswer = vi.fn();
    render(
      <PairsBoard
        pool={POOL}
        selection={FAKE_LESSON}
        seed="ui-seed"
        active={false}
        reducedMotion
        onAnswer={onAnswer}
        onMatch={noop}
      />
    );
    await user.click(cardButtons()[0]);
    expect(cardButtons()[0]).toHaveAccessibleName("Thẻ số 1");
  });
});

// ---------------- GameResult ----------------

function minHeightPx(el: Element): number {
  const m = [...el.classList].map((c) => /^min-h-\[(\d+)px\]$/.exec(c)).filter(Boolean);
  return Math.max(0, ...m.map((x) => Number(x![1])));
}
const TEXT_RANK = ["text-sm", "text-base", "text-lg", "text-xl", "text-2xl", "text-3xl", "text-4xl"];
function textRank(el: Element): number {
  return Math.max(-1, ...[...el.classList].map((c) => TEXT_RANK.indexOf(c)));
}

describe("GameResult", () => {
  it("nút 'Chơi lại' là điều khiển lớn nhất (cao nhất, chữ to nhất, full width) và được focus sẵn", () => {
    const onPlayAgain = vi.fn();
    render(<GameResult score={120} correct={9} stars={2} newRecord={false} onPlayAgain={onPlayAgain} />);
    const again = screen.getByRole("button", { name: "Chơi lại" });
    expect(again).toHaveFocus();
    const controls = [...screen.getAllByRole("button"), ...screen.getAllByRole("link")].filter((c) => c !== again);
    expect(controls.length).toBeGreaterThan(0);
    expect(again).toHaveClass("w-full");
    for (const c of controls) {
      expect(minHeightPx(again)).toBeGreaterThan(minHeightPx(c));
      expect(textRank(again)).toBeGreaterThan(textRank(c));
    }
    expect(screen.getByRole("link", { name: "Về Góc chơi" })).toHaveAttribute("href", expect.stringMatching(/^\/games\/?$/));
  });

  it("bấm 'Chơi lại' gọi onPlayAgain", async () => {
    const user = userEvent.setup();
    const onPlayAgain = vi.fn();
    render(<GameResult score={0} correct={0} stars={1} newRecord={false} onPlayAgain={onPlayAgain} />);
    await user.click(screen.getByRole("button", { name: "Chơi lại" }));
    expect(onPlayAgain).toHaveBeenCalledTimes(1);
  });

  it.each([1, 2, 3] as const)("hiện %i/3 sao", (stars) => {
    render(<GameResult score={10} correct={1} stars={stars} newRecord={false} onPlayAgain={noop} />);
    const el = screen.getByRole("img", { name: `${stars}/3 sao` });
    const spans = [...el.querySelectorAll("span")];
    expect(spans.length).toBe(3);
    expect(spans.filter((s) => !s.className.includes("opacity-25")).length).toBe(stars);
  });

  it("điểm và số đúng hiển thị; 'Time's up!' là tiêu đề", () => {
    render(<GameResult score={135} correct={11} stars={3} newRecord={false} onPlayAgain={noop} />);
    expect(screen.getByRole("heading", { name: "Time's up!" })).toBeInTheDocument();
    expect(screen.getByText("135")).toBeInTheDocument();
    expect(screen.getByText("11")).toBeInTheDocument();
  });

  it("'New record!' chỉ hiện khi newRecord", () => {
    const { rerender } = render(
      <GameResult score={50} correct={5} stars={2} newRecord={false} onPlayAgain={noop} />
    );
    expect(screen.queryByText("New record!")).toBeNull();
    rerender(<GameResult score={50} correct={5} stars={2} newRecord onPlayAgain={noop} />);
    expect(screen.getByText("New record!")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("New record!");
  });
});

// ---------------- GameClock ----------------

describe("GameClock", () => {
  it("role timer, aria-label tiếng Việt theo số giây còn lại, aria-live off", () => {
    render(<GameClock remainingSeconds={41.2} isLow={false} />);
    const timer = screen.getByRole("timer");
    expect(timer).toHaveAttribute("aria-label", "Còn lại 42 giây");
    expect(timer).toHaveAttribute("aria-live", "off");
    expect(timer).toHaveAccessibleName("Còn lại 42 giây");
  });

  it("ít giờ: báo một lần qua vùng polite; không âm giây", () => {
    const { rerender } = render(<GameClock remainingSeconds={9} isLow />);
    expect(screen.getByRole("timer")).toHaveAttribute("aria-label", "Còn lại 9 giây");
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent("Còn lại 10 giây");
    rerender(<GameClock remainingSeconds={-3} isLow />);
    expect(screen.getByRole("timer")).toHaveAttribute("aria-label", "Còn lại 0 giây");
  });
});

// ---------------- ListenFindBoard ----------------


/** Màn chơi tối giản: useGameAudio thật (playText giả) + chấm điểm thật. */
function ListenHarness({ onAnswerSpy = noop }: { onAnswerSpy?: (c: boolean, ms: number) => void }) {
  const audio = useGameAudio({ pause: noop, resume: noop, soundOn: false });
  const [run, setRun] = useState(createRunState);
  const elapsed = useRef(0);
  return (
    <>
      <output data-testid="score">{run.score}</output>
      <ListenFindBoard
        pool={POOL}
        seed="lf-seed"
        active
        autoPlay
        reducedMotion
        audio={audio}
        getPlayElapsedMs={() => (elapsed.current += 100)}
        onAnswer={(correct, responseMs) => {
          onAnswerSpy(correct, responseMs);
          setRun((s) => applyAnswer(s, { correct, responseMs }).state);
        }}
      />
    </>
  );
}

const score = () => Number(screen.getByTestId("score").textContent);
const firstItem = () => nextItem(POOL, "lf-seed:0", null)!;

describe("ListenFindBoard", () => {
  it("vào câu: tự phát đúng từ qua playText; 3 tranh là button có tên truy cập = alt tiếng Anh", async () => {
    render(<ListenHarness />);
    const item = firstItem();
    await vi.waitFor(() => expect(audioMock.playText).toHaveBeenCalled());
    expect(audioMock.playText.mock.calls[0][1]).toBe(item.target.en);
    expect(item.options.length).toBe(3);
    for (const o of item.options) {
      expect(screen.getByRole("button", { name: o.alt })).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: "Nghe lại" })).toBeInTheDocument();
    // Phát được → không lộ chữ của từ.
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByText(item.target.en)).toBeNull();
  });

  it("outcome 'unavailable' → hiện chữ của chính từ (chế độ chữ), không tự trừ điểm", async () => {
    outcome = "unavailable";
    endReason = "unavailable";
    const spy = vi.fn();
    render(<ListenHarness onAnswerSpy={spy} />);
    const item = firstItem();
    await vi.waitFor(() => expect(audioMock.playText).toHaveBeenCalled());
    const shown = await screen.findByText(item.target.en);
    expect(shown).toHaveAttribute("lang", "en");
    expect(spy).not.toHaveBeenCalled();
    expect(score()).toBe(0);
  });

  it("chế độ chữ: chọn sai không làm giảm điểm; chọn đúng vẫn được cộng điểm", async () => {
    outcome = "unavailable";
    endReason = "unavailable";
    const user = userEvent.setup();
    render(<ListenHarness />);
    const item = firstItem();
    await screen.findByText(item.target.en);

    const wrongOpt = item.options.find((o) => o.en !== item.target.en)!;
    await user.click(screen.getByRole("button", { name: wrongOpt.alt }));
    expect(score()).toBe(0);

    await user.click(screen.getByRole("button", { name: item.target.alt }));
    const afterCorrect = score();
    expect(afterCorrect).toBeGreaterThan(0);

    // Câu kế tiếp (sau nhịp ngắn), vẫn chế độ chữ; chọn sai → điểm giữ nguyên.
    const next = nextItem(POOL, "lf-seed:1", item.itemId)!;
    await screen.findByText(next.target.en, {}, { timeout: 2000 });
    const wrongNext = next.options.find((o) => o.en !== next.target.en)!;
    await user.click(screen.getByRole("button", { name: wrongNext.alt }));
    expect(score()).toBe(afterCorrect);
  });
});

// ---------------- CR-01: khóa bàn khi đang đọc ----------------

/** playText giả giữ lượt phát tới khi test gọi finish() (onEnded). */
function holdPlayback() {
  const pending: Array<(r: PlayEndReason) => void> = [];
  audioMock.playText.mockImplementation(
    (_env: unknown, _text: string, opts?: { onEnded?: (r: PlayEndReason) => void }) => {
      if (opts?.onEnded) pending.push(opts.onEnded);
      return Promise.resolve("played-file" as PlayOutcome);
    }
  );
  return {
    pending,
    finish: async () => {
      await act(async () => {
        pending.splice(0).forEach((fn) => fn("ended"));
        await Promise.resolve();
      });
    },
  };
}

/** Như GamePlayClient: reading = audio.playing; mỗi lần khớp thì đọc từ. */
function ReadingPairsHarness({ onAnswer }: { onAnswer: (c: boolean) => void }) {
  const audio = useGameAudio({ pause: noop, resume: noop, soundOn: false });
  const { play } = audio;
  const onMatch = useCallback((w: GameWord) => void play(w.en), [play]);
  return (
    <PairsBoard
      pool={POOL}
      selection={FAKE_LESSON}
      seed="ui-seed"
      active
      reading={audio.playing}
      reducedMotion
      onAnswer={onAnswer}
      onMatch={onMatch}
    />
  );
}

describe("CR-01: khóa bàn khi đang đọc", () => {
  it("Lật thẻ: sau khi khớp, đang đọc từ thì không lật được thẻ khác; đọc xong thì lật được", async () => {
    const pb = holdPlayback();
    const user = userEvent.setup();
    const onAnswer = vi.fn();
    render(<ReadingPairsHarness onAnswer={onAnswer} />);
    const cards = buildBoard(POOL, FAKE_LESSON, "ui-seed", 0).cards;
    const partner = cards.findIndex((c) => c.pairKey === cards[0].pairKey && c.face !== cards[0].face);
    await user.click(cardButtons()[0]);
    await user.click(cardButtons()[partner]);
    expect(onAnswer).toHaveBeenCalledWith(true);
    await vi.waitFor(() => expect(pb.pending.length).toBe(1));

    const other = cards.findIndex((_, i) => i !== 0 && i !== partner);
    expect(cardButtons()[other]).toBeDisabled();
    await user.click(cardButtons()[other]);
    expect(cardButtons()[other]).toHaveAccessibleName(`Thẻ số ${other + 1}`);

    await pb.finish();
    expect(cardButtons()[other]).toBeEnabled();
    await user.click(cardButtons()[other]);
    expect(cardButtons()[other]).not.toHaveAccessibleName(`Thẻ số ${other + 1}`);
  });

  it("Nghe và tìm: đang phát thì tranh bị khóa, nút Nghe lại vẫn bấm được; tốc độ tính từ lúc phát xong", async () => {
    const pb = holdPlayback();
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<ListenHarness onAnswerSpy={spy} />);
    const item = firstItem();
    await vi.waitFor(() => expect(pb.pending.length).toBe(1));

    const target = screen.getByRole("button", { name: item.target.alt });
    expect(target).toBeDisabled();
    await user.click(target);
    expect(spy).not.toHaveBeenCalled();

    const replay = screen.getByRole("button", { name: "Nghe lại" });
    expect(replay).toBeEnabled();
    await user.click(replay);
    await vi.waitFor(() => expect(audioMock.playText).toHaveBeenCalledTimes(2));

    await pb.finish();
    expect(target).toBeEnabled();
    await user.click(target);
    // getPlayElapsedMs giả tăng 100 ms mỗi lần gọi: mốc đặt lúc phát xong, lúc chọn là lần gọi kế.
    expect(spy).toHaveBeenCalledWith(true, 100);
  });
});

// ---------------- CR-04: PauseOverlay giữ focus ----------------

describe("PauseOverlay", () => {
  it("focus sẵn 'Tiếp tục'; Tab/Shift+Tab chỉ đi vòng trong lớp phủ", async () => {
    const user = userEvent.setup();
    render(
      <>
        <a href="/games/">phía sau</a>
        <PauseOverlay open onResume={noop} />
        <button type="button">nút phía sau</button>
      </>
    );
    const resume = screen.getByRole("button", { name: "Tiếp tục" });
    const hub = within(screen.getByRole("dialog")).getByRole("link", { name: "Về Góc chơi" });
    expect(resume).toHaveFocus();
    await user.tab();
    expect(hub).toHaveFocus();
    await user.tab();
    expect(resume).toHaveFocus();
    await user.tab({ shift: true });
    expect(hub).toHaveFocus();
    await user.tab({ shift: true });
    expect(resume).toHaveFocus();
  });

  it("Esc gọi onResume", async () => {
    const user = userEvent.setup();
    const onResume = vi.fn();
    render(<PauseOverlay open onResume={onResume} />);
    await user.keyboard("{Escape}");
    expect(onResume).toHaveBeenCalledTimes(1);
  });
});
