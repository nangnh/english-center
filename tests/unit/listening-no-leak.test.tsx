import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import fc from "fast-check";
import { ListeningRenderer } from "@/components/renderers/ListeningRenderer";
import { PlayClient } from "@/components/PlayClient";
import { playText, playEncouragement } from "@/lib/audio";
import { autoSpeakText, cardListenText } from "@/lib/keyword";
import { ENCOURAGEMENTS } from "@/lib/encouragements";
import { QUESTIONS, LESSON_QUESTIONS } from "@/data";
import type { ListeningChoiceQuestion, Question } from "@/types";

// Task 8.2 (native-pronunciation): Property 11 + ví dụ luồng trả lời sai.
//
// Ghi chú phạm vi Property 11: câu nghe kiểu cũ (l-) có lựa chọn tiếng Việt nên
// văn bản phát (speechTextEn) không được trùng lựa chọn nào. Câu nghe bài học
// mới (g-, English-first) cố ý có lựa chọn tiếng Anh, trong đó một lựa chọn là
// chính từ được đọc: nghe rồi chọn đúng từ là nội dung bài, không phải lộ đáp
// án. Với mọi câu nghe, văn bản đưa cho Audio_Player phải đúng là speechTextEn
// và câu nghe không tự phát hay có nút Nghe nào khác trước khi nộp (R3.5).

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

vi.mock("@/lib/session", async (orig) => {
  const actual = await orig<typeof import("@/lib/session")>();
  return {
    ...actual,
    resolvePlayParam: (param: string) =>
      param === "listen-test"
        ? {
            mode: "round" as const,
            roundId: "lesson-01",
            questionIds: ["g-009"],
            titleVi: "Bài 1",
          }
        : actual.resolvePlayParam(param),
  };
});

const mockedPlayText = vi.mocked(playText);
const mockedEncourage = vi.mocked(playEncouragement);

const LISTEN_NAME = /Nghe phát âm tiếng Anh/;

const englishWord = fc
  .stringOf(fc.constantFrom(..."abcdefghijklmnopqrstuvwxyz".split("")), {
    minLength: 2,
    maxLength: 10,
  });

const vietnameseOption = fc
  .constantFrom("con mèo", "con chó", "con cá", "quả táo", "màu đỏ", "bố", "mẹ", "số một")
  .chain((head) => fc.string({ maxLength: 4 }).map((tail) => `${head} ${tail}`.trim()));

const legacyListeningArb: fc.Arbitrary<ListeningChoiceQuestion> = fc
  .tuple(englishWord, fc.uniqueArray(vietnameseOption, { minLength: 2, maxLength: 4 }))
  .map(([speechTextEn, labels]) => ({
    id: `l-gen-${speechTextEn}`,
    kind: "listening-choice" as const,
    topic: "animals" as const,
    difficulty: 1 as const,
    promptVi: "Nghe và chọn nghĩa đúng",
    explanationVi: "Đây là nghĩa của từ.",
    speechTextEn,
    options: labels.map((textEn, i) => ({ id: `o${i + 1}`, textEn })),
    correctOptionId: "o1",
    readingFallback: { promptVi: "Đọc và chọn nghĩa đúng", questionEn: speechTextEn },
  }));

function renderListening(question: ListeningChoiceQuestion) {
  return render(
    <ListeningRenderer
      question={question}
      draft={undefined}
      onDraftChange={() => {}}
      locked={false}
      onUseFallback={() => {}}
    />
  );
}

const ALL_LISTENING = [...QUESTIONS, ...LESSON_QUESTIONS].filter(
  (q: Question): q is ListeningChoiceQuestion => q.kind === "listening-choice"
);

describe("Property 11: không lộ đáp án khi phát câu nghe (task 8.2, R3.5)", () => {
  beforeEach(() => mockedPlayText.mockClear());
  afterEach(() => cleanup());

  it("nút Nghe chỉ đưa speechTextEn cho Audio_Player, khác mọi lựa chọn", async () => {
    // Feature: native-pronunciation, Property 11: For any listening-choice
    // question (legacy style, Vietnamese options), the text handed to the
    // Audio_Player equals speechTextEn and differs from every options[].textEn.
    await fc.assert(
      fc.asyncProperty(legacyListeningArb, async (question) => {
        mockedPlayText.mockClear();
        const user = userEvent.setup();
        const view = renderListening(question);
        try {
          const buttons = within(view.container).getAllByRole("button", { name: LISTEN_NAME });
          expect(buttons).toHaveLength(1);
          await user.click(buttons[0]);
          await waitFor(() => expect(mockedPlayText).toHaveBeenCalledTimes(1));
          const played = mockedPlayText.mock.calls[0][1];
          expect(played).toBe(question.speechTextEn);
          for (const option of question.options) {
            expect(played).not.toBe(option.textEn);
            expect(played.includes(option.textEn)).toBe(false);
          }
        } finally {
          view.unmount();
        }
      }),
      { numRuns: 100 }
    );
  });

  it("dữ liệu thật: mọi câu nghe phát đúng speechTextEn và không tự phát trước khi nộp", async () => {
    expect(ALL_LISTENING.length).toBeGreaterThan(0);
    const user = userEvent.setup();
    for (const question of ALL_LISTENING) {
      // Không tự phát, không nút Nghe trên thẻ đề (keyword.ts).
      expect(autoSpeakText(question), question.id).toBeNull();
      expect(cardListenText(question), question.id).toBeNull();

      mockedPlayText.mockClear();
      const view = renderListening(question);
      await user.click(within(view.container).getByRole("button", { name: LISTEN_NAME }));
      await waitFor(() => expect(mockedPlayText).toHaveBeenCalledTimes(1));
      expect(mockedPlayText.mock.calls[0][1], question.id).toBe(question.speechTextEn);
      view.unmount();
    }
  });

  it("dữ liệu thật: câu nghe kiểu cũ có speechTextEn khác mọi lựa chọn", () => {
    const legacy = ALL_LISTENING.filter((q) => !q.lessonId);
    expect(legacy.length).toBeGreaterThan(0);
    for (const q of legacy) {
      for (const option of q.options) {
        expect(option.textEn.trim().toLowerCase(), q.id).not.toBe(
          q.speechTextEn.trim().toLowerCase()
        );
      }
    }
  });
});

describe("Luồng trả lời sai phát lời động viên (task 8.2, R8.2, R8.4)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockedPlayText.mockClear();
    mockedEncourage.mockReset();
  });
  afterEach(() => cleanup());

  async function answerWrongThenRight() {
    const user = userEvent.setup();
    render(<PlayClient param="listen-test" />);
    await screen.findByRole("button", { name: LISTEN_NAME });

    await user.click(screen.getByRole("button", { name: /pizza/ }));
    await user.click(screen.getByRole("button", { name: "Kiểm tra" }));

    await waitFor(() => expect(mockedEncourage).toHaveBeenCalledTimes(1));
    const [, text] = mockedEncourage.mock.calls[0];
    expect(ENCOURAGEMENTS).toContain(text);
    // Đúng câu đang hiển thị trên màn hình.
    expect(screen.getByText(text)).toBeInTheDocument();

    // Phiên học tiếp diễn: bấm "Thử lại", chọn lại và nộp được.
    await user.click(screen.getByRole("button", { name: /Thử lại/ }));
    await user.click(await screen.findByRole("button", { name: /pasta/ }));
    await user.click(screen.getByRole("button", { name: "Kiểm tra" }));
    await screen.findByRole("button", { name: /Tiếp theo|Xem kết quả/ });
    expect(mockedEncourage).toHaveBeenCalledTimes(1);
  }

  it("gọi playEncouragement với câu động viên đang hiển thị", async () => {
    await answerWrongThenRight();
  });

  it("phiên học vẫn tiếp diễn khi phát lời động viên ném lỗi", async () => {
    mockedEncourage.mockImplementation(() => {
      throw new Error("audio broken");
    });
    await answerWrongThenRight();
  });
});
