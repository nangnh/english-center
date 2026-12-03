import { test, expect, type Page } from "@playwright/test";
import {
  GAME_IDS,
  answerListen,
  boardRegion,
  clearPlays,
  listenTextMode,
  matchOnePair,
  mp3Of,
  openGame,
  plays,
  recordMediaPlays,
  removeSpeech,
  resultHeading,
  runToEnd,
  score,
  solveQuick,
  answerMissing,
  correctAction,
  startButton,
  waitRunning,
} from "./games-helpers";

// T-20 — Âm thanh Góc chơi theo MG-01 (REQ-9, REQ-11, REQ-14):
// - gỡ window.speechSynthesis: mp3 của manifest vẫn phát, không lỗi console chặn trò;
// - chặn /audio/*.mp3 + gỡ speechSynthesis: Nghe và tìm hiện chữ và chơi tới màn kết thúc;
// - không request âm thanh ra ngoài origin.

/** Ghi lỗi trang và lỗi console (bỏ lỗi tải tài nguyên do test tự chặn). */
function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (/Failed to load resource|net::ERR_FAILED|ERR_ABORTED/.test(t)) return;
    errors.push(`console: ${t}`);
  });
  return errors;
}

test.describe("không có Web Speech, mp3 vẫn phát", () => {
  test.beforeEach(async ({ page }) => {
    await removeSpeech(page);
    await recordMediaPlays(page);
    await page.clock.install();
  });

  test("4 trò: từ/câu đúng phát mp3 của manifest, không lỗi console", async ({ page }) => {
    const errors = collectErrors(page);
    for (const game of GAME_IDS) {
      await openGame(page, game);
      expect(await page.evaluate(() => typeof window.speechSynthesis)).toBe("undefined");
      await startButton(page).click();
      await waitRunning(page);
      if (game === "pairs") {
        await clearPlays(page);
        const word = await matchOnePair(page);
        await expect.poll(() => plays(page)).toContain(mp3Of(word));
      } else if (game === "listen-find") {
        // Tự phát mp3 của từ đích; chọn đúng nhờ mp3 đó.
        await answerListen(page, { correct: true });
        await expect(listenTextMode(page)).toHaveCount(0);
      } else if (game === "quick-sentences") {
        await clearPlays(page);
        const text = await solveQuick(page, { correct: true });
        await expect.poll(() => plays(page)).toContain(mp3Of(text));
      } else {
        await clearPlays(page);
        await answerMissing(page, { correct: true });
        await expect.poll(async () => (await plays(page)).length).toBeGreaterThan(0);
        const p = (await plays(page))[0];
        expect(p).toMatch(/^\/audio\/[0-9a-f]+\.mp3$/);
      }
      await expect.poll(() => score(page)).toBeGreaterThan(0);
      await runToEnd(page);
    }
    expect(errors).toEqual([]);
  });
});

test.describe("mp3 bị chặn và không có Web Speech", () => {
  test.beforeEach(async ({ page }) => {
    await removeSpeech(page);
    await page.route("**/audio/*.mp3", (route) => route.abort());
    await page.clock.install();
  });

  test("Nghe và tìm hiện chữ của từ, vẫn chơi được tới màn kết thúc", async ({ page }) => {
    const errors = collectErrors(page);
    await openGame(page, "listen-find");
    await startButton(page).click();
    await waitRunning(page);
    await expect(listenTextMode(page)).toBeVisible({ timeout: 10_000 });
    const t1 = await answerListen(page, { correct: true, audioMode: "text" });
    await expect.poll(() => score(page)).toBeGreaterThan(0);
    const s1 = await score(page);
    // Câu kế: vẫn chế độ chữ, chọn đúng lần nữa.
    await answerListen(page, { correct: true, audioMode: "text", prevTarget: t1 });
    await expect.poll(() => score(page)).toBeGreaterThan(s1);
    await runToEnd(page);
    await expect(boardRegion(page, "listen-find").getByRole("img", { name: /^[123]\/3 sao$/ })).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test("không request âm thanh hay tài nguyên ngoài origin khi chơi 4 trò", async ({ page, baseURL }) => {
  // mp3 thật (play gốc) để thấy request tệp âm thanh; Web Speech bị gỡ.
  await removeSpeech(page);
  await recordMediaPlays(page, { passthrough: true });
  await page.clock.install();
  const origin = new URL(baseURL!).origin;
  const external: string[] = [];
  const audioReqs: string[] = [];
  page.on("request", (r) => {
    const u = r.url();
    if (u.startsWith("data:") || u.startsWith("blob:")) return;
    if (new URL(u).origin !== origin) external.push(u);
    if (r.resourceType() === "media" || /\.(mp3|wav|ogg|m4a|aac)(\?|$)/i.test(u)) audioReqs.push(u);
  });
  for (const game of GAME_IDS) {
    await openGame(page, game);
    await startButton(page).click();
    await waitRunning(page);
    await correctAction(page, game);
    await expect.poll(() => score(page)).toBeGreaterThan(0);
    await runToEnd(page);
    await expect(resultHeading(page)).toBeVisible();
  }
  expect(external, "request ngoài origin").toEqual([]);
  expect(audioReqs.length, "có tải mp3 cùng origin").toBeGreaterThan(0);
  for (const u of audioReqs) expect(new URL(u).origin).toBe(origin);
});
