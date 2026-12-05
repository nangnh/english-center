import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, cleanup, fireEvent } from "@testing-library/react";
import { TimerRing, formatClock } from "@/components/TimerRing";
import { MockExamClient } from "@/components/MockExamClient";
import { MOCK_EXAM_STORAGE_KEY } from "@/lib/mockExamStorage";
import { CORRECT_SCORE } from "@/lib/scoring";
import mockConfig from "@/data/mock-exam.json";

import { REVIEW_STORAGE_KEY } from "@/lib/review/storage";

// Chỉ để canh ghi sổ ôn tập (T-13): mặc định chạy hàm thật, ca riêng ép danh sách câu sai.
const wrongOverride = vi.hoisted(() => ({ ids: null as string[] | null }));
vi.mock("@/lib/review/recorder", async (orig) => {
  const actual = await orig<typeof import("@/lib/review/recorder")>();
  return {
    ...actual,
    mockExamWrongIds: (...a: Parameters<typeof actual.mockExamWrongIds>) =>
      wrongOverride.ids ?? actual.mockExamWrongIds(...a),
  };
});

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
}));

const DURATION_MS = mockConfig.durationMinutes * 60 * 1000;
const MAX_SCORE = mockConfig.questionCount * CORRECT_SCORE;

describe("TimerRing", () => {
  it("hiện mm:ss", () => {
    render(<TimerRing remainingSeconds={125} totalSeconds={900} />);
    expect(screen.getByText("02:05")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveAttribute("aria-label", "Còn lại 2 phút 5 giây");
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(900)).toBe("15:00");
  });

  it("không có nhãn khi còn trên 60 giây", () => {
    render(<TimerRing remainingSeconds={61} totalSeconds={900} />);
    expect(screen.queryByText("Sắp hết giờ")).not.toBeInTheDocument();
  });

  it("hiện nhãn 'Sắp hết giờ' khi còn ≤ 60 giây", () => {
    render(<TimerRing remainingSeconds={60} totalSeconds={900} />);
    expect(screen.getByText("Sắp hết giờ")).toBeInTheDocument();
    expect(screen.getByText("01:00")).toBeInTheDocument();
  });
});

describe("MockExamClient", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-27T08:00:00Z"));
    window.localStorage.clear();
    push.mockClear();
    wrongOverride.ids = null;
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function seedBest(score: number) {
    window.localStorage.setItem(
      MOCK_EXAM_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        best: [
          {
            id: "old-1",
            score,
            maxScore: MAX_SCORE,
            correct: score / CORRECT_SCORE,
            answered: 20,
            totalQuestions: 20,
            timeMs: 300000,
            submitReason: "manual",
            achievedAtMs: 1,
          },
        ],
      })
    );
  }

  async function start() {
    render(<MockExamClient />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText(/Câu 1 \/ 20/)).toBeInTheDocument();
  }

  it("bắt đầu với đồng hồ 15:00 và chạy giảm", async () => {
    await start();
    expect(screen.getByText("15:00")).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(screen.getByText("14:55")).toBeInTheDocument();
  });

  it("còn ≤ 60 giây thì hiện nhãn và thông báo mốc", async () => {
    await start();
    expect(screen.queryByText("Sắp hết giờ")).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DURATION_MS - 60_000);
    });
    expect(screen.getByText("01:00")).toBeInTheDocument();
    expect(screen.getByText("Sắp hết giờ")).toBeInTheDocument();
    expect(screen.getAllByRole("status").some((e) => e.textContent === "Còn 1 phút")).toBe(true);
  });

  it("hết giờ tự nộp, hiện màn kết quả và lưu một lần", async () => {
    seedBest(12 * CORRECT_SCORE);
    await start();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DURATION_MS + 1000);
    });
    expect(screen.getByText("Hết giờ làm bài")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Kết quả của bé/ })).toBeInTheDocument();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
    expect(screen.getByText(`0/${MAX_SCORE} điểm`)).toBeInTheDocument();

    const stored = JSON.parse(window.localStorage.getItem(MOCK_EXAM_STORAGE_KEY) ?? "{}");
    expect(stored.best).toHaveLength(2);
    expect(stored.best.some((r: { submitReason: string }) => r.submitReason === "timeout")).toBe(true);
  });

  it("sổ ôn tập: nộp hết giờ khi bỏ trống thì không ghi câu nào và không đánh dấu ngày học", async () => {
    await start();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DURATION_MS + 1000);
    });
    expect(screen.getByText("Hết giờ làm bài")).toBeInTheDocument();
    const raw = window.localStorage.getItem(REVIEW_STORAGE_KEY);
    const st = raw ? JSON.parse(raw) : { entries: {} };
    expect(Object.keys(st.entries ?? {})).toHaveLength(0);
    expect(st.studyDays ?? []).toEqual([]);
  });

  it("sổ ôn tập: ghi câu sai đúng một lần khi nộp, không ghi lại khi render lại", async () => {
    wrongOverride.ids = ["c-001", "c-002"];
    const { rerender } = render(<MockExamClient />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DURATION_MS + 1000);
    });
    const read = () => JSON.parse(window.localStorage.getItem(REVIEW_STORAGE_KEY) ?? "{}");
    const first = read();
    expect(Object.keys(first.entries).sort()).toEqual(["c-001", "c-002"]);
    expect(first.studyDays).toEqual([]);
    rerender(<MockExamClient />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(read()).toEqual(first);
  });

  it("so với điểm tốt nhất trước đó đã lưu", async () => {
    const prev = 12 * CORRECT_SCORE;
    seedBest(prev);
    await start();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DURATION_MS + 1000);
    });
    expect(screen.getByText("● Tốt nhất trước đó")).toBeInTheDocument();
    expect(screen.getByText(`${prev}/${MAX_SCORE} điểm`, { selector: "span" })).toBeInTheDocument();
    expect(screen.queryByText("Chưa có")).not.toBeInTheDocument();
    expect(screen.queryByText(/Điểm cao nhất của bé/)).not.toBeInTheDocument();
  });

  it("chưa có lần trước thì hiện 'Chưa có'", async () => {
    await start();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DURATION_MS + 1000);
    });
    expect(screen.getByText("Chưa có")).toBeInTheDocument();
  });

  it("có dòng chỉ lưu trên thiết bị và không nhắc xếp hạng toàn quốc", async () => {
    await start();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DURATION_MS + 1000);
    });
    expect(screen.getByText(/chỉ lưu trên thiết bị/i)).toBeInTheDocument();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/xếp hạng|toàn quốc|bảng xếp hạng/i);
  });

  it("nút Làm lại bắt đầu đề mới với đồng hồ đầy", async () => {
    await start();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DURATION_MS + 1000);
    });
    const retry = screen.getByRole("button", { name: /Làm lại/ });
    await act(async () => {
      retry.click();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText(/Câu 1 \/ 20/)).toBeInTheDocument();
    expect(screen.getByText("15:00")).toBeInTheDocument();
    expect(screen.queryByText("Hết giờ làm bài")).not.toBeInTheDocument();
  });

  it("nộp bài mở hộp thoại trong trang (không dùng window.confirm), xác nhận thì nộp", async () => {
    const confirmSpy = vi.spyOn(window, "confirm");
    await start();
    const opener = screen.getByRole("button", { name: /Nộp bài/ });
    await act(async () => {
      opener.focus();
      opener.click();
      await vi.advanceTimersByTimeAsync(0);
    });
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleName("Nộp bài?");
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Làm tiếp" }));
    await act(async () => {
      screen.getByRole("button", { name: "Nộp bài" }).click();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText("Đã nộp bài")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Làm lại/ })).toBeInTheDocument();
  });

  it("hộp thoại: nền inert + aria-hidden khi mở, gỡ khi đóng; bấm lớp phủ không làm focus thoát", async () => {
    await start();
    const opener = screen.getByRole("button", { name: /Nộp bài ▷/ });
    await act(async () => {
      opener.focus();
      opener.click();
      await vi.advanceTimersByTimeAsync(0);
    });
    const dialog = screen.getByRole("dialog");
    const overlay = dialog.parentElement as HTMLElement;
    expect(opener.closest("[inert]")).not.toBeNull();
    expect(opener.closest("[aria-hidden='true']")).not.toBeNull();
    expect(overlay.closest("[inert]")).toBeNull();
    const btns = dialog.querySelectorAll("button");
    // Bấm lớp phủ: mousedown bị chặn mặc định và focus quay về nút đầu hộp thoại.
    (btns[1] as HTMLElement).focus();
    const notPrevented = fireEvent.mouseDown(overlay);
    expect(notPrevented).toBe(false);
    expect(document.activeElement).toBe(btns[0]);
    // Tab / Shift+Tab vẫn quay vòng trong hộp thoại.
    (btns[btns.length - 1] as HTMLElement).focus();
    fireEvent.keyDown(btns[btns.length - 1], { key: "Tab" });
    expect(document.activeElement).toBe(btns[0]);
    fireEvent.keyDown(btns[0], { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(btns[btns.length - 1]);
    await act(async () => {
      fireEvent.keyDown(dialog, { key: "Escape" });
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.querySelector("[inert]")).toBeNull();
    expect(opener.closest("[aria-hidden='true']")).toBeNull();
  });

  it("Esc đóng hộp thoại, trả focus về nút Nộp bài và không nộp", async () => {
    await start();
    const opener = screen.getByRole("button", { name: /Nộp bài ▷/ });
    await act(async () => {
      opener.focus();
      opener.click();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await act(async () => {
      fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(opener);
    expect(screen.queryByText("Đã nộp bài")).not.toBeInTheDocument();
  });

  it("nút 'Làm tiếp' đóng hộp thoại; thoát cũng dùng hộp thoại và chỉ chuyển trang khi xác nhận", async () => {
    await start();
    await act(async () => {
      screen.getByRole("button", { name: "Thoát đề thi thử" }).click();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByRole("dialog")).toHaveAccessibleName("Thoát đề thi?");
    await act(async () => {
      screen.getByRole("button", { name: "Ở lại" }).click();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(push).not.toHaveBeenCalled();
    await act(async () => {
      screen.getByRole("button", { name: "Thoát đề thi thử" }).click();
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      screen.getByRole("button", { name: "Thoát" }).click();
    });
    expect(push).toHaveBeenCalledWith("/");
  });

  it("khi chưa chọn đáp án: nút Chốt bị khóa và có dòng gợi ý", async () => {
    await start();
    expect(screen.getByRole("button", { name: "Chốt đáp án" })).toBeDisabled();
    expect(screen.getByText("Chọn một đáp án trước nhé")).toBeInTheDocument();
  });

  it("hộp thoại mở qua giờ thì nộp ghi là hết giờ", async () => {
    await start();
    await act(async () => {
      screen.getByRole("button", { name: /Nộp bài ▷/ }).click();
      await vi.advanceTimersByTimeAsync(0);
    });
    vi.setSystemTime(Date.now() + DURATION_MS + 5000);
    await act(async () => {
      screen.getByRole("button", { name: "Nộp bài" }).click();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText("Hết giờ làm bài")).toBeInTheDocument();
  });

  it("CR-8: hết giờ khi hộp thoại mở, bấm Làm lại thì không còn hộp thoại", async () => {
    await start();
    await act(async () => {
      screen.getByRole("button", { name: /Nộp bài ▷/ }).click();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByRole("dialog")).toHaveAccessibleName("Nộp bài?");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DURATION_MS + 1000);
    });
    expect(screen.getByText("Hết giờ làm bài")).toBeInTheDocument();
    await act(async () => {
      screen.getByRole("button", { name: /Làm lại/ }).click();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText(/Câu 1 \/ 20/)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lời khen theo điểm: 0 điểm không nói Well done", async () => {
    await start();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DURATION_MS + 1000);
    });
    expect(document.body.textContent).toContain("Nice try! Let's practice more.");
    expect(document.body.textContent).not.toMatch(/Well done/);
  });
});
