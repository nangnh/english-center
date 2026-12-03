import { test, expect, type Page, type TestInfo } from "@playwright/test";
import {
  GAME_IDS,
  VIEWPORTS,
  correctAction,
  countdownOverlay,
  expectNoScroll,
  expectTouchTargets,
  mockSpeech,
  openGame,
  pauseButton,
  recordMediaPlays,
  resumeButton,
  runToEnd,
  startButton,
  waitRunning,
} from "./games-helpers";

// T-20 — Màn chơi không cuộn (architecture.no_scroll), REQ-17:
// 4 trò × 360×740 và 1440×760 × trạng thái đếm ngược / đang chơi / tạm dừng / kết thúc.
// scrollHeight ≤ innerHeight + 1, scrollWidth ≤ clientWidth; a/button nhìn thấy ≥ 44×44.
// Ảnh chụp lưu trong test-results/ (testInfo.outputPath).

async function checkState(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: info.outputPath(`${name}.png`) });
  await expectNoScroll(page);
  await expectTouchTargets(page);
}

for (const vp of VIEWPORTS) {
  test.describe(`không cuộn ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test.beforeEach(async ({ page }) => {
      await mockSpeech(page);
      await recordMediaPlays(page);
      await page.clock.install();
    });

    for (const game of GAME_IDS) {
      test(`${game}: đếm ngược, đang chơi, tạm dừng, kết thúc`, async ({ page }, info) => {
        await openGame(page, game);
        await checkState(page, info, `${game}-${vp.name}-start`);

        // Đếm ngược: đứng giờ để chụp đúng lúc "3".
        await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
        await startButton(page).click();
        await expect(countdownOverlay(page)).toContainText("3");
        await checkState(page, info, `${game}-${vp.name}-countdown`);
        await page.clock.resume();
        await waitRunning(page);

        await checkState(page, info, `${game}-${vp.name}-running`);
        await correctAction(page, game);
        await checkState(page, info, `${game}-${vp.name}-running-after-correct`);

        await pauseButton(page).click();
        await expect(resumeButton(page)).toBeVisible();
        await checkState(page, info, `${game}-${vp.name}-paused`);
        await resumeButton(page).click();

        await runToEnd(page);
        await checkState(page, info, `${game}-${vp.name}-ended`);
      });
    }
  });
}
