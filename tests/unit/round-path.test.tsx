import { describe, it, expect, afterEach, beforeAll, afterAll } from "vitest";
import { render, screen, within, cleanup } from "@testing-library/react";
import { computeHomeState, type RoundNode } from "@/lib/home";
import { createInitialProgress } from "@/lib/storage";
import { MAX_ROUND_SCORE, PASS_SCORE } from "@/lib/engine";
import { ROUNDS } from "@/data";
import { roundNodeLabel, roundStateLabel } from "@/components/roundNodeLabel";
import { RoundDots } from "@/components/RoundDots";
import { GardenPath } from "@/components/GardenPath";
import type { Attempt, Progress } from "@/types";

// next.config.mjs đặt `trailingSlash: true`; khi build, Next gán biến này để
// next/link giữ dấu "/" cuối. Vitest không qua Next nên gán lại cho khớp bản thật.
const prevTrailing = process.env.__NEXT_TRAILING_SLASH;
beforeAll(() => {
  process.env.__NEXT_TRAILING_SLASH = "true";
});
afterAll(() => {
  if (prevTrailing === undefined) delete process.env.__NEXT_TRAILING_SLASH;
  else process.env.__NEXT_TRAILING_SLASH = prevTrailing;
});
afterEach(cleanup);

it("next.config.mjs vẫn bật trailingSlash (cơ sở cho href /play/?round=)", async () => {
  const cfg = (await import("../../next.config.mjs")).default as { trailingSlash?: boolean };
  expect(cfg.trailingSlash).toBe(true);
});

function withProgress(patch: Partial<Progress>): Progress {
  return { ...createInitialProgress(), ...patch };
}

function playingAttempt(roundId: string, currentIndex: number): Attempt {
  return {
    id: "att-1",
    mode: "round",
    roundId,
    questionIds: Array.from({ length: 20 }, (_, i) => `q${i}`),
    answersById: {},
    evaluationsById: {},
    currentIndex,
    startedAtMs: 0,
    deadlineMs: 1_800_000,
    status: "playing",
    audioFallbackIds: [],
  };
}

// Progress mẫu
const FRESH = createInitialProgress();

// Vòng 1–2 đạt PASS_SCORE, vòng 3 có điểm chưa đạt, lượt dở ở vòng 4.
// → vòng 1–2 done (có điểm), vòng 3 open (có điểm), vòng 4 current (không điểm), 5–8 locked.
const BEST_1 = PASS_SCORE + 30;
const BEST_2 = PASS_SCORE + 10;
const BEST_3 = PASS_SCORE - 60;
const MIXED = withProgress({
  unlockedRoundIds: ["round-1", "round-2", "round-3", "round-4"],
  bestByRound: {
    "round-1": { score: BEST_1, timeMs: 1, achievedAtMs: 1 },
    "round-2": { score: BEST_2, timeMs: 1, achievedAtMs: 1 },
    "round-3": { score: BEST_3, timeMs: 1, achievedAtMs: 1 },
  },
  attempts: [playingAttempt("round-4", 4)],
  activeAttemptId: "att-1",
});

const freshNodes = () => computeHomeState(FRESH, ROUNDS).nodes;
const mixedNodes = () => computeHomeState(MIXED, ROUNDS).nodes;

function expectedName(n: RoundNode): string {
  const state = {
    done: "đã xong",
    current: "đang học",
    open: "đã mở",
    locked: "khóa",
  }[n.state];
  const score =
    n.bestScore !== undefined ? `, điểm tốt nhất ${n.bestScore}/${MAX_ROUND_SCORE}` : "";
  return `Vòng ${n.number}, ${state}${score}`;
}

describe("Progress mẫu dựng bằng computeHomeState", () => {
  it("mới: vòng 1 đang học, 7 vòng còn lại khóa", () => {
    const nodes = freshNodes();
    expect(nodes).toHaveLength(8);
    expect(nodes.map((n) => n.state)).toEqual([
      "current",
      "locked",
      "locked",
      "locked",
      "locked",
      "locked",
      "locked",
      "locked",
    ]);
  });

  it("hỗn hợp: có đủ 4 trạng thái", () => {
    const nodes = mixedNodes();
    expect(nodes.map((n) => n.state)).toEqual([
      "done",
      "done",
      "open",
      "current",
      "locked",
      "locked",
      "locked",
      "locked",
    ]);
    expect(computeHomeState(MIXED, ROUNDS).resume).toEqual({ questionNumber: 5, total: 20 });
  });
});

describe("roundStateLabel / roundNodeLabel", () => {
  it("roundStateLabel cho đủ 4 trạng thái", () => {
    const [done, , open, current, locked] = mixedNodes();
    expect(roundStateLabel(done)).toBe("Đã xong");
    expect(roundStateLabel(open)).toBe("Đã mở");
    expect(roundStateLabel(current)).toBe("Đang học");
    expect(roundStateLabel(locked)).toBe("Khóa");
  });

  it("không điểm: 'Vòng 1, đang học' và 'Vòng 2, khóa'", () => {
    const nodes = freshNodes();
    expect(roundNodeLabel(nodes[0])).toBe("Vòng 1, đang học");
    expect(roundNodeLabel(nodes[1])).toBe("Vòng 2, khóa");
  });

  it("có điểm: hậu tố ', điểm tốt nhất <điểm>/<MAX_ROUND_SCORE>' với MAX_ROUND_SCORE thật", () => {
    expect(MAX_ROUND_SCORE).toBe(200);
    const nodes = mixedNodes();
    expect(roundNodeLabel(nodes[0])).toBe(`Vòng 1, đã xong, điểm tốt nhất ${BEST_1}/200`);
    expect(roundNodeLabel(nodes[1])).toBe(`Vòng 2, đã xong, điểm tốt nhất ${BEST_2}/200`);
    expect(roundNodeLabel(nodes[2])).toBe(`Vòng 3, đã mở, điểm tốt nhất ${BEST_3}/200`);
    expect(roundNodeLabel(nodes[3])).toBe("Vòng 4, đang học");
    expect(roundNodeLabel(nodes[4])).toBe("Vòng 5, khóa");
  });

  it("đang học có điểm: 'Vòng 1, đang học, điểm tốt nhất 160/200'", () => {
    const node: RoundNode = { id: "round-1", number: 1, title: "Vòng 1", state: "current", bestScore: 160 };
    expect(roundNodeLabel(node)).toBe(`Vòng 1, đang học, điểm tốt nhất 160/${MAX_ROUND_SCORE}`);
    expect(roundNodeLabel(node)).toMatch(/^Vòng 1, đang học, điểm tốt nhất \d+\/\d+$/);
  });
});

describe.each([
  ["mới", freshNodes],
  ["hỗn hợp", mixedNodes],
])("RoundDots (%s)", (_label, getNodes) => {
  it("8 phần tử role img trong list 'Lộ trình 8 vòng', tên đúng theo trạng thái", () => {
    const nodes = getNodes();
    render(<RoundDots nodes={nodes} />);
    const list = screen.getByRole("list", { name: "Lộ trình 8 vòng" });
    const imgs = within(list).getAllByRole("img");
    expect(imgs).toHaveLength(8);
    imgs.forEach((img, i) => {
      expect(img).toHaveAccessibleName(expectedName(nodes[i]));
    });
  });

  it("không có link hay button nào", () => {
    const { container } = render(<RoundDots nodes={getNodes()} />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(container.querySelectorAll("a, button")).toHaveLength(0);
  });

  it("trạng thái có ký hiệu ngoài màu: 🔒 cho khóa, ⭐ cho đã xong", () => {
    const nodes = getNodes();
    render(<RoundDots nodes={nodes} />);
    const imgs = within(screen.getByRole("list", { name: "Lộ trình 8 vòng" })).getAllByRole("img");
    imgs.forEach((img, i) => {
      const text = img.textContent ?? "";
      const n = nodes[i];
      expect(text.includes("🔒")).toBe(n.state === "locked");
      expect(text.includes("⭐")).toBe(n.state === "done");
      if (n.state !== "locked") expect(text).toContain(String(n.number));
    });
  });

  it("không class nào chứa '[#'", () => {
    const { container } = render(<RoundDots nodes={getNodes()} />);
    expect(container.innerHTML).not.toContain("[#");
  });
});

describe.each([
  ["mới", freshNodes],
  ["hỗn hợp", mixedNodes],
])("GardenPath (%s)", (_label, getNodes) => {
  it("vòng khóa là img, vòng mở/đang học/đã xong là link /play/?round=<id> với tên đúng", () => {
    const nodes = getNodes();
    render(<GardenPath nodes={nodes} />);
    const list = screen.getByRole("list", { name: "Lộ trình 8 vòng" });
    for (const n of nodes) {
      const name = expectedName(n);
      if (n.state === "locked") {
        expect(within(list).getByRole("img", { name })).toBeInTheDocument();
        expect(within(list).queryByRole("link", { name })).toBeNull();
      } else {
        const link = within(list).getByRole("link", { name });
        expect(link).toHaveAttribute("href", `/play/?round=${n.id}`);
        expect(within(list).queryByRole("img", { name })).toBeNull();
      }
    }
    const unlockedCount = nodes.filter((n) => n.state !== "locked").length;
    expect(within(list).getAllByRole("link")).toHaveLength(unlockedCount);
    expect(within(list).queryAllByRole("img")).toHaveLength(8 - unlockedCount);
  });

  it("không class nào chứa '[#'", () => {
    const { container } = render(<GardenPath nodes={getNodes()} />);
    expect(container.innerHTML).not.toContain("[#");
  });
});
