import { test, expect, type Page } from "@playwright/test";
import {
  GAME_IDS,
  GAME_NAMES,
  GAMES_KEY,
  LESSONS,
  MOCK_KEY,
  PROGRESS_KEY,
  SAMPLE_PROGRESS,
  VIEWPORTS,
  countdownOverlay,
  expectNoHorizontalScroll,
  expectTouchTargets,
  getItem,
  mockSpeech,
  setItem,
  startButton,
  tabTo,
  timer,
} from "./games-helpers";

// T-20 — Góc chơi: lối vào, trang /games, sheet chọn bài, Chơi ngẫu nhiên, xóa kỷ lục.
// REQ-1, REQ-2, REQ-16 (S-3), REQ-17.

const stations = (page: Page) =>
  page.getByRole("region", { name: "Chọn trò chơi" }).getByRole("button");
const sheet = (page: Page) => page.getByRole("dialog");

test.beforeEach(async ({ page }) => {
  await mockSpeech(page);
});

for (const vp of VIEWPORTS) {
  test.describe(`hub ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test("trang chủ có link nhìn thấy tới /games/ (không mở menu) và bấm vào được", async ({ page }) => {
      await page.goto("/");
      const link = page.getByRole("link", { name: /Vào Góc chơi/ });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", /\/games\/?$/);
      await link.click();
      await expect(page).toHaveURL(/\/games\/$/);
      await expect(page.getByRole("heading", { level: 1, name: "Góc chơi" })).toBeVisible();
      // Các lối vào cũ của trang chủ do home-layout.spec.ts canh giữ.
    });

    test("/games/ có đúng 4 trạm, a/button ≥ 44×44, không cuộn ngang", async ({ page }) => {
      await page.goto("/games/");
      await expect(stations(page)).toHaveCount(4);
      for (let i = 0; i < GAME_IDS.length; i += 1) {
        await expect(stations(page).nth(i)).toContainText(GAME_NAMES[GAME_IDS[i]]);
      }
      await expect(page.getByRole("button", { name: /Chơi ngẫu nhiên/ })).toBeVisible();
      await expectNoHorizontalScroll(page);
      await expectTouchTargets(page);
    });

    test("sheet mỗi trò: Trộn + 'Unit N: titleEn'; lesson-13 không có ở Xếp câu nhanh", async ({ page }) => {
      await page.goto("/games/");
      for (let i = 0; i < GAME_IDS.length; i += 1) {
        const game = GAME_IDS[i];
        await stations(page).nth(i).click();
        const dlg = sheet(page);
        await expect(dlg).toBeVisible();
        await expect(dlg.getByRole("heading", { name: GAME_NAMES[game] })).toBeVisible();
        const radios = dlg.getByRole("radio");
        await expect(dlg.getByRole("radio", { name: /Trộn bài đã học/ })).toBeChecked();
        const expected = LESSONS.filter((l) => !(game === "quick-sentences" && l.id === "lesson-13")).map(
          (l) => `Unit ${l.unit}: ${l.titleEn}`
        );
        await expect(radios).toHaveCount(expected.length + 1);
        const labels = (await dlg.locator("label").allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim());
        expect(labels.slice(1)).toEqual(expected);
        if (game === "quick-sentences") {
          expect(labels.some((t) => t.startsWith("Unit 13:"))).toBe(false);
          expect(expected).toHaveLength(15);
        } else {
          expect(expected).toHaveLength(16);
        }
        // Chọn một bài → link Bắt đầu đổi theo.
        await dlg.getByText(expected[1], { exact: true }).click();
        const second = LESSONS.filter((l) => !(game === "quick-sentences" && l.id === "lesson-13"))[1];
        await expect(dlg.getByRole("link", { name: /Bắt đầu/ })).toHaveAttribute(
          "href",
          new RegExp(`game=${game}&lesson=${second.id}$`)
        );
        await expectNoHorizontalScroll(page);
        await expectTouchTargets(page, dlg);
        await dlg.getByRole("button", { name: "Đóng" }).click();
        await expect(dlg).toHaveCount(0);
      }
    });

    test("Chơi ngẫu nhiên vào một trò (Trộn) và đếm ngược ngay", async ({ page }) => {
      await page.goto("/games/");
      await page.getByRole("button", { name: /Chơi ngẫu nhiên/ }).click();
      await expect(page).toHaveURL(/\/games\/play\/\?game=(pairs|listen-find|quick-sentences|missing-word)&lesson=mix$/);
      const game = new URL(page.url()).searchParams.get("game") as (typeof GAME_IDS)[number];
      await expect(page.getByRole("heading", { level: 1, name: GAME_NAMES[game] })).toBeVisible();
      // Đã có thao tác người dùng → không cần nút "Bắt đầu", vào 3-2-1 rồi đồng hồ.
      await expect(startButton(page)).toHaveCount(0);
      await expect(countdownOverlay(page)).toHaveCount(0, { timeout: 10_000 });
      await expect(timer(page)).toBeVisible();
    });

    test("DA-01: bài cuối 'Unit 16' cuộn tới và bấm được trong sheet, không bị nút Bắt đầu che", async ({ page }) => {
      await page.goto("/games/");
      await stations(page).first().click();
      const dlg = sheet(page);
      await expect(dlg).toBeVisible();
      const last = LESSONS[LESSONS.length - 1];
      expect(last.unit).toBe(16);
      const label = dlg.locator("label", { hasText: `Unit 16: ${last.titleEn}` });
      await label.scrollIntoViewIfNeeded();
      const start = dlg.getByRole("link", { name: /Bắt đầu/ });
      const [lb, db, sb] = await Promise.all([label.boundingBox(), dlg.boundingBox(), start.boundingBox()]);
      expect(lb && db && sb).toBeTruthy();
      // Nằm trong dialog, trong khung nhìn, phía trên nút Bắt đầu.
      expect(lb!.y).toBeGreaterThanOrEqual(db!.y);
      expect(lb!.y + lb!.height).toBeLessThanOrEqual(sb!.y + 0.5);
      expect(db!.y + db!.height).toBeLessThanOrEqual(vp.height + 0.5);
      // Điểm giữa nhãn thuộc chính nhãn (không bị phần tử khác đè).
      const hit = await label.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!top && el.contains(top);
      });
      expect(hit).toBe(true);
      await label.click();
      await expect(dlg.getByRole("radio", { name: `Unit 16: ${last.titleEn}` })).toBeChecked();
      await expect(start).toHaveAttribute("href", new RegExp(`game=pairs&lesson=${last.id}$`));
    });

    test("bàn phím: mở sheet, chọn bài, Bắt đầu vào màn chơi", async ({ page }) => {
      await page.goto("/games/");
      const first = stations(page).first();
      await tabTo(page, first);
      await page.keyboard.press("Enter");
      const dlg = sheet(page);
      await expect(dlg).toBeVisible();
      await expect(dlg.getByRole("button", { name: "Đóng" })).toBeFocused();
      // Esc đóng, focus về trạm.
      await page.keyboard.press("Escape");
      await expect(dlg).toHaveCount(0);
      await expect(first).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(dlg).toBeVisible();
      // Tab tới radio Trộn, ArrowDown chọn Unit 1.
      await tabTo(page, dlg.getByRole("radio", { name: /Trộn bài đã học/ }));
      await page.keyboard.press("ArrowDown");
      await expect(dlg.getByRole("radio", { name: `Unit 1: ${LESSONS[0].titleEn}` })).toBeChecked();
      const start = dlg.getByRole("link", { name: /Bắt đầu/ });
      await tabTo(page, start);
      await expect(start).toBeInViewport();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/game=pairs&lesson=lesson-01$/);
      await expect(page.getByRole("heading", { level: 1, name: GAME_NAMES.pairs })).toBeVisible();
      await expect(startButton(page)).toHaveCount(0);
      await expect(timer(page)).toBeVisible({ timeout: 10_000 });
    });

    test("DA-07: mũi tên tới Unit 16 thì hộp cuộn cuộn theo, nhãn được chọn nằm trong vùng nhìn thấy", async ({
      page,
    }) => {
      await page.goto("/games/");
      await stations(page).first().click();
      const dlg = sheet(page);
      await expect(dlg).toBeVisible();
      const last = LESSONS[LESSONS.length - 1];
      expect(last.unit).toBe(16);
      await tabTo(page, dlg.getByRole("radio", { name: /Trộn bài đã học/ }));
      for (let i = 0; i < LESSONS.length; i += 1) await page.keyboard.press("ArrowDown");
      const radio16 = dlg.getByRole("radio", { name: `Unit 16: ${last.titleEn}` });
      await expect(radio16).toBeChecked();
      await expect(radio16).toBeFocused();
      const label = dlg.locator("label", { hasText: `Unit 16: ${last.titleEn}` });
      // Đo nhãn so với hộp cuộn (tổ tiên gần nhất có overflow-y auto/scroll).
      await expect
        .poll(() =>
          label.evaluate((el) => {
            let box = el.parentElement;
            while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
            if (!box) return { found: false, inside: false, scrollTop: 0 };
            const r = el.getBoundingClientRect();
            const b = box.getBoundingClientRect();
            return {
              found: true,
              inside: r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5,
              scrollTop: box.scrollTop,
            };
          })
        )
        .toMatchObject({ found: true, inside: true });
      await expect(label).toBeInViewport();
    });
  });
}

test("nút xóa dữ liệu ở /progress xóa cả kỷ lục Góc chơi (S-3)", async ({ page }) => {
  await page.goto("/progress/");
  await setItem(page, PROGRESS_KEY, SAMPLE_PROGRESS);
  await setItem(page, GAMES_KEY, {
    schemaVersion: 1,
    best: {
      pairs: { "lesson-01": {
          game: "pairs",
          selection: "lesson-01",
          score: 40,
          correct: 3,
          stars: 2,
          achievedAtMs: 1764640000000,
        }, },
      "listen-find": {},
      "quick-sentences": {},
      "missing-word": {},
    },
  });
  await setItem(page, MOCK_KEY, { schemaVersion: 1, results: [] });
  await page.reload();
  // Kỷ lục hiện ở sheet trước khi xóa.
  await page.goto("/games/");
  await stations(page).first().click();
  await sheet(page).getByText("Unit 1:", { exact: false }).first().click();
  await expect(sheet(page).getByText("40 điểm")).toBeVisible();

  await page.goto("/progress/");
  await page.getByRole("button", { name: /Xóa dữ liệu…/ }).click();
  await page.getByRole("button", { name: /Bấm lần nữa để xác nhận/ }).click();
  await expect(page.getByText("Đã mở khóa: 1/8 vòng")).toBeVisible();
  expect(await getItem(page, GAMES_KEY)).toBeNull();

  await page.goto("/games/");
  await stations(page).first().click();
  await sheet(page).getByText("Unit 1:", { exact: false }).first().click();
  await expect(sheet(page).getByText("Chưa có kỷ lục. Chơi thử nhé!")).toBeVisible();
});
