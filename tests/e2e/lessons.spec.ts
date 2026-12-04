import { test, expect, type Locator } from "@playwright/test";
import { mockSpeech } from "./helpers";

// Chạy ở viewport 360px (điện thoại nhỏ) cho mọi project.
test.use({ viewport: { width: 360, height: 740 } });

test.beforeEach(async ({ page }) => {
  await mockSpeech(page, true);
});

async function expectTouchTarget(loc: Locator) {
  const box = await loc.boundingBox();
  expect(box, "phần tử phải hiển thị").not.toBeNull();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
}

/** Bấm Tab cho tới khi `loc` nhận tiêu điểm (tối đa `max` lần). */
async function tabTo(page: import("@playwright/test").Page, loc: Locator, max = 60) {
  for (let i = 0; i < max; i += 1) {
    if (await loc.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(loc).toBeFocused();
}

async function expectNoHorizontalScroll(page: import("@playwright/test").Page, label: string) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow, `${label}: không được cuộn ngang`).toBeLessThanOrEqual(0);
}

const NEW_UNITS = Array.from({ length: 12 }, (_, i) => i + 5); // Unit 5–16
const pad = (n: number) => String(n).padStart(2, "0");

test("trang chủ → Bài học → danh sách 16 thẻ bài", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Bài học/ }).first().click();
  await expect(page).toHaveURL(/\/lessons\/?$/);
  await expect(page.getByRole("heading", { name: "Bài học" })).toBeVisible();
  const cards = page.locator('a[href^="/lessons/?unit="]').filter({ hasText: /Unit \d/ });
  await expect(cards).toHaveCount(16);
  await expectTouchTarget(page.getByRole("link", { name: /Học bài tiếp theo/ }));
  // TD-11 (DA-002): thẻ chào, chip phonics và số từ mới theo thiết kế B.
  await expect(page.getByText("Vườn bài học Lớp 2")).toBeVisible();
  await expect(cards.first().locator('span[lang="en"]').nth(1)).toHaveText("p");
  await expect(cards.nth(4).locator('span[lang="en"]').nth(1)).toHaveText("qu");
  await expect(cards.first()).toContainText("3 từ mới");
  // Tên bài không bị ngắt giữa chữ: mỗi từ nằm trọn trong thẻ.
  for (let i = 0; i < 16; i += 1) {
    await cards.nth(i).scrollIntoViewIfNeeded();
    await expectTouchTarget(cards.nth(i));
    const title = cards.nth(i).locator('span[lang="en"]').first();
    const fits = await title.evaluate((el) => el.scrollWidth <= el.clientWidth);
    expect(fits, `tên bài thẻ ${i + 1} bị cắt`).toBe(true);
  }
  // Không tràn ngang ở 360px.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("Unit 1: thẻ từ, nút trước/sau, phím mũi tên, không có tiếng Việt", async ({ page }) => {
  await page.goto("/lessons/");
  await page.locator('a[href^="/lessons/?unit=1"]').filter({ hasText: /Unit 1/ }).first().click();
  await expect(page).toHaveURL(/unit=1/);

  const card = page.getByRole("region", { name: "Word card" });
  const img = card.getByRole("img");
  const word = card.locator("p").first();
  const prev = page.getByRole("button", { name: "Từ trước" });
  const next = page.getByRole("button", { name: "Từ sau" });
  const counter = page.getByText(/^\d+ \/ \d+$/);

  await expect(img).toBeVisible();
  await expect(img).toHaveAttribute("alt", /\S/);
  await expect(word).toHaveText(/^[A-Za-z' -]+$/);
  await expect(counter).toHaveText(/^1 \/ \d+$/);
  await expect(prev).toBeDisabled();
  await expectTouchTarget(prev);
  await expectTouchTarget(next);

  const first = await word.innerText();

  // Nút "sau" rồi "trước".
  await next.click();
  await expect(counter).toHaveText(/^2 \/ /);
  await expect(word).not.toHaveText(first);
  await prev.click();
  await expect(counter).toHaveText(/^1 \/ /);
  await expect(word).toHaveText(first);

  // Chỉ dùng bàn phím: mũi tên phải/trái.
  await page.keyboard.press("ArrowRight");
  await expect(counter).toHaveText(/^2 \/ /);
  await page.keyboard.press("ArrowRight");
  await expect(counter).toHaveText(/^3 \/ /);
  await page.keyboard.press("ArrowLeft");
  await expect(counter).toHaveText(/^2 \/ /);

  // Duyệt hết các thẻ: mỗi thẻ có tranh, từ tiếng Anh, không ký tự tiếng Việt.
  const total = Number((await counter.innerText()).split("/")[1]);
  expect(total).toBeGreaterThan(0);
  const vi = /[ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
  await page.keyboard.press("Home").catch(() => {});
  for (let i = 0; i < total + 2; i += 1) {
    if (await prev.isEnabled()) await prev.click();
  }
  await expect(counter).toHaveText(new RegExp(`^1 / ${total}$`));
  for (let i = 0; i < total; i += 1) {
    await expect(counter).toHaveText(`${i + 1} / ${total}`);
    await expect(img).toBeVisible();
    const text = await card.innerText();
    expect(text, `thẻ ${i + 1} có ký tự tiếng Việt`).not.toMatch(vi);
    const alt = (await img.getAttribute("alt")) ?? "";
    expect(alt).not.toMatch(vi);
    if (i < total - 1) await page.keyboard.press("ArrowRight");
  }
  await expect(next).toBeDisabled();
});

test("Unit 1: Luyện bài này → /play/?round=lesson-01 hiện câu đầu", async ({ page }) => {
  await page.goto("/lessons/?unit=1");
  const practice = page.getByRole("link", { name: /Luyện bài này/ });
  await expectTouchTarget(practice);
  await practice.click();
  await expect(page).toHaveURL(/\/play\/\?round=lesson-01$/);
  await expect(page.getByText(/Câu 1\/\d+/)).toBeVisible();
});

test("Unit 1: Luyện nhanh 5 câu → quick-lesson-01 (chỉ bàn phím)", async ({ page }) => {
  await page.goto("/lessons/?unit=1");
  const quick = page.getByRole("link", { name: /Luyện nhanh 5 câu/ });
  await expectTouchTarget(quick);
  // Đưa tiêu điểm vào liên kết bằng Tab rồi Enter.
  for (let i = 0; i < 20; i += 1) {
    if (await quick.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(quick).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/play\/\?round=quick-lesson-01$/);
  await expect(page.getByText(/Câu 1\/5/)).toBeVisible();
});

// TD-12: nút loa ở header trang bài học, dùng chung cài đặt âm thanh với màn làm bài.
test("header Bài học có nút loa; tắt ở đây thì màn làm bài cũng tắt", async ({ page }) => {
  await page.goto("/lessons/");
  const off = page.getByRole("button", { name: "Tắt âm thanh" });
  await expect(off).toBeVisible();
  await expectTouchTarget(off);
  await off.click();
  await expect(page.getByRole("button", { name: "Bật âm thanh" })).toHaveAttribute("aria-pressed", "false");
  await page.goto("/lessons/?unit=1");
  await expect(page.getByRole("button", { name: "Bật âm thanh" })).toBeVisible();
  await page.goto("/play/?round=lesson-01");
  await expect(page.getByRole("button", { name: "Bật âm thanh" })).toBeVisible();
});

// T-15: Unit 5–16.
for (const vp of [
  { width: 360, height: 740 },
  { width: 1440, height: 760 },
]) {
  test(`không cuộn ngang ở ${vp.width}×${vp.height}: /lessons và Unit 5–16`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto("/lessons/");
    await expect(page.getByRole("heading", { name: "Bài học" })).toBeVisible();
    await expectNoHorizontalScroll(page, "/lessons");
    for (const u of NEW_UNITS) {
      await page.goto(`/lessons/?unit=${u}`);
      const heading = page.getByRole("heading", { name: new RegExp(`Unit ${u}:`) });
      await expect(heading).toBeVisible();
      await expect(page.getByRole("region", { name: "Word card" }).getByRole("img")).toBeVisible();
      await expectNoHorizontalScroll(page, `Unit ${u}`);
      await expectTouchTarget(page.getByRole("button", { name: "Từ trước" }));
      await expectTouchTarget(page.getByRole("button", { name: "Từ sau" }));
      await expectTouchTarget(page.getByRole("link", { name: /Luyện bài này/ }));
      await expectTouchTarget(page.getByRole("link", { name: /Luyện nhanh 5 câu/ }));
    }
  });
}

test("chỉ bàn phím: /lessons → Unit 13 có 4 từ", async ({ page }) => {
  await page.goto("/lessons/");
  const card = page.locator('a[href="/lessons/?unit=13"]').filter({ hasText: /Unit 13/ });
  await expect(card).toHaveCount(1);
  await expectTouchTarget(card);
  await tabTo(page, card);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/unit=13$/);
  await expect(page.getByRole("heading", { name: /Unit 13:/ })).toBeVisible();
  const counter = page.getByText(/^\d+ \/ \d+$/);
  await expect(counter).toHaveText("1 / 4");
  const img = page.getByRole("region", { name: "Word card" }).getByRole("img");
  for (let i = 1; i <= 4; i += 1) {
    await expect(counter).toHaveText(`${i} / 4`);
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute("alt", /\S/);
    if (i < 4) await page.keyboard.press("ArrowRight");
  }
  await expect(page.getByRole("button", { name: "Từ sau" })).toBeDisabled();
});

test("chỉ bàn phím: Unit 16 → Luyện bài này → /play/?round=lesson-16 hiện câu đầu", async ({ page }) => {
  await page.goto("/lessons/");
  const card = page.locator('a[href="/lessons/?unit=16"]').filter({ hasText: /Unit 16/ });
  await tabTo(page, card);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/unit=16$/);
  const practice = page.getByRole("link", { name: /Luyện bài này/ });
  await expectTouchTarget(practice);
  await tabTo(page, practice);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/play/\\?round=lesson-${pad(16)}$`));
  await expect(page.getByText(/Câu 1\/\d+/)).toBeVisible();
});

test("chỉ bàn phím: Unit 16 → Luyện nhanh 5 câu → quick-lesson-16", async ({ page }) => {
  await page.goto("/lessons/?unit=16");
  const quick = page.getByRole("link", { name: /Luyện nhanh 5 câu/ });
  await expectTouchTarget(quick);
  await tabTo(page, quick);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/play/\\?round=quick-lesson-${pad(16)}$`));
  await expect(page.getByText(/Câu 1\/5/)).toBeVisible();
});

// DA-01 (30/11/2026): unscramble từ dài ở 360×740: mọi ô chữ (kho và ô đã ghép) rộng ≥44px, không cuộn ngang.
test.describe("DA-01: ô chữ unscramble từ dài ≥44px @ 360×740", () => {
  const cases = [
    { id: "g-301", word: "grandmother", round: "lesson-14" },
    { id: "g-168", word: "volleyball", round: "lesson-08" },
    { id: "g-103", word: "question", round: "lesson-05" },
  ];
  for (const c of cases) {
    test(`${c.id} "${c.word}"`, async ({ page }) => {
      await page.goto("/");
      await page.evaluate(
        ({ qid, round }) => {
          const now = Date.now();
          localStorage.setItem(
            "english-garden:progress:v1",
            JSON.stringify({
              schemaVersion: 1,
              unlockedRoundIds: ["round-1"],
              bestByRound: {},
              attempts: [
                {
                  id: `e2e-${qid}`,
                  mode: "round",
                  roundId: round,
                  questionIds: [qid],
                  answersById: {},
                  evaluationsById: {},
                  currentIndex: 0,
                  startedAtMs: now,
                  deadlineMs: now + 30 * 60 * 1000,
                  status: "playing",
                  audioFallbackIds: [],
                },
              ],
              activeAttemptId: `e2e-${qid}`,
            })
          );
        },
        { qid: c.id, round: c.round }
      );
      await page.goto(`/play/?round=${c.round}`);
      const pool = page.getByRole("list", { name: "Chữ cái để chọn" }).getByRole("button");
      await expect(pool).toHaveCount(c.word.length);
      const widths = async (loc: Locator) =>
        loc.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
      for (const [i, w] of (await widths(pool)).entries()) {
        expect(w, `ô kho ${i + 1} rộng ${w}px`).toBeGreaterThanOrEqual(44);
      }
      await expectNoHorizontalScroll(page, `${c.id} trước khi ghép`);
      // Ghép hết các chữ vào khu "Từ đang ghép" rồi đo ô đã ghép.
      for (let k = 0; k < c.word.length; k += 1) await pool.nth(k).click();
      const slots = page.getByRole("list", { name: "Từ đang ghép" }).getByRole("button");
      await expect(slots).toHaveCount(c.word.length);
      for (const [i, w] of (await widths(slots)).entries()) {
        expect(w, `ô đã ghép ${i + 1} rộng ${w}px`).toBeGreaterThanOrEqual(44);
      }
      await expectNoHorizontalScroll(page, `${c.id} sau khi ghép`);
    });
  }
});

// DA-02 (30/11/2026): /lessons @ 360×740, Tab tới thẻ Unit 5–14: thẻ được focus nằm trọn trên thanh CTA dính đáy.
test("DA-02: thẻ bài được focus không bị thanh Học bài tiếp theo che", async ({ page }) => {
  await page.goto("/lessons/");
  const cards = page.locator('a[href^="/lessons/?unit="]').filter({ hasText: /Unit \d/ });
  await expect(cards).toHaveCount(16);
  const cta = page.locator(".eg-lessons-cta");
  await expect(cta).toBeVisible();
  for (let i = 4; i <= 13; i += 1) {
    await tabTo(page, cards.nth(i), 80);
    await page.waitForTimeout(50);
    const card = await cards.nth(i).evaluate((el) => el.getBoundingClientRect().toJSON());
    const bar = await cta.evaluate((el) => el.getBoundingClientRect().toJSON());
    expect(card.top, `thẻ ${i + 1} trên mép trên màn hình`).toBeGreaterThanOrEqual(0);
    expect(card.bottom, `thẻ ${i + 1} bị CTA che (đáy ${card.bottom} > CTA ${bar.top})`).toBeLessThanOrEqual(bar.top);
  }
});

// DA-06 (cổng 4, 30/11/2026): unscramble ở 360×740. Hàng "Từ đang ghép" vừa 6 ô 44px
// mỗi hàng và giữ sẵn chiều cao cuối cùng, nên hàng chữ cái không dịch khi trẻ bấm.
test.describe("DA-06: hàng ghép unscramble @ 360×740", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  async function openSingle(page: import("@playwright/test").Page, qid: string, round: string) {
    await page.goto("/");
    await page.evaluate(
      ({ qid, round }) => {
        const now = Date.now();
        localStorage.setItem(
          "english-garden:progress:v1",
          JSON.stringify({
            schemaVersion: 1,
            unlockedRoundIds: ["round-1"],
            bestByRound: {},
            attempts: [
              {
                id: `e2e-${qid}`,
                mode: "round",
                roundId: round,
                questionIds: [qid],
                answersById: {},
                evaluationsById: {},
                currentIndex: 0,
                startedAtMs: now,
                deadlineMs: now + 30 * 60 * 1000,
                status: "playing",
                audioFallbackIds: [],
              },
            ],
            activeAttemptId: `e2e-${qid}`,
          })
        );
      },
      { qid, round }
    );
    await page.goto(`/play/?round=${round}`);
  }

  /** Vị trí trên của phần tử so với đầu tài liệu (không phụ thuộc cuộn). */
  const docTop = (loc: Locator) =>
    loc.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);

  async function expectAllTiles44(loc: Locator, label: string) {
    const boxes = await loc.evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return { w: r.width, h: r.height };
      })
    );
    for (const [i, b] of boxes.entries()) {
      expect(b.w, `${label} ${i + 1} rộng ${b.w}px`).toBeGreaterThanOrEqual(44);
      expect(b.h, `${label} ${i + 1} cao ${b.h}px`).toBeGreaterThanOrEqual(44);
    }
  }

  test('g-042 "kitten": 6 ô đã ghép nằm trên MỘT hàng', async ({ page }) => {
    await openSingle(page, "g-042", "lesson-02");
    const pool = page.getByRole("list", { name: "Chữ cái để chọn" }).getByRole("button");
    await expect(pool).toHaveCount(6);
    for (let k = 0; k < 6; k += 1) await pool.nth(k).click();
    const slots = page.getByRole("list", { name: "Từ đang ghép" }).getByRole("button");
    await expect(slots).toHaveCount(6);
    const tops = await slots.evaluateAll((els) =>
      els.map((e) => Math.round(e.getBoundingClientRect().top))
    );
    expect(new Set(tops).size, `các ô đã ghép ở nhiều hàng: top = ${tops.join(", ")}`).toBe(1);
    await expectAllTiles44(slots, "ô đã ghép");
    await expectNoHorizontalScroll(page, "g-042 sau khi ghép");
  });

  for (const c of [
    { id: "g-301", word: "grandmother", round: "lesson-14" },
    { id: "g-103", word: "question", round: "lesson-05" },
  ]) {
    test(`${c.id} "${c.word}" (${c.word.length} chữ): hàng chữ cái không dịch khi bấm`, async ({ page }) => {
      await openSingle(page, c.id, c.round);
      const poolList = page.getByRole("list", { name: "Chữ cái để chọn" });
      const pool = poolList.getByRole("button");
      await expect(pool).toHaveCount(c.word.length);
      await expectAllTiles44(pool, "ô kho");
      await expectNoHorizontalScroll(page, `${c.id} trước khi ghép`);
      const top0 = await docTop(poolList);
      const slots = page.getByRole("list", { name: "Từ đang ghép" }).getByRole("button");
      for (let k = 0; k < c.word.length; k += 1) {
        await pool.nth(k).click();
        await expect(slots).toHaveCount(k + 1);
        const top = await docTop(poolList);
        expect(
          Math.abs(top - top0),
          `${c.id}: sau lần bấm ${k + 1}, hàng chữ cái dịch từ ${top0}px sang ${top}px`
        ).toBeLessThanOrEqual(1);
        await expectNoHorizontalScroll(page, `${c.id} sau lần bấm ${k + 1}`);
      }
      await expectAllTiles44(slots, "ô đã ghép");
      await expectAllTiles44(pool, "ô kho");
    });
  }
});
