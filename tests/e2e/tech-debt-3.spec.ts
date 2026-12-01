import { test, expect, type Page } from "@playwright/test";
import { mockSpeech } from "./helpers";

// Đợt dọn nợ 3 (30/11/2026): TD-22 (từ dài một hàng ở desktop, 6 ô/hàng ở điện thoại),
// TD-23 (tranh gợi ý ≥ 64px trên điện thoại), TD-24 (lang="en" cho tên bài và từ trên thẻ).

async function openSingle(page: Page, roundId: string, qid: string) {
  await page.goto("/lessons/");
  await page.evaluate(
    ([rid, id]) => {
      const now = Date.now();
      localStorage.setItem(
        "english-garden:progress:v1",
        JSON.stringify({
          schemaVersion: 1, unlockedRoundIds: ["round-1"], bestByRound: {},
          attempts: [{ id: "e2e-td3", mode: "round", roundId: rid, questionIds: [id], answersById: {},
            evaluationsById: {}, currentIndex: 0, startedAtMs: now, deadlineMs: now + 1800000,
            status: "playing", audioFallbackIds: [] }],
          activeAttemptId: "e2e-td3",
        })
      );
    },
    [roundId, qid]
  );
  await page.goto(`/play/?round=${roundId}`);
  await expect(page.getByRole("button", { name: "Kiểm tra" })).toBeVisible();
}

/** Số hàng khác nhau (theo top) của các phần tử. */
async function rowsOf(page: Page, selector: string): Promise<number> {
  const tops = await page.locator(selector).evaluateAll((els) =>
    els.map((e) => Math.round(e.getBoundingClientRect().top))
  );
  return new Set(tops).size;
}

test.beforeEach(async ({ page }) => {
  await mockSpeech(page, true);
});

test.describe("TD-22 desktop 1440x760", () => {
  test.use({ viewport: { width: 1440, height: 760 } });
  test("spell-fill và unscramble 'grandmother' (11 chữ) nằm một hàng", async ({ page }, info) => {
    test.skip(info.project.name.includes("mobile"), "Chỉ đo ở desktop");
    await openSingle(page, "lesson-14", "g-298");
    expect(await rowsOf(page, '[role="group"][aria-label="Các chữ cái của từ"] > *')).toBe(1);
    await openSingle(page, "lesson-14", "g-301");
    expect(await rowsOf(page, '[role="list"][aria-label="Chữ cái để chọn"] > button')).toBe(1);
  });
});

test.describe("TD-22/TD-23 điện thoại 360x740", () => {
  test.use({ viewport: { width: 360, height: 740 } });
  test("spell-fill 'grandmother': 2 hàng (6 ô/hàng), ô ≥44px, tranh gợi ý ≥64px", async ({ page }) => {
    await openSingle(page, "lesson-14", "g-298");
    const cells = '[role="group"][aria-label="Các chữ cái của từ"] > *';
    expect(await rowsOf(page, cells)).toBe(2);
    const widths = await page.locator(cells).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    for (const w of widths) expect(w).toBeGreaterThanOrEqual(44);
    const img = page.locator(".eg-q-img img").first();
    const box = await img.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(64);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test("TD-24: tên bài và từ trên thẻ từ có lang=\"en\"", async ({ page }) => {
  await page.goto("/lessons/?unit=12");
  await expect(page.getByRole("heading", { level: 1 }).locator('span[lang="en"]')).toHaveText("Unit 12: At the café");
  await expect(page.getByRole("region", { name: "Word card" }).locator('p[lang="en"]').first()).toBeVisible();
});
