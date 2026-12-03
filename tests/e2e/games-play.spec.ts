import { test, expect, type Page } from "@playwright/test";
import {
  GAME_IDS,
  GAME_NAMES,
  GAME_PROMPTS,
  GAMES_KEY,
  PROGRESS_KEY,
  SAMPLE_PROGRESS,
  SENTENCE_REFS,
  answerListen,
  answerMissing,
  boardRegion,
  clearPlays,
  clearQuickRow,
  correctAction,
  countdownOverlay,
  expectNoVietnamese,
  getItem,
  makePairsMismatch,
  matchOnePair,
  missingSentence,
  mockSpeech,
  mp3Of,
  openGame,
  pairsCardCount,
  pairsMatchedCount,
  pairsFaceDownCount,
  pauseButton,
  playAgainButton,
  plays,
  qsCurrent,
  qsRowText,
  recordMediaPlays,
  resultHeading,
  resumeButton,
  runToEnd,
  score,
  sentenceText,
  setItem,
  solveQuick,
  startButton,
  statusRegion,
  tabTo,
  timer,
  timerSeconds,
  waitRunning,
  type GameId,
} from "./games-helpers";

// T-20 — Màn chơi 4 trò trên dữ liệu thật, giờ bằng page.clock.
// REQ-5, REQ-6, REQ-8, REQ-9, REQ-10, REQ-11, REQ-12, REQ-13, REQ-15, REQ-16, REQ-17, REQ-18.

test.beforeEach(async ({ page }) => {
  await mockSpeech(page);
  await recordMediaPlays(page);
  await page.clock.install();
});

/** Ghi tiến bộ mẫu và xóa kỷ lục trò chơi; trả tiến bộ đã parse để so sau. */
async function seed(page: Page) {
  await page.goto("/games/");
  await setItem(page, PROGRESS_KEY, SAMPLE_PROGRESS);
  await page.evaluate((k) => localStorage.removeItem(k), GAMES_KEY);
  return JSON.parse((await getItem(page, PROGRESS_KEY))!);
}

/** Đếm ngược 3-2-1 với đồng hồ đứng yên, mỗi nhịp tiến 1 giây bằng runFor. */
async function startWithVisibleCountdown(page: Page, game: GameId, click: () => Promise<void>) {
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 1000);
  await click();
  const overlay = countdownOverlay(page);
  await expect(overlay).toContainText("Ready?");
  await expect(overlay.locator("p.text-7xl")).toHaveText("3");
  await expect(page.getByRole("heading", { level: 1, name: GAME_NAMES[game] })).toBeVisible();
  await page.clock.runFor(1000);
  await expect(overlay.locator("p.text-7xl")).toHaveText("2");
  await page.clock.runFor(1000);
  await expect(overlay.locator("p.text-7xl")).toHaveText("1");
  await page.clock.runFor(1000);
  await expect(overlay.locator("p.text-7xl")).toHaveText("Go!");
  await page.clock.resume();
  await waitRunning(page);
  await expect(timer(page)).toHaveAttribute("aria-label", "Còn lại 60 giây");
}

/** Một thao tác sai; kiểm điểm không giảm. */
async function wrongAction(page: Page, game: GameId) {
  const before = await score(page);
  if (game === "pairs") {
    await makePairsMismatch(page, async (b) => {
      await page.waitForTimeout(200);
      expect(await score(page)).toBe(b);
    });
  } else if (game === "listen-find") {
    await answerListen(page, { correct: false });
  } else if (game === "quick-sentences") {
    await solveQuick(page, { correct: false });
    // Đủ thẻ nhưng sai: thẻ giữ nguyên chỗ để sửa tiếp.
    await expect(page.getByRole("group", { name: "Câu đang xếp" }).locator("button[data-slot]").first()).toBeVisible();
    await page.waitForTimeout(200);
    expect(await score(page)).toBe(before);
    await clearQuickRow(page);
  } else {
    await answerMissing(page, { correct: false });
    await expect(
      boardRegion(page, "missing-word").locator("ul > li > button[disabled]")
    ).toHaveCount(1);
  }
  await page.waitForTimeout(200);
  expect(await score(page), "sai không làm giảm điểm").toBeGreaterThanOrEqual(before);
  if (game !== "pairs") expect(await score(page)).toBe(before);
}

async function checkPause(page: Page) {
  await pauseButton(page).click();
  await expect(page.getByRole("dialog", { name: /Tạm dừng/ })).toBeVisible();
  await expect(resumeButton(page)).toBeFocused();
  await page.waitForTimeout(300);
  const before = await timerSeconds(page);
  await page.clock.fastForward(3000);
  await page.waitForTimeout(300);
  expect(await timerSeconds(page), "tạm dừng giữ giờ ≥ 2 giây").toBe(before);
  await resumeButton(page).click();
  await expect(page.getByRole("dialog", { name: /Tạm dừng/ })).toHaveCount(0);
  for (let i = 0; i < 10 && (await timerSeconds(page)) >= before; i += 1) {
    await page.clock.fastForward(1000);
    await page.waitForTimeout(100);
  }
  expect(await timerSeconds(page), "tiếp tục thì giờ giảm lại").toBeLessThan(before);
}

for (const game of GAME_IDS) {
  test(`${game}: 3-2-1 → sai/đúng → tạm dừng → hết giờ → kết quả, kỷ lục, Chơi lại`, async ({ page }) => {
    const progressBefore = await seed(page);
    await openGame(page, game);
    await startWithVisibleCountdown(page, game, () => startButton(page).click());

    const region = boardRegion(page, game);
    await expect(region.getByText(GAME_PROMPTS[game], { exact: true })).toBeVisible();
    await expectNoVietnamese(page, game);
    expect(await score(page)).toBe(0);

    // Sai trước: điểm không âm, không giảm.
    await wrongAction(page, game);
    await expectNoVietnamese(page, game);

    // Đúng: điểm tăng; từ/câu được đọc bằng mp3 của manifest.
    const before = await score(page);
    if (game !== "listen-find") await clearPlays(page);
    if (game === "pairs") {
      const word = await matchOnePair(page);
      await expect.poll(() => plays(page)).toContain(mp3Of(word));
    } else if (game === "listen-find") {
      await answerListen(page, { correct: true });
    } else if (game === "quick-sentences") {
      const text = await solveQuick(page, { correct: true });
      await expect.poll(() => plays(page)).toContain(mp3Of(text));
      // Chuyển sang câu kế, dòng câu trống.
      await expect.poll(() => qsRowText(page)).toBe("");
      await qsCurrent(page);
    } else {
      // Đứng giờ để giữ trạng thái "đã điền" (câu kế sau ~700ms) mà đọc câu đầy đủ.
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500);
      await answerMissing(page, { correct: true });
      await expect(missingSentence(page)).not.toContainText("___");
      const full = (await missingSentence(page).innerText()).trim();
      await page.clock.resume();
      const ids = SENTENCE_REFS.filter((r) => r.lessonId === "lesson-01" && r.games.includes("missing-word")).map(
        (r) => r.sourceQuestionId
      );
      expect(ids.map(sentenceText), "câu đầy đủ là câu nguồn").toContain(full);
      await expect.poll(() => plays(page)).toContain(mp3Of(full));
    }
    await expect.poll(() => score(page)).toBeGreaterThan(before);
    const scored = await score(page);
    await expectNoVietnamese(page, game);

    await checkPause(page);

    // Hết giờ → màn kết thúc.
    await runToEnd(page);
    const result = region;
    await expect(result.getByRole("img", { name: /^[123]\/3 sao$/ })).toBeVisible();
    expect(await scoreFromResult(page)).toBeGreaterThanOrEqual(scored);
    await expect(result.getByText("New record!")).toBeVisible();
    await expect(playAgainButton(page)).toBeVisible();
    await expect(playAgainButton(page)).toBeFocused();
    const body = await page.locator("body").innerText();
    expect(body).not.toMatch(/thua|thất bại/i);
    // "Chơi lại" có diện tích lớn nhất trong các nút/link của màn kết thúc.
    const areas = await result.locator("section").locator("a, button").evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return { t: (e.textContent ?? "").trim(), a: r.width * r.height };
      })
    );
    const again = areas.find((x) => x.t === "Chơi lại")!;
    for (const x of areas) expect(again.a).toBeGreaterThanOrEqual(x.a);

    // Kỷ lục lưu ở khóa riêng; tiến bộ học không đổi.
    const games = JSON.parse((await getItem(page, GAMES_KEY))!);
    expect(games.best[game]["lesson-01"].score).toBe(await scoreFromResult(page));
    expect(JSON.parse((await getItem(page, PROGRESS_KEY))!)).toEqual(progressBefore);

    // Chơi lại → 3-2-1 cùng trò; lượt thấp hơn không phải kỷ lục.
    await startWithVisibleCountdown(page, game, () => playAgainButton(page).click());
    expect(await score(page)).toBe(0);
    await runToEnd(page);
    await expect(result.getByText("New record!")).toHaveCount(0);
    expect(await scoreFromResult(page)).toBe(0);
    await expect(result.getByRole("img", { name: "1/3 sao" })).toBeVisible();
    expect(JSON.parse((await getItem(page, PROGRESS_KEY))!)).toEqual(progressBefore);
  });
}

async function scoreFromResult(page: Page): Promise<number> {
  return Number((await page.locator("dl dd").first().innerText()).replace(/\D/g, ""));
}

test("pairs: khớp → hai thẻ mở và đọc mp3 đúng từ; sai → không phát mp3; hết cặp → chia bàn mới", async ({
  page,
}) => {
  await openGame(page, "pairs");
  await startButton(page).click();
  await waitRunning(page);
  expect(await pairsCardCount(page)).toBe(6);

  // Sai: không có lần phát mp3 nào.
  await clearPlays(page);
  await makePairsMismatch(page, async () => {
    await page.waitForTimeout(300);
    expect(await plays(page)).toEqual([]);
  });

  // Khớp nốt các cặp còn lại của bàn (lượt sai ở trên có thể đã tình cờ khớp một cặp).
  const total = await pairsCardCount(page);
  for (let guard = 0; guard < 6 && (await pairsMatchedCount(page)) < total; guard += 1) {
    await clearPlays(page);
    const before = await score(page);
    const word = await matchOnePair(page);
    // Hai thẻ của cặp vẫn mở (aria-disabled, không còn nhãn "Thẻ số"), đọc đúng mp3 của từ.
    await expect.poll(() => plays(page)).toEqual([mp3Of(word)]);
    await expect.poll(() => score(page)).toBeGreaterThan(before);
  }
  expect(await pairsMatchedCount(page)).toBe(total);
  // Hết cặp → bàn mới, tất cả úp, chưa hết giờ.
  await expect.poll(() => pairsFaceDownCount(page), { timeout: 5000 }).toBe(6);
  await expect(resultHeading(page)).toHaveCount(0);
});

test("missing-word: 3 phương án, 3 câu đúng liên tiếp hiện combo x2 (không chữ Combo)", async ({ page }) => {
  await openGame(page, "missing-word");
  await startButton(page).click();
  await waitRunning(page);
  for (let i = 0; i < 3; i += 1) await answerMissing(page, { correct: true });
  const status = statusRegion(page);
  await expect(status.getByText(/^🔥\s*x2$/)).toBeVisible();
  expect(await status.innerText()).not.toMatch(/combo/i);
  for (let i = 0; i < 2; i += 1) await answerMissing(page, { correct: true });
  await expect(status.getByText(/^🔥\s*x3$/)).toBeVisible();
  // Sai → combo về x1 (huy hiệu ẩn), điểm giữ nguyên.
  const s = await score(page);
  await answerMissing(page, { correct: false });
  await expect(status.getByText(/x\d$/)).toHaveCount(0);
  expect(await score(page)).toBe(s);
});

for (const game of GAME_IDS) {
  test(`${game}: chỉ bàn phím — Bắt đầu và một thao tác đúng`, async ({ page }) => {
    await openGame(page, game);
    await tabTo(page, startButton(page));
    await page.keyboard.press("Enter");
    await waitRunning(page);
    await correctAction(page, game, "keyboard");
    await expect.poll(() => score(page)).toBeGreaterThan(0);
    // Focus vẫn nằm trong trang, nhìn thấy.
    const box = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      if (!a || a === document.body) return null;
      const r = a.getBoundingClientRect();
      // offsetWidth: bỏ qua transform của hiệu ứng lật (rotateY 90° lúc đầu).
      return { top: r.top, bottom: r.bottom, h: window.innerHeight, w: a.offsetWidth, html: a.outerHTML.slice(0, 300) };
    });
    if (box) {
      expect(box.w, `focus: ${box.html}`).toBeGreaterThan(0);
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.bottom).toBeLessThanOrEqual(box.h + 1);
    }
  });
}

test("tạm dừng: đóng bằng Esc hoặc Tiếp tục → focus về nút Tạm dừng (CR-05)", async ({ page }) => {
  await openGame(page, "pairs");
  await startButton(page).click();
  await waitRunning(page);
  const dialog = page.getByRole("dialog", { name: /Tạm dừng/ });

  await pauseButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await expect(resumeButton(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(pauseButton(page)).toBeEnabled();
  await expect(pauseButton(page)).toBeFocused();
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);

  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Enter"); // "Tiếp tục" đang focus
  await expect(dialog).toHaveCount(0);
  await expect(pauseButton(page)).toBeFocused();
});

test.describe("giảm chuyển động", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  for (const game of GAME_IDS) {
    test(`${game}: reduced motion → không animation trong vùng trò khi thao tác, vẫn chơi được`, async ({ page }) => {
      await openGame(page, game);
      await startButton(page).click();
      await waitRunning(page);
      const animations = () =>
        page.evaluate(() =>
          document
            .getAnimations()
            .filter((a) => {
              const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
              return !!t && !!t.closest("main") && a.playState !== "finished";
            })
            .map((a) => `${a.constructor.name}:${(a as CSSAnimation).animationName ?? ""}`)
        );
      expect(await animations()).toEqual([]);
      if (game === "listen-find") await answerListen(page, { correct: false });
      else if (game === "missing-word") await answerMissing(page, { correct: false });
      expect(await animations()).toEqual([]);
      await correctAction(page, game);
      expect(await animations()).toEqual([]);
      await expect.poll(() => score(page)).toBeGreaterThan(0);
      await runToEnd(page);
      expect(await animations()).toEqual([]);
    });
  }
});
