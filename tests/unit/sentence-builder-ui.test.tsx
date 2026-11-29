import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PlayClient } from "@/components/PlayClient";
import { LESSON_QUESTIONS } from "@/data";
import { STORAGE_KEY } from "@/lib/storage";
import { buildWordCards, SENTENCE_NONSENSE_WARNING } from "@/lib/sentence";
import { playText, playEncouragement } from "@/lib/audio";
import { speak } from "@/lib/speech";
import type { SentenceBuilderQuestion } from "@/types";

// Mock chiến lược (giống audioButton.test.tsx / mock-exam-ui.test.tsx):
//  - next/navigation: router giả.
//  - @/lib/audio: playText/playEncouragement giả để kiểm tra đúng văn bản được phát.
//  - @/lib/audioManifest: manifest rỗng.
//  - @/lib/speech: không dùng Web Speech thật.
//  - @/lib/sound: không phát âm thanh hiệu ứng.
//  - @/lib/session: param "sb-test" -> vòng bài lesson-02 chỉ gồm sb-u2-01, sb-u2-02
//    (dữ liệu thật), các param khác giữ nguyên.
//  Lưu trữ: localStorage thật của jsdom (kiểm tra không ghi gì khi cảnh báo vô nghĩa).

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
}));

vi.mock("@/lib/audio", () => ({
  playText: vi.fn(async () => "played-file"),
  stopCurrent: vi.fn(),
  playEncouragement: vi.fn(),
}));

vi.mock("@/lib/audioManifest", () => ({
  getAudioManifest: vi.fn(async () => ({ version: 1, entries: {} })),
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

vi.mock("@/lib/session", async (orig) => {
  const actual = await orig<typeof import("@/lib/session")>();
  return {
    ...actual,
    resolvePlayParam: (param: string) =>
      param === "sb-test"
        ? {
            mode: "round" as const,
            roundId: "lesson-02",
            questionIds: ["sb-u2-01", "sb-u2-02"],
            titleVi: "Bài 2",
          }
        : actual.resolvePlayParam(param),
  };
});

const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const Q = LESSON_QUESTIONS.find((q) => q.id === "sb-u2-01") as SentenceBuilderQuestion;
const SENTENCE = "He's flying a kite.";
const CORRECT = ["He's", "flying", "a", "kite"];
const NONSENSE = ["He's", "a", "flying", "kite"];
const WRONG = ["kite", "a", "flying", "He's"];

const mockedPlayText = vi.mocked(playText);
const mockedSpeak = vi.mocked(speak);
const mockedEncourage = vi.mocked(playEncouragement);

function bank() {
  return screen.getByRole("list", { name: "Word bank" });
}
function tray() {
  return screen.getByRole("list", { name: "Your sentence" });
}
function bankBtn(word: string) {
  return within(bank()).getByRole("button", { name: `Add word ${word}` });
}
function trayWords(): string[] {
  return within(tray())
    .queryAllByRole("button")
    .map((b) => (b.getAttribute("aria-label") ?? "").replace(/^Remove word /, ""));
}
function submitBtn() {
  return screen.getByRole("button", { name: "Kiểm tra" });
}
function listenButtons() {
  return [
    ...screen.queryAllByRole("button", { name: /Nghe phát âm tiếng Anh/ }),
    ...screen.queryAllByRole("button", { name: /Listen/ }),
  ];
}
function storedProgress(): string | null {
  return window.localStorage.getItem(STORAGE_KEY);
}

async function setup() {
  const user = userEvent.setup();
  render(<PlayClient param="sb-test" />);
  await screen.findByRole("list", { name: "Word bank" });
  return user;
}

async function place(user: ReturnType<typeof userEvent.setup>, words: string[]) {
  for (const w of words) await user.click(bankBtn(w));
}

describe("sentence-builder UI (sb-u2-01, dữ liệu thật)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    push.mockClear();
    mockedPlayText.mockClear();
    mockedSpeak.mockClear();
    mockedEncourage.mockClear();
  });
  afterEach(() => {
    cleanup();
  });

  it("dữ liệu sb-u2-01 khớp giả định của test", () => {
    expect(Q).toBeDefined();
    expect(Q.words).toEqual(CORRECT);
    expect(Q.endPunctuation).toBe(".");
    expect(Q.nonsenseOrders).toContainEqual(NONSENSE);
    // Thứ tự hiển thị ban đầu không trùng đáp án.
    expect(buildWordCards(Q).map((c) => c.text)).not.toEqual(CORRECT);
  });

  it("bấm thẻ ở kho -> vào khay ở vị trí kế tiếp, thẻ gốc bị khóa; bấm thẻ trong khay -> trả về", async () => {
    const user = await setup();
    expect(trayWords()).toEqual([]);
    expect(within(tray()).getAllByRole("listitem", { name: "Empty slot" })).toHaveLength(4);
    expect(submitBtn()).toBeDisabled();

    await user.click(bankBtn("kite"));
    expect(trayWords()).toEqual(["kite"]);
    expect(bankBtn("kite")).toBeDisabled();
    expect(submitBtn()).toBeEnabled();

    await user.click(bankBtn("He's"));
    expect(trayWords()).toEqual(["kite", "He's"]);
    expect(bankBtn("He's")).toBeDisabled();
    expect(bankBtn("a")).toBeEnabled();
    expect(within(tray()).getAllByRole("listitem", { name: "Empty slot" })).toHaveLength(2);

    // Bấm lại thẻ đã khóa không thêm lần nữa.
    await user.click(bankBtn("kite"));
    expect(trayWords()).toEqual(["kite", "He's"]);

    // Trả thẻ đầu trong khay về kho; thẻ sau dồn lên.
    await user.click(within(tray()).getByRole("button", { name: "Remove word kite" }));
    expect(trayWords()).toEqual(["He's"]);
    expect(bankBtn("kite")).toBeEnabled();
  });

  it("bàn phím: Tab + Enter/Space thêm thẻ, Enter trên thẻ trong khay trả thẻ về", async () => {
    const user = await setup();
    const cards = buildWordCards(Q).map((c) => c.text);

    // Tab tới thẻ đầu tiên của kho.
    for (let i = 0; i < 20; i += 1) {
      await user.tab();
      if (document.activeElement === bankBtn(cards[0])) break;
    }
    expect(document.activeElement).toBe(bankBtn(cards[0]));
    await user.keyboard("{Enter}");
    expect(trayWords()).toEqual([cards[0]]);

    // Thẻ đã dùng bị disabled nên Tab nhảy sang thẻ kế; dùng Space.
    bankBtn(cards[1]).focus();
    expect(document.activeElement).toBe(bankBtn(cards[1]));
    await user.keyboard(" ");
    expect(trayWords()).toEqual([cards[0], cards[1]]);

    // Shift+Tab tới thẻ trong khay rồi Enter để trả về.
    const trayBtn = within(tray()).getByRole("button", { name: `Remove word ${cards[0]}` });
    for (let i = 0; i < 20; i += 1) {
      await user.tab({ shift: true });
      if (document.activeElement === trayBtn) break;
    }
    expect(document.activeElement).toBe(trayBtn);
    await user.keyboard("{Enter}");
    expect(trayWords()).toEqual([cards[1]]);
    expect(bankBtn(cards[0])).toBeEnabled();
  });

  it("trước khi chấm xong không có nút loa/Listen đọc câu", async () => {
    const user = await setup();
    expect(listenButtons()).toHaveLength(0);
    expect(screen.queryByText(SENTENCE)).toBeNull();
    expect(mockedSpeak).not.toHaveBeenCalled(); // không tự đọc câu khi mở
    await place(user, CORRECT);
    expect(listenButtons()).toHaveLength(0);
    // Sai lần 1 (đang mời Thử lại) vẫn chưa có loa và chưa lộ câu đúng.
    await user.click(within(tray()).getByRole("button", { name: "Remove word kite" }));
    await user.click(within(tray()).getByRole("button", { name: "Remove word a" }));
    await place(user, ["kite", "a"]);
    await user.click(submitBtn());
    expect(screen.getByRole("button", { name: /Thử lại/ })).toBeInTheDocument();
    expect(listenButtons()).toHaveLength(0);
    expect(screen.queryByText(SENTENCE)).toBeNull();
    expect(mockedPlayText).not.toHaveBeenCalled();
  });

  it("xếp đúng + Kiểm tra -> chấm đúng, hiện câu có dấu câu và nút Listen phát đúng câu", async () => {
    const user = await setup();
    await place(user, CORRECT);
    await user.click(submitBtn());

    expect(screen.getByText(/Tuyệt vời/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Thử lại/ })).toBeNull();
    expect(screen.getByText(/⭐ 10/)).toBeInTheDocument();
    // Câu hoàn chỉnh kèm dấu chấm (khung riêng, ngoài phần giải thích).
    const sentenceEls = screen.getAllByText(SENTENCE);
    expect(sentenceEls.some((el) => el.getAttribute("lang") === "en")).toBe(true);

    // Đúng một nút Listen; không có nút "Nghe lại" kiểu cũ.
    expect(screen.queryByText("Nghe lại")).toBeNull();
    const listen = screen.getAllByRole("button", { name: /Nghe phát âm tiếng Anh/ });
    expect(listen).toHaveLength(1);
    expect(listen[0]).toHaveTextContent("Listen");

    await user.click(listen[0]);
    await waitFor(() => expect(mockedPlayText).toHaveBeenCalledTimes(1));
    expect(mockedPlayText.mock.calls[0][1]).toBe(SENTENCE);

    // Kết quả được lưu vào lượt đang chơi.
    const saved = JSON.parse(storedProgress() ?? "{}");
    const att = saved.attempts.find((a: { id: string }) => a.id === saved.activeAttemptId);
    expect(att.evaluationsById["sb-u2-01"].correct).toBe(true);
  });

  it("xếp sai (không trong danh sách) -> 'Thử lại', thẻ về kho; sai lần 2 -> chấm sai, hiện câu đúng + Listen", async () => {
    const user = await setup();
    await place(user, WRONG);
    await user.click(submitBtn());

    const retry = screen.getByRole("button", { name: /Thử lại/ });
    expect(screen.getByText(/Chưa đúng, bé thử lại nhé/)).toBeInTheDocument();
    expect(screen.queryByText(SENTENCE_NONSENSE_WARNING)).toBeNull();
    await user.click(retry);
    expect(trayWords()).toEqual([]);
    for (const w of CORRECT) expect(bankBtn(w)).toBeEnabled();
    expect(listenButtons()).toHaveLength(0);

    await place(user, WRONG);
    await user.click(submitBtn());
    expect(screen.getByText("Cùng xem lại nhé")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Thử lại/ })).toBeNull();
    expect(screen.getAllByText(SENTENCE).length).toBeGreaterThan(0);
    const listen = screen.getAllByRole("button", { name: /Nghe phát âm tiếng Anh/ });
    expect(listen).toHaveLength(1);
    await user.click(listen[0]);
    await waitFor(() => expect(mockedPlayText).toHaveBeenCalledTimes(1));
    expect(mockedPlayText.mock.calls[0][1]).toBe(SENTENCE);

    const saved = JSON.parse(storedProgress() ?? "{}");
    const att = saved.attempts.find((a: { id: string }) => a.id === saved.activeAttemptId);
    expect(att.evaluationsById["sb-u2-01"].correct).toBe(false);
  });

  it("cách xếp vô nghĩa đã liệt kê -> cảnh báo nhẹ, khay rỗng, không tính lượt sai, không lưu gì", async () => {
    const user = await setup();
    // Chờ lượt được đăng ký trong storage rồi chụp lại.
    await waitFor(() => expect(storedProgress()).not.toBeNull());
    const before = storedProgress();

    await place(user, NONSENSE);
    await user.click(submitBtn());

    const status = screen.getByText(SENTENCE_NONSENSE_WARNING);
    expect(status).toBeInTheDocument();
    expect(SENTENCE_NONSENSE_WARNING).toBe("Good try! That sounds funny. Try again.");
    expect(trayWords()).toEqual([]);
    for (const w of CORRECT) expect(bankBtn(w)).toBeEnabled();
    expect(submitBtn()).toBeDisabled();
    // Không phải lượt sai: không có "Thử lại", không chấm, không lộ câu/loa.
    expect(screen.queryByRole("button", { name: /Thử lại/ })).toBeNull();
    expect(screen.queryByText(/Chưa đúng/)).toBeNull();
    expect(screen.queryByText("Cùng xem lại nhé")).toBeNull();
    expect(listenButtons()).toHaveLength(0);
    expect(mockedEncourage).not.toHaveBeenCalled();
    expect(mockedPlayText).not.toHaveBeenCalled();
    // Không ghi gì vào storage.
    expect(storedProgress()).toBe(before);

    // Lần sai tiếp theo vẫn là sai LẦN ĐẦU (mời Thử lại), chưa chấm sai cuối.
    await place(user, WRONG);
    await user.click(submitBtn());
    expect(screen.getByRole("button", { name: /Thử lại/ })).toBeInTheDocument();
    expect(screen.queryByText("Cùng xem lại nhé")).toBeNull();
    expect(screen.queryByText(SENTENCE_NONSENSE_WARNING)).toBeNull();
    const saved = JSON.parse(storedProgress() ?? "{}");
    const att = saved.attempts.find((a: { id: string }) => a.id === saved.activeAttemptId);
    expect(att.evaluationsById["sb-u2-01"]).toBeUndefined();

    // Sau Thử lại, xếp đúng vẫn được đủ điểm.
    await user.click(screen.getByRole("button", { name: /Thử lại/ }));
    await place(user, CORRECT);
    await user.click(submitBtn());
    expect(screen.getByText(/Tuyệt vời/)).toBeInTheDocument();
    expect(screen.getByText(/⭐ 10/)).toBeInTheDocument();
  });

  it("không có chữ tiếng Việt trong đề, thẻ, giải thích và cảnh báo của câu sentence-builder", async () => {
    // Dữ liệu: chỉ có trường tiếng Anh.
    expect(Q.promptEn).toBeTruthy();
    expect(Q.explanationEn).toBeTruthy();
    expect((Q as { promptVi?: string }).promptVi).toBeUndefined();
    expect((Q as { explanationVi?: string }).explanationVi).toBeUndefined();
    for (const t of [Q.promptEn ?? "", Q.explanationEn ?? "", ...Q.words, SENTENCE_NONSENSE_WARNING]) {
      expect(VI.test(t), t).toBe(false);
    }

    const user = await setup();
    const prompt = screen.getByRole("heading", { level: 1 });
    expect(prompt).toHaveTextContent(Q.promptEn as string);
    expect(VI.test(prompt.textContent ?? "")).toBe(false);
    expect(VI.test(bank().textContent ?? "")).toBe(false);
    expect(VI.test(tray().textContent ?? "")).toBe(false);
    for (const b of within(bank()).getAllByRole("button")) {
      expect(VI.test(b.getAttribute("aria-label") ?? "")).toBe(false);
    }

    await place(user, CORRECT);
    expect(VI.test(tray().textContent ?? "")).toBe(false);
    await user.click(submitBtn());
    const explanation = screen
      .getAllByText(Q.explanationEn as string)
      .map((el) => el.textContent ?? "");
    expect(explanation.length).toBeGreaterThan(0);
    for (const t of explanation) expect(VI.test(t)).toBe(false);
  });
});
