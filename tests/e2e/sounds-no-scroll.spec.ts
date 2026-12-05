import { test, expect, type Page, type TestInfo } from "@playwright/test";
import {
  FB,
  SETS,
  VIEWPORTS,
  answerItem,
  audioAlert,
  chooseAndCheck,
  correctIndex,
  expectButtonsInViewport,
  expectNoScroll,
  expectResult,
  expectTilesUsable,
  expectTouchTargets,
  feedbackStatus,
  goNext,
  leaveMeet,
  mockSpeech,
  openSounds,
  queueOf,
  recordMediaPlays,
  removeSpeech,
  shotPath,
  soundCard,
  tileSpeakers,
  wrongIndex,
} from "./sounds-helpers";

// T-17 — Luyện âm một màn hình (P-7), REQ-11, REQ-12:
// 16 bài × 360×740 và 1440×760 × mọi trạng thái: Meet, Find trước/sau chấm, thử lại,
// sai lần 2 (giải thích dài nhất), Odd one out, kết quả; thêm chế độ thay thế (chữ dưới tranh).
// scrollHeight ≤ innerHeight + 1, không cuộn ngang, a/button nhìn thấy ≥ 44×44 và nằm trong khung.
// Ảnh chụp: SOUNDS_SHOTS_DIR (qa-logs của run) hoặc test-results/.

async function checkState(page: Page, info: TestInfo, name: string) {
  // Chỉ chụp ở một project để đỡ trùng; kiểm bố cục ở mọi project.
  if (info.project.name === "desktop-chromium") await page.screenshot({ path: shotPath(info, name) });
  await expectNoScroll(page);
  await expectTouchTargets(page);
  await expectButtonsInViewport(page);
}

for (const vp of VIEWPORTS) {
  test.describe(`không cuộn ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    for (const set of SETS) {
      test(`${set.lessonId}: Meet, Find, thử lại, sai lần 2, Odd, kết quả`, async ({ page }, info) => {
        await mockSpeech(page);
        await recordMediaPlays(page);
        const queue = queueOf(set);
        const firstOdd = queue.findIndex((q) => q.step === "odd");
        const tag = `${set.lessonId}-${vp.name}`;
        await openSounds(page, set);
        await checkState(page, info, `${tag}-meet`);

        await leaveMeet(page);
        for (let i = 0; i < queue.length; i += 1) {
          const item = queue[i];
          const shoot = i === 0 || i === firstOdd;
          const s = item.step === "find" ? "find" : "odd";
          if (shoot) {
            await checkState(page, info, `${tag}-${s}-start`);
            await expectTilesUsable(page);
            // Đã chọn, chưa chấm.
            await tileButtonsSelect(page, wrongIndex(item));
            await checkState(page, info, `${tag}-${s}-selected`);
            // Thử lại.
            await page.getByRole("button", { name: "Kiểm tra", exact: true }).click();
            await expect(feedbackStatus(page)).toHaveText(FB.retry);
            await checkState(page, info, `${tag}-${s}-retry`);
            // Sai lần 2: lộ ✓, chữ dưới tranh, giải thích.
            await chooseAndCheck(page, wrongIndex(item, [wrongIndex(item)]));
            await expect(feedbackStatus(page)).toContainText(FB.wrong);
            await expect(feedbackStatus(page)).toContainText(item.explanationEn);
            await checkState(page, info, `${tag}-${s}-graded-wrong`);
          } else {
            await chooseAndCheck(page, correctIndex(item));
            await expect(feedbackStatus(page)).toContainText(FB.correct);
            if (i === 1) await checkState(page, info, `${tag}-${s}-graded-correct`);
          }
          await goNext(page, i === queue.length - 1);
        }
        await expectResult(page, set, queue.length - 2);
        await checkState(page, info, `${tag}-result`);
      });
    }

    for (const lessonId of ["lesson-13", "lesson-14", "lesson-11", "lesson-05"]) {
      test(`${lessonId}: chế độ thay thế (không phát được âm) không cuộn`, async ({ page }, info) => {
        const set = SETS.find((s) => s.lessonId === lessonId)!;
        await removeSpeech(page);
        await page.route("**/audio/*.mp3", (route) => route.abort());
        const tag = `${lessonId}-${vp.name}-fallback`;
        await openSounds(page, set);
        await soundCard(page).getByRole("button").first().click();
        await expect(audioAlert(page)).toBeVisible();
        await checkState(page, info, `${tag}-meet`);
        await leaveMeet(page);
        const queue = queueOf(set);
        for (let i = 0; i < queue.length; i += 1) {
          const item = queue[i];
          await expect(tileSpeakers(page).first()).toBeDisabled();
          if (i === 0) {
            await checkState(page, info, `${tag}-find`);
            await answerItem(page, item, "retry", { fallback: true });
            await checkState(page, info, `${tag}-find-graded`);
          } else {
            await answerItem(page, item, "correct", { fallback: true });
            if (item.step === "odd") await checkState(page, info, `${tag}-odd-graded`);
          }
          await goNext(page, i === queue.length - 1);
        }
        await expectResult(page, set, queue.length);
        await checkState(page, info, `${tag}-result`);
      });
    }
  });
}

async function tileButtonsSelect(page: Page, idx: number) {
  const btn = page.locator('ul[aria-labelledby^="phonics-prompt-"] > li > button[aria-pressed]').nth(idx);
  await btn.click();
  await expect(btn).toHaveAttribute("aria-pressed", "true");
}
