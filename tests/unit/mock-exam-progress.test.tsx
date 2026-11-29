// TD-02 (CR-6): danh sách thi thử tốt nhất dùng chung và xóa kết quả thi thử.
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MockExamBestList } from "@/components/MockExamBestList";
import {
  MOCK_EXAM_STORAGE_KEY,
  clearMockExamStore,
  loadMockExamStore,
  type MockExamResult,
} from "@/lib/mockExamStorage";
import { createMemoryStore, type KeyValueStore } from "@/lib/storage";

const result = (id: string, score: number, correct: number): MockExamResult => ({
  id,
  score,
  maxScore: 200,
  correct,
  answered: 20,
  totalQuestions: 20,
  timeMs: 125_000,
  submitReason: "manual",
  achievedAtMs: new Date(2026, 10, 28, 10).getTime(),
});

describe("MockExamBestList", () => {
  it("rỗng: hiện chữ thay thế", () => {
    render(<MockExamBestList best={[]} emptyText="Chưa có gì." />);
    expect(screen.getByText("Chưa có gì.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("màn kết quả: điểm và thời gian, không có ngày", () => {
    render(<MockExamBestList best={[result("a", 180, 18)]} />);
    const item = screen.getByRole("listitem");
    expect(item).toHaveTextContent("1. 180/200 điểm");
    expect(item).not.toHaveTextContent("28/11/2026");
  });

  it("trang tiến bộ: thêm số câu đúng và ngày, giữ thứ tự", () => {
    const best = [1, 2, 3, 4, 5].map((n) => result(`r${n}`, 200 - n * 10, 20 - n));
    render(<MockExamBestList best={best} showDate />);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(5);
    expect(items[0]).toHaveTextContent("1. 190/200 điểm");
    expect(items[0]).toHaveTextContent("Đúng 19/20 câu");
    expect(items[0]).toHaveTextContent("28/11/2026");
    expect(items[4]).toHaveTextContent("5. 150/200 điểm");
  });
});

describe("clearMockExamStore", () => {
  it("xóa khóa thi thử, không đụng khóa khác", () => {
    const store = createMemoryStore();
    store.setItem(MOCK_EXAM_STORAGE_KEY, JSON.stringify({ schemaVersion: 1, best: [result("a", 100, 10)] }));
    store.setItem("other", "x");
    expect(clearMockExamStore(store)).toBe(true);
    expect(store.getItem(MOCK_EXAM_STORAGE_KEY)).toBeNull();
    expect(store.getItem("other")).toBe("x");
    expect(loadMockExamStore(store).data.best).toEqual([]);
  });

  it("không có store hoặc store lỗi: trả false, không ném lỗi", () => {
    const broken: KeyValueStore = {
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(clearMockExamStore(null)).toBe(false);
    expect(clearMockExamStore(broken)).toBe(false);
  });
});
