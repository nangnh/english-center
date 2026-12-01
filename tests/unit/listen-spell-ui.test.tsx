import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PlayClient } from "@/components/PlayClient";
import { ListenSpellRenderer } from "@/components/renderers/ListenSpellRenderer";
import { STORAGE_KEY } from "@/lib/storage";
import { buildListenSpellTiles } from "@/lib/listenSpell";
import { playText } from "@/lib/audio";
import { speak } from "@/lib/speech";
import type { Answer, ListenSpellQuestion } from "@/types";

// T-11 (listen-and-spell): test UI với câu giả hai biến thể (chưa có câu listen-spell
// trong src/data). REQ-6 (không lộ trước khi nộp), REQ-7 (bàn phím, nút nộp),
// REQ-11 (đề thay thế), REQ-12 (sau khi nộp), REQ-15 (lang="en"), CT-01.
//
// Mock (giống sentence-builder-ui.test.tsx / listening-no-leak.test.tsx):
//  - @/data: getQuestion trả câu giả cho id "ls-t-*", id khác giữ nguyên.
//  - @/lib/session: param "ls-sentence" / "ls-word" -> vòng lesson-14 chỉ gồm một câu giả.
//  - @/lib/audio: playText giả để kiểm văn bản phát và giả lập lỗi (unavailable).
//  - @/lib/speech, @/lib/audioManifest, @/lib/sound: không phát gì thật.

const fake = vi.hoisted(() => {
  const sentence = {
    id: "ls-t-sentence",
    kind: "listen-spell",
    variant: "sentence",
    topic: "family",
    difficulty: 2,
    lessonId: "lesson-14",
    promptEn: "Listen and spell.",
    explanationEn: "This is my grandmother.",
    answerEn: "grandmother",
    speechTextEn: "This is my grandmother.",
    hintAsset: "/illustrations/family-grandmother.svg",
    hintAlt: "An older woman with gray hair and glasses.",
    readingFallback: { promptEn: "Look and spell." },
  };
  const word = {
    id: "ls-t-word",
    kind: "listen-spell",
    variant: "word",
    topic: "family",
    difficulty: 2,
    lessonId: "lesson-08",
    promptEn: "Listen and spell.",
    explanationEn: "This is a volleyball.",
    answerEn: "volleyball",
    speechTextEn: "volleyball",
    hintAsset: "/illustrations/volleyball.svg",
    hintAlt: "A white volleyball.",
    readingFallback: { promptEn: "Look and spell." },
  };
  return { sentence, word } as const;
});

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

vi.mock("@/lib/sound", async (orig) => {
  const actual = await orig<typeof import("@/lib/sound")>();
  return { ...actual, playCorrectSound: vi.fn(), playWrongSound: vi.fn() };
});

vi.mock("@/data", async (orig) => {
  const actual = await orig<typeof import("@/data")>();
  return {
    ...actual,
    getQuestion: (id: string) =>
      id === fake.sentence.id
        ? fake.sentence
        : id === fake.word.id
        ? fake.word
        : actual.getQuestion(id),
  };
});

vi.mock("@/lib/session", async (orig) => {
  const actual = await orig<typeof import("@/lib/session")>();
  return {
    ...actual,
    resolvePlayParam: (param: string) =>
      param === "ls-sentence"
        ? {
            mode: "round" as const,
            roundId: "lesson-14",
            questionIds: [fake.sentence.id],
            titleVi: "Bài 14",
          }
        : param === "ls-word"
        ? {
            mode: "round" as const,
            roundId: "lesson-08",
            questionIds: [fake.word.id],
            titleVi: "Bài 8",
          }
        : actual.resolvePlayParam(param),
  };
});

const SENTENCE = fake.sentence as unknown as ListenSpellQuestion;
const WORD = fake.word as unknown as ListenSpellQuestion;

const mockedPlayText = vi.mocked(playText);
const mockedSpeak = vi.mocked(speak);

type User = ReturnType<typeof userEvent.setup>;

// ---------- helpers ----------

function pool() {
  return screen.getByRole("list", { name: "Chữ cái để chọn" });
}
function seedButtons(): HTMLButtonElement[] {
  return within(pool()).getAllByRole("button") as HTMLButtonElement[];
}
function seedLetters(): string[] {
  return seedButtons().map((b) => (b.getAttribute("aria-label") ?? "").replace(/^Chữ /, ""));
}
/** Hạt đầu tiên còn bấm được mang chữ `letter`. */
function freeSeed(letter: string): HTMLButtonElement {
  const btn = seedButtons().find(
    (b) => b.getAttribute("aria-label") === `Chữ ${letter}` && !b.disabled
  );
  if (!btn) throw new Error(`không còn hạt chữ ${letter}`);
  return btn;
}
function slotGroup() {
  return screen.getByRole("group", { name: /^Từ cần ghép/ });
}
function slotButtons(): HTMLButtonElement[] {
  return within(slotGroup()).getAllByRole("button") as HTMLButtonElement[];
}
/** Chữ trong từng ô ("" nếu trống), đọc từ nội dung hiển thị. */
function slotText(): string[] {
  return slotButtons().map((b) => b.textContent ?? "");
}
function submitBtn() {
  return screen.getByRole("button", { name: "Kiểm tra" });
}
function listenButtons() {
  return screen.queryAllByRole("button", { name: /Nghe phát âm tiếng Anh/ });
}
function activeAttempt() {
  const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
  return saved.attempts?.find((a: { id: string }) => a.id === saved.activeAttemptId);
}

async function setup(param: "ls-sentence" | "ls-word") {
  const user = userEvent.setup();
  const view = render(<PlayClient param={param} />);
  await screen.findByRole("list", { name: "Chữ cái để chọn" });
  return { user, view };
}

/** Bấm phím (Enter) trên các hạt theo đúng chữ, mỗi lần focus vào hạt rồi nhấn phím. */
async function keyPlace(user: User, word: string, key = "{Enter}") {
  for (const ch of word) {
    freeSeed(ch).focus();
    await user.keyboard(key);
  }
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function wholeWord(w: string) {
  return new RegExp(`(?<![A-Za-z])${escapeRe(w)}(?![A-Za-z])`, "i");
}
function sentenceWords(q: ListenSpellQuestion): string[] {
  return q.speechTextEn
    .replace(/[.?!]+$/, "")
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * REQ-6 / CT-01: trước khi nộp, DOM (gồm alt/aria-label/title) không chứa answerEn
 * liền khối, speechTextEn, hintAlt hay bất kỳ từ nào của câu. Bỏ thuộc tính src của
 * ảnh (đường dẫn tranh có tên từ, vd family-grandmother.svg) trước khi so.
 */
function expectNoLeak(container: HTMLElement, q: ListenSpellQuestion) {
  const html = container.innerHTML.replace(/\ssrc="[^"]*"/g, "");
  const lower = html.toLowerCase();
  expect(lower).not.toContain(q.answerEn.toLowerCase());
  expect(lower).not.toContain(q.speechTextEn.toLowerCase());
  expect(lower).not.toContain(q.hintAlt.toLowerCase());
  for (const w of sentenceWords(q)) {
    expect(html, `từ "${w}" của câu`).not.toMatch(wholeWord(w));
  }
  // Văn bản ẩn cho trình đọc màn hình, kiểm riêng từng thuộc tính.
  for (const el of Array.from(container.querySelectorAll("*"))) {
    for (const attr of ["alt", "aria-label", "title"]) {
      const v = el.getAttribute(attr);
      if (!v) continue;
      expect(v.toLowerCase()).not.toContain(q.answerEn.toLowerCase());
      expect(v).not.toContain(q.hintAlt);
      for (const w of sentenceWords(q)) expect(v).not.toMatch(wholeWord(w));
    }
  }
}

describe("listen-spell UI (câu giả: grandmother nghe-câu, volleyball nghe-từ)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockedPlayText.mockReset();
    mockedPlayText.mockImplementation(async () => "played-file");
    mockedSpeak.mockClear();
  });
  afterEach(() => cleanup());

  it("thứ tự hạt ban đầu khác từ đích và ổn định theo id câu", () => {
    for (const q of [SENTENCE, WORD]) {
      const order = buildListenSpellTiles(q).map((t) => t.letter).join("");
      expect(order).not.toBe(q.answerEn);
      expect([...order].sort().join("")).toBe([...q.answerEn].sort().join(""));
      expect(buildListenSpellTiles(q).map((t) => t.letter).join("")).toBe(order);
    }
  });

  describe("trước khi nộp (REQ-6, CT-01)", () => {
    it("nghe-câu: chỉ đề bài, loa, viên che không chữ, ô trống và hạt đã xáo; không lộ chữ, không tranh", async () => {
      const { view } = await setup("ls-sentence");
      const { container } = view;

      expectNoLeak(container, SENTENCE);
      expect(container.querySelectorAll("img")).toHaveLength(0);
      expect(container.querySelectorAll("svg title, svg desc")).toHaveLength(0);

      // Đề bài tiếng Anh có lang="en" (REQ-15).
      const prompt = screen.getByText(SENTENCE.promptEn as string);
      expect(prompt.closest("[lang='en']")).not.toBeNull();

      // Viên che: số từ khác từ đích, không có chữ.
      const masks = container.querySelectorAll(".eg-ls-mask");
      expect(masks).toHaveLength(sentenceWords(SENTENCE).length - 1);
      masks.forEach((m) => expect(m.textContent).toBe(""));

      // Ô trả lời: đủ số chữ, đều trống.
      expect(slotText()).toEqual(Array(SENTENCE.answerEn.length).fill(""));
      // Hạt theo thứ tự xáo, khác từ đích.
      expect(seedLetters().join("")).not.toBe(SENTENCE.answerEn);
      expect(seedLetters().join("")).toBe(
        buildListenSpellTiles(SENTENCE).map((t) => t.letter).join("")
      );

      // Hai nút loa, tên truy cập mặc định (không chứa văn bản phát); không tự phát.
      expect(listenButtons().length).toBeGreaterThanOrEqual(1);
      expect(mockedPlayText).not.toHaveBeenCalled();
      expect(mockedSpeak).not.toHaveBeenCalled();
    });

    it("nghe-từ: không lộ từ, không viên che, không tranh", async () => {
      const { view } = await setup("ls-word");
      expectNoLeak(view.container, WORD);
      expect(view.container.querySelectorAll("img")).toHaveLength(0);
      expect(view.container.querySelectorAll(".eg-ls-mask")).toHaveLength(0);
      expect(slotButtons()).toHaveLength(WORD.answerEn.length);
      expect(seedLetters().join("")).not.toBe(WORD.answerEn);
    });

    it("bấm loa phát đúng speechTextEn qua playText (MG-01)", async () => {
      const { user } = await setup("ls-sentence");
      const buttons = [
        ...listenButtons(),
        ...screen.queryAllByRole("button", { name: "Nghe lại" }),
      ];
      expect(buttons.length).toBeGreaterThanOrEqual(1);
      for (const b of buttons) await user.click(b);
      await waitFor(() => expect(mockedPlayText).toHaveBeenCalledTimes(buttons.length));
      for (const call of mockedPlayText.mock.calls) expect(call[1]).toBe(SENTENCE.speechTextEn);
      expect(mockedSpeak).not.toHaveBeenCalled();
    });

    it("ghép dở rồi vẫn không lộ (chữ đã đặt nằm rời trong từng ô)", async () => {
      const { user, view } = await setup("ls-word");
      await keyPlace(user, "volleybal");
      expect(slotText().join("")).toBe("volleybal");
      expectNoLeak(view.container, WORD);
    });
  });

  describe("bàn phím và nút nộp (REQ-7)", () => {
    it("nút Kiểm tra bị khóa khi chưa đủ ô, bật khi đủ", async () => {
      const { user } = await setup("ls-word");
      expect(submitBtn()).toBeDisabled();
      await keyPlace(user, "v");
      expect(slotText().filter(Boolean)).toHaveLength(1);
      expect(submitBtn()).toBeDisabled();
      await keyPlace(user, "olleyba");
      expect(submitBtn()).toBeDisabled();
      await keyPlace(user, "ll");
      expect(slotText().join("")).toBe("volleyball");
      expect(submitBtn()).toBeEnabled();
      // Trả một chữ -> lại thiếu ô -> khóa.
      slotButtons()[3].focus();
      await user.keyboard("{Enter}");
      expect(slotText()[3]).toBe("");
      expect(submitBtn()).toBeDisabled();
    });

    it("Tab + Enter/Space đặt chữ, bấm ô trả chữ, chọn ô trống khác, ghép lại và nộp được 10 điểm", async () => {
      const { user } = await setup("ls-sentence");
      const answer = SENTENCE.answerEn;

      // Tab tới hạt đầu tiên của kho.
      const first = seedButtons()[0];
      for (let i = 0; i < 40 && document.activeElement !== first; i += 1) await user.tab();
      expect(document.activeElement).toBe(first);
      const firstLetter = seedLetters()[0];
      await user.keyboard("{Enter}");
      expect(slotText()[0]).toBe(firstLetter);
      expect(seedButtons()[0]).toBeDisabled();
      // Focus tự chuyển sang hạt còn lại kế tiếp; Space đặt vào ô 2.
      expect(document.activeElement).toBe(seedButtons()[1]);
      const secondLetter = seedLetters()[1];
      await user.keyboard(" ");
      expect(slotText().slice(0, 2)).toEqual([firstLetter, secondLetter]);

      // Bấm ô 1 (có chữ) bằng bàn phím -> trả chữ về kho, ô 1 thành ô đang chọn.
      slotButtons()[0].focus();
      await user.keyboard("{Enter}");
      expect(slotText()[0]).toBe("");
      expect(seedButtons()[0]).toBeEnabled();
      expect(slotButtons()[0]).toHaveAttribute("aria-pressed", "true");

      // Chọn ô trống khác (ô 5) rồi đặt chữ: chữ vào đúng ô 5.
      slotButtons()[4].focus();
      await user.keyboard(" ");
      expect(slotButtons()[4]).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByText("Đang chọn ô số 5")).toBeInTheDocument();
      freeSeed(answer[4]).focus();
      await user.keyboard("{Enter}");
      expect(slotText()[4]).toBe(answer[4]);

      // Trả hết chữ bằng bàn phím rồi ghép lại đúng thứ tự.
      for (let i = 0; i < answer.length; i += 1) {
        if (slotText()[i] !== "") {
          slotButtons()[i].focus();
          await user.keyboard("{Enter}");
        }
      }
      expect(slotText()).toEqual(Array(answer.length).fill(""));
      slotButtons()[0].focus();
      await user.keyboard("{Enter}");
      await keyPlace(user, answer, " ");
      expect(slotText().join("")).toBe(answer);

      // Nộp bằng bàn phím.
      submitBtn().focus();
      await user.keyboard("{Enter}");
      expect(await screen.findByText(/Tuyệt vời/)).toBeInTheDocument();
      expect(screen.getByText(/⭐ 10/)).toBeInTheDocument();
      expect(activeAttempt().evaluationsById[SENTENCE.id]).toMatchObject({
        correct: true,
        score: 10,
      });
    });
  });

  describe("đề thay thế khi không phát được âm thanh (REQ-11, CT-01)", () => {
    it("có nút chuyển trước khi lỗi; playText unavailable -> chuyển sang tranh, giữ ô đã đặt, không lộ chữ, ghép đúng được 10 điểm", async () => {
      mockedPlayText.mockImplementation(async () => "unavailable");
      const { user, view } = await setup("ls-sentence");
      const answer = SENTENCE.answerEn;
      expect(
        screen.getByRole("button", { name: "Không nghe được? Dùng tranh thay thế" })
      ).toBeInTheDocument();

      await keyPlace(user, answer.slice(0, 3));
      expect(slotText().slice(0, 3)).toEqual([...answer.slice(0, 3)]);

      await user.click(listenButtons()[0]);
      // Thông báo tiếng Việt của đề thay thế.
      expect(
        await screen.findByText("(Đây là bài nhìn tranh thay thế, không phải bài nghe.)")
      ).toBeInTheDocument();
      expect(activeAttempt().audioFallbackIds).toContain(SENTENCE.id);

      // Tranh hiện (CT-01: alt rỗng + aria-hidden trước khi nộp), đề thay thế lang="en".
      const imgs = view.container.querySelectorAll("img");
      expect(imgs).toHaveLength(1);
      expect(imgs[0].getAttribute("src")).toBe(SENTENCE.hintAsset);
      expect(imgs[0].getAttribute("alt")).toBe("");
      expect(imgs[0].getAttribute("aria-hidden")).toBe("true");
      const fb = screen.getByText(SENTENCE.readingFallback.promptEn);
      expect(fb.closest("[lang='en']")).not.toBeNull();
      expect(listenButtons()).toHaveLength(0);

      // Ô đã đặt giữ nguyên, không lộ chữ của câu.
      expect(slotText().slice(0, 3)).toEqual([...answer.slice(0, 3)]);
      expectNoLeak(view.container, SENTENCE);

      await keyPlace(user, answer.slice(3));
      expect(slotText().join("")).toBe(answer);
      await user.click(submitBtn());
      expect(await screen.findByText(/Tuyệt vời/)).toBeInTheDocument();
      expect(screen.getByText(/⭐ 10/)).toBeInTheDocument();
      expect(activeAttempt().evaluationsById[SENTENCE.id].score).toBe(10);
    });

    it("bấm 'Không nghe được?' chuyển sang đề thay thế; nghe-từ vẫn không lộ từ", async () => {
      const { user, view } = await setup("ls-word");
      await user.click(
        screen.getByRole("button", { name: "Không nghe được? Dùng tranh thay thế" })
      );
      expect(
        await screen.findByText("(Đây là bài nhìn tranh thay thế, không phải bài nghe.)")
      ).toBeInTheDocument();
      expect(activeAttempt().audioFallbackIds).toContain(WORD.id);
      expect(view.container.querySelector("img")?.getAttribute("src")).toBe(WORD.hintAsset);
      expectNoLeak(view.container, WORD);
      expect(mockedPlayText).not.toHaveBeenCalled();
    });

    it("renderer riêng: chế độ thay thế không có hintAlt/answerEn/speechTextEn trong DOM", () => {
      function Harness() {
        const [draft, setDraft] = React.useState<Answer | undefined>(undefined);
        return (
          <ListenSpellRenderer
            question={SENTENCE}
            draft={draft}
            onDraftChange={setDraft}
            locked={false}
            audioFallback
            onUseFallback={() => {}}
          />
        );
      }
      const { container } = render(<Harness />);
      expectNoLeak(container, SENTENCE);
      expect(container.querySelector("img")?.getAttribute("alt")).toBe("");
    });
  });

  describe("sau khi nộp (REQ-12, REQ-15)", () => {
    it("nghe-câu: hiện câu nguồn (lang=en), từ đích, tranh có alt đúng, Nghe lại phát cả câu", async () => {
      const { user, view } = await setup("ls-sentence");
      await keyPlace(user, SENTENCE.answerEn);
      await user.click(submitBtn());
      await screen.findByText(/Tuyệt vời/);

      const line = view.container.querySelector(".eg-ls-result-line") as HTMLElement;
      expect(line).not.toBeNull();
      expect(line.getAttribute("lang")).toBe("en");
      // Mỗi từ là một viên riêng, dấu câu cuối nằm ngoài viên: ghép lại đúng câu nguồn.
      const pieces = Array.from(line.children).map((el) =>
        (el.textContent ?? "").replace(/✓/g, "").trim()
      );
      expect(pieces.slice(0, -1).join(" ") + pieces[pieces.length - 1]).toBe(
        SENTENCE.speechTextEn
      );
      for (const w of sentenceWords(SENTENCE)) {
        expect(within(line).getByText(w, { exact: true })).toBeInTheDocument();
      }

      const img = screen.getByRole("img", { name: SENTENCE.hintAlt });
      expect(img.getAttribute("src")).toBe(SENTENCE.hintAsset);
      expect(img.closest("[lang='en']")).not.toBeNull();

      const replay = screen.getAllByRole("button", { name: "Nghe lại" });
      expect(replay).toHaveLength(1);
      mockedPlayText.mockClear();
      await user.click(replay[0]);
      await waitFor(() => expect(mockedPlayText).toHaveBeenCalledTimes(1));
      expect(mockedPlayText.mock.calls[0][1]).toBe(SENTENCE.speechTextEn);
      expect(mockedSpeak).not.toHaveBeenCalled();
    });

    it("nghe-từ: hiện từ đích, tranh alt đúng, giải thích lang=en, Nghe lại phát từ đích", async () => {
      const { user, view } = await setup("ls-word");
      await keyPlace(user, WORD.answerEn);
      await user.click(submitBtn());
      await screen.findByText(/Tuyệt vời/);

      const line = view.container.querySelector(".eg-ls-result-line") as HTMLElement;
      expect(line.getAttribute("lang")).toBe("en");
      expect(within(line).getByText(WORD.answerEn)).toBeInTheDocument();
      expect(screen.getByRole("img", { name: WORD.hintAlt }).getAttribute("src")).toBe(
        WORD.hintAsset
      );
      const expl = screen.getByText(WORD.explanationEn as string);
      expect(expl.closest("[lang='en']")).not.toBeNull();

      mockedPlayText.mockClear();
      const replay = screen.getAllByRole("button", { name: "Nghe lại" });
      expect(replay).toHaveLength(1);
      await user.click(replay[0]);
      await waitFor(() => expect(mockedPlayText).toHaveBeenCalledTimes(1));
      expect(mockedPlayText.mock.calls[0][1]).toBe(WORD.answerEn);
    });

    it("sai lần 1: mời Thử lại, chưa mở câu/tranh; sai lần 2: chấm 0 điểm và mở câu + tranh", async () => {
      const { user, view } = await setup("ls-sentence");
      const wrong = [...SENTENCE.answerEn].reverse().join("");
      await keyPlace(user, wrong);
      await user.click(submitBtn());
      const retry = await screen.findByRole("button", { name: /Thử lại/ });
      expect(view.container.querySelector(".eg-ls-result-line")).toBeNull();
      expect(view.container.querySelectorAll("img")).toHaveLength(0);
      expectNoLeak(view.container, SENTENCE);

      await user.click(retry);
      await keyPlace(user, wrong);
      await user.click(submitBtn());
      expect(await screen.findByText(/Cùng xem lại nhé/)).toBeInTheDocument();
      expect(activeAttempt().evaluationsById[SENTENCE.id]).toMatchObject({
        correct: false,
        score: 0,
      });
      expect(view.container.querySelector(".eg-ls-result-line")?.textContent).toContain(
        SENTENCE.answerEn
      );
      expect(screen.getByRole("img", { name: SENTENCE.hintAlt })).toBeInTheDocument();
    });
  });
});
