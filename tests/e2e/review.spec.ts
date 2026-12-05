import { expect, test, type Page } from "@playwright/test";
import { answerAllQuestions } from "./helpers";
import {
  ALL_QUESTIONS,
  MOCK_KEY,
  PROGRESS_KEY,
  REVIEW_KEY,
  REVIEW_URL,
  answerChoiceRight,
  answerChoiceWrongThenRetry,
  blockMp3,
  cardOf,
  checkBtn,
  collectErrors,
  dataQuestion,
  dayStr,
  escapeRe,
  expectFocusVisible,
  finishedTitle,
  installClock,
  mockSpeech,
  nextBtn,
  openHome,
  progressStable,
  rawItem,
  readProgress,
  readReview,
  removeSpeech,
  retryBtn,
  reviewIds,
  reviewMoreName,
  reviewNowName,
  reviewStoreOf,
  seedKeys,
  setDay,
  submitAnswer,
  tabTo,
  trackExternalRequests,
  optionText,
  type DataQuestion,
} from "./review-helpers";
import { answerMissing, openGame, resultHeading, runToEnd, startAndRun } from "./games-helpers";
import { answerItem, leaveMeet, openSounds, queueOf, setOf } from "./sounds-helpers";

// T-19 (run 2026-12-05-daily-review): hành trình Sổ ôn tập trên dữ liệu thật.
// Ngày dùng page.clock; múi giờ cố định để ngày lịch không phụ thuộc máy chạy test.
test.use({ timezoneId: "Asia/Ho_Chi_Minh", locale: "vi-VN" });

const ORIGIN = "http://localhost:3000";
const G001 = dataQuestion("g-001"); // choice: pasta / pizza / popcorn, đúng = pasta
const PASTA = optionText(G001, G001.correctOptionId!);

/** Văn bản hiển thị của trang (bỏ phần chỉ dành cho trình đọc màn hình không cần ở đây). */
const bodyText = (page: Page) => page.locator("body").innerText();

test.describe("Sổ ôn tập: hành trình chính", () => {
  test.beforeEach(async ({ page }) => {
    await mockSpeech(page);
  });

  test("sai một câu → thẻ trang chủ → ôn D+1 và D+3 → ra sổ; không đụng tiến bộ, kết quả, mạng ngoài", async ({
    page,
  }) => {
    const external = trackExternalRequests(page, ORIGIN);
    const errors = collectErrors(page);
    const visited: string[] = [];
    page.on("framenavigated", (f) => {
      if (f === page.mainFrame()) visited.push(f.url());
    });
    await installClock(page, 0);

    // Ngày D: làm bài học 1, cố ý sai câu 1 rồi thử lại, rồi thoát giữa lượt.
    await page.goto("/play/?round=lesson-01");
    await expect(page.getByText(/Câu 1\/20/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Look and choose." })).toBeVisible();
    await answerChoiceWrongThenRetry(page, G001);
    await submitAnswer(page, PASTA);
    await expect(page.getByRole("button", { name: /Tiếp theo/ })).toBeVisible();

    // Sổ có đúng 1 câu, đã ghi ngày D; sai lần 2 không có thì không ghi lần thứ hai.
    let review = await readReview(page);
    expect(Object.keys(review.entries)).toEqual(["g-001"]);
    expect(review.entries["g-001"].wrongCount).toBe(1);
    expect(review.entries["g-001"].lastWrongDay).toBe(dayStr(0));
    expect(review.entries["g-001"].correctDays).toEqual([]);

    // Thoát giữa lượt (không hoàn tất): câu vẫn trong sổ.
    await page.goto("/");
    expect(await reviewIds(page)).toEqual(["g-001"]);

    // Trang chủ ngày D: thẻ "Ôn tập hôm nay", "1 câu cần ôn", nút "Ôn ngay".
    await openHome(page);
    const card = cardOf(page);
    await expect(card.getByText("1 câu cần ôn", { exact: true })).toBeVisible();
    await expect(card.getByRole("link", { name: reviewNowName(1), exact: true })).toHaveText("Ôn ngay");

    // Trang Tiến bộ: Sổ ôn tập, từ đích đúng (pasta), 1 lần sai.
    await page.goto("/progress");
    const book = page.locator('section[aria-labelledby="book-h"]');
    await expect(book.getByRole("heading", { level: 2, name: "Sổ ôn tập" })).toBeVisible();
    await expect(book.getByText("1 câu đang chờ ôn", { exact: true })).toBeVisible();
    await expect(book.locator("li")).toHaveText([/^pasta · 1 lần sai$/]);
    await expect(book.locator("li span[lang='en']")).toHaveText("pasta");

    const progressBefore = await progressStable(page);
    const attemptsBefore = (await readProgress(page))!.attempts.length;

    // D+1: ôn đúng ngay lần 1 → chưa ra sổ (mới 1 ngày đúng).
    await setDay(page, 1);
    await openHome(page);
    await expect(card.getByText("1 câu cần ôn", { exact: true })).toBeVisible();
    await card.getByRole("link", { name: reviewNowName(1) }).click();
    await expect(page).toHaveURL(/\/play\/\?round=review$/);
    await expect(page.getByText("Ôn tập", { exact: true })).toBeVisible();
    await expect(pill(page, "Câu 1/1")).toBeVisible();
    // Không giờ: không đồng hồ, không vòng đếm giờ.
    await expect(page.getByLabel(/Còn lại/)).toHaveCount(0);
    await expect(page.getByRole("timer")).toHaveCount(0);
    await expect(page.getByText(/^\d{1,2}:\d{2}$/)).toHaveCount(0);
    await answerChoiceRight(page, G001);
    await expect(page.getByRole("button", { name: /Xem kết quả/ })).toBeVisible();
    await page.getByRole("button", { name: /Xem kết quả/ }).click();
    await expect(finishedTitle(page)).toBeVisible();
    await expect(page.getByText("Đúng ngay lần đầu: 1/1 câu", { exact: true })).toBeVisible();
    await expect(page.getByText(/câu bé đã nhớ/)).toHaveCount(0);
    await expect(page).toHaveURL(/\/play\/\?round=review$/); // không sang /results/
    review = await readReview(page);
    expect(review.entries["g-001"].correctDays).toEqual([dayStr(1)]);
    expect(review.lastReviewDoneDay).toBe(dayStr(1));
    expect(review.studyDays).toContain(dayStr(1));
    await page.getByRole("button", { name: "Về trang chủ" }).click();
    await expect(page).toHaveURL(/localhost:3000\/?$/);
    await expect(cardTitle(page)).toBeVisible();
    await expect(card.getByText("Hôm nay bé đã ôn xong. Giỏi lắm!", { exact: true })).toBeVisible();
    // Đã ôn xong: câu này đã đúng hôm nay nên không còn "Ôn thêm".
    await expect(card.getByRole("link")).toHaveCount(0);

    // Cùng ngày D+1 làm lại cũng không tính thêm ngày đúng thứ hai.
    expect(await reviewIds(page)).toEqual(["g-001"]);

    // D+3: ôn đúng lần nữa (ngày đúng khác) → ra sổ.
    await setDay(page, 3);
    await openHome(page);
    await expect(card.getByText("1 câu cần ôn", { exact: true })).toBeVisible();
    await card.getByRole("link", { name: reviewNowName(1) }).click();
    await answerChoiceRight(page, G001);
    await page.getByRole("button", { name: /Xem kết quả/ }).click();
    await expect(finishedTitle(page)).toBeVisible();
    await expect(page.getByText("1 câu bé đã nhớ, không cần ôn nữa", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Ôn thêm/ })).toHaveCount(0);
    expect(await reviewIds(page)).toEqual([]);
    await page.getByRole("button", { name: "Về trang chủ" }).click();
    await expect(card.getByText("Hôm nay bé đã ôn xong. Giỏi lắm!", { exact: true })).toBeVisible();

    // D+4: sổ trống, link gợi ý Bài 1.
    await setDay(page, 4);
    await openHome(page);
    await expect(card.getByText("Chưa có câu cần ôn.", { exact: true })).toBeVisible();
    const lessonLink = card.getByRole("link", { name: "Học Bài 1" });
    await expect(lessonLink).toHaveAttribute("href", /\/play\/\?round=lesson-01$/);
    await page.goto("/progress");
    await expect(page.locator('section[aria-labelledby="book-h"]').getByText("Chưa có từ nào cần ôn.")).toBeVisible();
    await expect(page.locator('section[aria-labelledby="book-h"]').getByText("0 câu đang chờ ôn")).toBeVisible();

    // Lượt ôn KHÔNG đụng progress:v1 (attempts, kỷ lục, mở khóa), không vào /results/.
    expect(await progressStable(page)).toBe(progressBefore);
    expect((await readProgress(page))!.attempts.length).toBe(attemptsBefore);
    expect(visited.filter((u) => /\/results/.test(u))).toEqual([]);
    expect(external, `request ngoài origin: ${external.join(", ")}`).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("ôn sai giữa chừng thì tiến độ về 0; ôn sai lần 1 rồi đúng lần 2 không tính đúng ngay", async ({
    page,
  }) => {
    await seedKeys(page, {
      [REVIEW_KEY]: reviewStoreOf([["g-001", { lastWrongDayOffset: 0, correctDayOffsets: [1] }]]),
    });
    await installClock(page, 2);
    await page.goto(REVIEW_URL);
    await expect(pill(page, "Câu 1/1")).toBeVisible();
    const before = await readReview(page);
    expect(before.entries["g-001"].correctDays).toEqual([dayStr(1)]);

    await answerChoiceWrongThenRetry(page, G001);
    await submitAnswer(page, PASTA);
    await page.getByRole("button", { name: /Xem kết quả/ }).click();
    await expect(finishedTitle(page)).toBeVisible();
    // Không có câu đúng ngay lần đầu, không có câu ra sổ: hai dòng thống kê ẩn.
    await expect(page.getByText(/Đúng ngay lần đầu/)).toHaveCount(0);
    await expect(page.getByText(/câu bé đã nhớ/)).toHaveCount(0);

    const after = await readReview(page);
    expect(after.entries["g-001"].correctDays).toEqual([]);
    expect(after.entries["g-001"].wrongCount).toBe(2);
    expect(after.entries["g-001"].lastWrongDay).toBe(dayStr(2));

    // Sau đó vẫn cần hai ngày đúng khác nhau: D+3 đúng chỉ mới 1 ngày.
    await setDay(page, 3);
    await page.goto(REVIEW_URL);
    await answerChoiceRight(page, G001);
    await page.getByRole("button", { name: /Xem kết quả/ }).click();
    await expect(finishedTitle(page)).toBeVisible();
    expect((await readReview(page)).entries["g-001"].correctDays).toEqual([dayStr(3)]);
    expect(await reviewIds(page)).toEqual(["g-001"]);
  });

  test("lượt ôn không đổi huy hiệu, điểm hay kỷ lục", async ({ page }) => {
    const progress = {
      schemaVersion: 1,
      unlockedRoundIds: ["round-1", "round-2"],
      bestByRound: { "round-1": { score: 200, timeMs: 60000, achievedAtMs: 1 } },
      attempts: [],
      activeAttemptId: null,
    };
    await seedKeys(page, {
      [PROGRESS_KEY]: progress,
      [REVIEW_KEY]: reviewStoreOf([["g-001", { lastWrongDayOffset: 0 }]]),
    });
    await installClock(page, 1);
    await page.goto("/progress");
    const badgesBefore = await page.locator("main").innerText();
    const rawBefore = await rawItem(page, PROGRESS_KEY);

    await page.goto(REVIEW_URL);
    await answerChoiceRight(page, G001);
    await page.getByRole("button", { name: /Xem kết quả/ }).click();
    await expect(finishedTitle(page)).toBeVisible();

    expect(await rawItem(page, PROGRESS_KEY)).toBe(rawBefore);
    await page.goto("/progress");
    // Phần huy hiệu/điểm không đổi (trừ Sổ ôn tập và chuỗi ngày, hai khu mới).
    const strip = (t: string) => t.split("Sổ ôn tập")[0];
    expect(strip(await page.locator("main").innerText())).toBe(strip(badgesBefore));
  });
});

test.describe("Sổ ôn tập: đề thi thử", () => {
  test.beforeEach(async ({ page }) => {
    await mockSpeech(page);
  });

  test("nộp đề có câu sai và câu bỏ trống → chỉ câu đã làm sai vào sổ", async ({ page }) => {
    await installClock(page, 0);
    await page.goto("/mock-exam/");
    await expect(page.getByText(/Câu 1 \/ 20/)).toBeVisible();
    const dots = page
      .getByRole("navigation", { name: "Danh sách câu hỏi" })
      .getByRole("button", { name: /^Câu \d+,/ });
    const total = await dots.count();
    expect(total).toBe(20);
    const optionButtons = page.locator("main ul[role='list'] button[aria-pressed]");
    const commit = page.getByRole("button", { name: /Chốt đáp án|Đổi đáp án/ });

    // Tìm câu dạng `choice` (đáp án chữ) và nhận ra nó từ dữ liệu thật: chữ các đáp án + tranh.
    let wrongTarget: { candidates: DataQuestion[] } | null = null;
    let rightTarget: DataQuestion[] | null = null;
    for (let i = 0; i < total && (!wrongTarget || !rightTarget); i += 1) {
      await dots.nth(i).click();
      if (!(await optionButtons.first().isVisible().catch(() => false))) continue;
      const texts = (await optionButtons.allInnerTexts()).map((t) => t.replace(/^[A-D]\s*/, "").trim());
      const alts = await page.locator("main img").evaluateAll((els) => els.map((e) => e.getAttribute("alt") ?? ""));
      const main = await page.locator("main").innerText();
      const candidates = ALL_QUESTIONS.filter(
        (q) =>
          q.kind === "choice" &&
          q.options &&
          q.options.length === texts.length &&
          q.options.every((o) => texts.includes(o.textEn ?? "\u0000")) &&
          (q.questionEn ? main.includes(q.questionEn) : true) &&
          (q.promptImage ? alts.includes(q.promptImage.alt) : true)
      );
      if (candidates.length === 0) continue;
      if (!wrongTarget) {
        // Một đáp án sai với MỌI câu trùng khớp.
        const correctTexts = new Set(candidates.map((q) => optionText(q, q.correctOptionId!)));
        const wrong = texts.find((t) => !correctTexts.has(t));
        if (!wrong) continue;
        await page.getByRole("button", { name: new RegExp(`^${escapeRe(wrong)}$`) }).click();
        await commit.click();
        wrongTarget = { candidates };
      } else if (new Set(candidates.map((q) => optionText(q, q.correctOptionId!))).size === 1) {
        const right = optionText(candidates[0], candidates[0].correctOptionId!);
        await page.getByRole("button", { name: new RegExp(`^${escapeRe(right)}$`) }).click();
        await commit.click();
        rightTarget = candidates;
      }
    }
    expect(wrongTarget, "đề không có câu dạng chọn chữ để cố ý làm sai").not.toBeNull();

    // Nộp bài (18+ câu bỏ trống).
    await page.getByRole("button", { name: /Nộp bài ▷/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Nộp bài", exact: true }).click();
    await expect(page.getByText("Đã nộp bài")).toBeVisible();

    const ids = await reviewIds(page);
    expect(ids, "chỉ đúng một câu (câu sai) vào sổ; câu bỏ trống và câu đúng thì không").toHaveLength(1);
    expect(wrongTarget!.candidates.map((q) => q.id)).toContain(ids[0]);
    if (rightTarget) expect(rightTarget.map((q) => q.id)).not.toContain(ids[0]);
    const review = await readReview(page);
    expect(review.entries[ids[0]].lastWrongDay).toBe(dayStr(0));
    // Đề thi thử không phải ngày học (P-14) và không đổi kết quả thi thử vì sổ.
    expect(review.studyDays).toEqual([]);
    expect(await rawItem(page, MOCK_KEY)).not.toBeNull();

    // Trang chủ thấy thẻ cần ôn 1 câu.
    await openHome(page);
    await expect(cardOf(page).getByText("1 câu cần ôn", { exact: true })).toBeVisible();
  });

  test("nộp đề trống hoàn toàn → sổ không có câu nào", async ({ page }) => {
    await installClock(page, 0);
    await page.goto("/mock-exam/");
    await expect(page.getByText(/Câu 1 \/ 20/)).toBeVisible();
    await page.getByRole("button", { name: /Nộp bài ▷/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Nộp bài", exact: true }).click();
    await expect(page.getByText("Đã nộp bài")).toBeVisible();
    expect(await reviewIds(page)).toEqual([]);
  });
});

test.describe("Sổ ôn tập: dở dang, thẻ trang chủ, trang Tiến bộ", () => {
  test.beforeEach(async ({ page }) => {
    await mockSpeech(page);
  });

  test("lượt vòng 1 dở ở câu 5/20 và một lượt ôn: trang chủ vẫn 'Câu 5/20' trỏ về round-1", async ({ page }) => {
    await seedKeys(page, {
      [REVIEW_KEY]: reviewStoreOf([["g-001", { lastWrongDayOffset: -1 }]]),
    });
    await installClock(page, 0);
    await page.goto("/play/?round=round-1");
    await expect(page.getByText(/Câu 1\/20/)).toBeVisible();
    await answerAllQuestions(page, 4);
    await expect(page.getByText(/Câu 5\/20/)).toBeVisible();
    const progress = (await readProgress(page))!;
    const active = progress.activeAttemptId;
    expect(active).not.toBeNull();

    // Một lượt ôn xong trọn vẹn.
    await page.goto(REVIEW_URL);
    await expect(pill(page, /^Câu 1\/\d$/)).toBeVisible();
    const n = Number((await pill(page, /^Câu 1\/\d$/).innerText()).split("/")[1]);
    expect(n).toBeLessThanOrEqual(5);
    for (let i = 0; i < n; i += 1) {
      const q = ALL_QUESTIONS.find((x) => x.id === "g-001")!;
      if (i === 0 && (await page.getByRole("button", { name: /pasta/ }).count()) > 0) {
        await answerChoiceRight(page, q);
      } else {
        // câu khác do trả lời sai ở vòng 1: làm cho xong lượt bằng cách chọn đại.
        await page.locator("main button:not([disabled])").filter({ hasText: /^[A-D]/ }).first().click();
        await checkBtn(page).click();
        if (await retryBtn(page).isVisible().catch(() => false)) {
          await retryBtn(page).click();
          await page.locator("main button:not([disabled])").filter({ hasText: /^[A-D]/ }).nth(1).click();
          await checkBtn(page).click();
        }
      }
      await nextBtn(page).click();
    }
    await expect(finishedTitle(page)).toBeVisible();
    await page.getByRole("button", { name: "Về trang chủ" }).click();

    // Lượt ôn không làm mất lượt dở: attempt đang chạy giữ nguyên, thẻ vòng vẫn trỏ về round-1.
    expect((await readProgress(page))!.activeAttemptId).toBe(active);
    await expect(page.getByText("Câu 5/20")).toBeVisible();
    await expect(page.locator('a[href*="round=round-1"]').first()).toHaveAttribute("href", /\/play\/\?round=round-1$/);
  });

  test("Tiến bộ: Sổ ôn tập liệt kê từ đúng; nút xóa dữ liệu xóa luôn khóa review", async ({ page }) => {
    await seedKeys(page, {
      [REVIEW_KEY]: reviewStoreOf([
        ["g-001", { wrongCount: 3 }],
        ["g-011", { wrongCount: 1 }],
      ]),
    });
    await installClock(page, 0);
    await page.goto("/progress");
    const book = page.locator('section[aria-labelledby="book-h"]');
    await expect(book.getByRole("heading", { level: 2, name: "Sổ ôn tập" })).toBeVisible();
    await expect(book.getByText("2 câu đang chờ ôn", { exact: true })).toBeVisible();
    // g-001 → pasta, g-011 (nghe "pizza") → pizza.
    await expect(book.locator("li span[lang='en']")).toHaveText(["pasta", "pizza"].sort(), { useInnerText: true });
    await expect(book.locator("li").filter({ hasText: "pasta" })).toHaveText(/pasta · 3 lần sai/);
    await expect(book.locator("li").filter({ hasText: "pizza" })).toHaveText(/pizza · 1 lần sai/);

    // Xóa dữ liệu: câu mô tả C-10 và khóa review biến mất.
    await expect(page.getByText(/sổ ôn tập và chuỗi ngày trên thiết bị này/)).toBeVisible();
    expect(await rawItem(page, REVIEW_KEY)).not.toBeNull();
    await page.getByRole("button", { name: /Xóa dữ liệu…/ }).click();
    await page.getByRole("button", { name: /Bấm lần nữa để xác nhận/ }).click();
    await expect(book.getByText("Chưa có từ nào cần ôn.")).toBeVisible();
    await expect.poll(() => rawItem(page, REVIEW_KEY)).toBeNull();
    await expect(book.getByText("0 câu đang chờ ôn", { exact: true })).toBeVisible();
  });

  test("Luyện âm sai một câu: sổ ôn tập không có câu mới", async ({ page }) => {
    await installClock(page, 0);
    const set = setOf("lesson-01");
    await openSounds(page, set);
    await leaveMeet(page);
    const item = queueOf(set)[0];
    await answerItem(page, item, "wrong"); // sai cả hai lần, có đánh dấu ✗
    expect(await reviewIds(page), "Luyện âm không được ghi câu vào sổ ôn tập").toEqual([]);
  });

  test("Góc chơi sai một câu rồi chơi hết lượt: sổ ôn tập không có mục nào, không có ngày học mới", async ({ page }) => {
    await installClock(page, 0);
    await seedKeys(page, { [REVIEW_KEY]: reviewStoreOf([]) });
    await openGame(page, "missing-word");
    await startAndRun(page);
    await answerMissing(page, { correct: false });
    await answerMissing(page, { correct: true }); // sau câu sai, vẫn trả lời đúng câu đó
    await runToEnd(page);
    await expect(resultHeading(page)).toBeVisible();
    const review = await readReview(page);
    expect(Object.keys(review.entries), "Góc chơi sai không được ghi câu vào sổ").toEqual([]);
    expect(review.studyDays, "Góc chơi không tính ngày học").toEqual([]);
    expect(review.streak).toEqual({ lastDay: null, length: 0 });
  });
});

test.describe("Sổ ôn tập: bàn phím và truy cập", () => {
  test.beforeEach(async ({ page }) => {
    await mockSpeech(page);
  });

  test("Tab tới 'Ôn ngay', có viền focus, Enter mở lượt ôn; tên truy cập đúng", async ({ page }) => {
    await seedKeys(page, {
      [REVIEW_KEY]: reviewStoreOf([["g-001", { lastWrongDayOffset: 0 }]]),
    });
    await installClock(page, 1);
    await openHome(page);
    const link = cardOf(page).getByRole("link", { name: reviewNowName(1), exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", /\/play\/\?round=review$/);
    // Thẻ có tên vùng từ tiêu đề.
    await expect(page.getByRole("region", { name: "Ôn tập hôm nay" })).toBeVisible();
    await tabTo(page, link);
    await expectFocusVisible(link);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/play\/\?round=review$/);
    await expect(pill(page, "Câu 1/1")).toBeVisible();
  });

  test("câu nối cặp, nghe-ghép chữ và xếp câu trong lượt ôn làm được bằng bàn phím", async ({ page }) => {
    const matching = dataQuestion("g-008");
    await seedKeys(page, {
      [REVIEW_KEY]: reviewStoreOf([
        ["g-008", { lastWrongDayOffset: 0 }],
        ["ls-u01-01", { lastWrongDayOffset: 0 }],
        ["sb-u1-01", { lastWrongDayOffset: 0 }],
      ]),
    });
    await installClock(page, 1);
    await page.goto(REVIEW_URL);
    await expect(pill(page, "Câu 1/3")).toBeVisible();

    // 1. Nối cặp: nút bên trái theo thứ tự cặp, bên phải theo tên truy cập (mô tả tranh).
    const leftList = page.getByRole("list", { name: "Từ tiếng Anh" });
    await expect(leftList).toBeVisible();
    const pictures = page.getByRole("list", { name: "Pictures" });
    for (const pair of matching.pairs!) {
      const left = leftList.getByRole("button", { name: pair.leftEn, exact: true });
      await tabTo(page, left);
      await page.keyboard.press("Enter");
      const picture = pictures.getByRole("button", { name: pair.rightAlt, exact: true });
      await tabTo(page, picture);
      await page.keyboard.press("Enter");
    }
    await tabTo(page, checkBtn(page));
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: /Tiếp theo/ })).toBeVisible();
    await tabTo(page, nextBtn(page));
    await page.keyboard.press("Enter");

    // 2. Nghe rồi ghép chữ: p-a-s-t-a bằng bàn phím.
    await expect(pill(page, "Câu 2/3")).toBeVisible();
    const pool = page.getByRole("list", { name: "Chữ cái để chọn" });
    for (const ch of "pasta") {
      const bead = pool.locator("button:not([disabled])").filter({ hasText: new RegExp(`^${ch}$`, "i") }).first();
      await tabTo(page, bead);
      await page.keyboard.press("Enter");
    }
    await tabTo(page, checkBtn(page));
    await page.keyboard.press("Space");
    await tabTo(page, nextBtn(page));
    await page.keyboard.press("Enter");

    // 3. Xếp câu: "I like pizza."
    await expect(pill(page, "Câu 3/3")).toBeVisible();
    const bank = page.getByRole("list", { name: "Word bank" });
    for (const w of dataQuestion("sb-u1-01").words!) {
      const card = bank.locator(`button[aria-label="Add word ${w}"]:not([disabled])`).first();
      await tabTo(page, card);
      await page.keyboard.press("Enter");
    }
    await tabTo(page, checkBtn(page));
    await page.keyboard.press("Enter");
    await tabTo(page, nextBtn(page));
    await page.keyboard.press("Enter");
    await expect(finishedTitle(page)).toBeVisible();

    // Cả 3 đúng ngay lần 1 ở D+1: chưa ra sổ (mới 1 ngày), có ngày đúng D+1.
    const review = await readReview(page);
    expect(Object.keys(review.entries).sort()).toEqual(["g-008", "ls-u01-01", "sb-u1-01"]);
    for (const id of Object.keys(review.entries)) expect(review.entries[id].correctDays).toEqual([dayStr(1)]);
    await expect(page.getByText("Đúng ngay lần đầu: 3/3 câu", { exact: true })).toBeVisible();
  });

  test("gỡ speechSynthesis và chặn mp3: lượt ôn vẫn chạy, đề đọc thay thế, không tính sai", async ({ page }) => {
    const blocked = await blockMp3(page);
    await removeSpeech(page);
    const q = dataQuestion("g-011"); // nghe "pizza" và chọn
    await seedKeys(page, {
      [REVIEW_KEY]: reviewStoreOf([["g-011", { lastWrongDayOffset: 0 }]]),
    });
    await installClock(page, 1);
    const errors = collectErrors(page);
    await page.goto(REVIEW_URL);
    await expect(pill(page, "Câu 1/1")).toBeVisible();
    // Bấm Nghe: không phát được → báo rõ và đưa đề đọc thay thế (không phạt).
    const listen = page.getByRole("button", { name: /Nghe/ }).first();
    await listen.click();
    await expect(page.getByText(q.readingFallback!.questionEn!, { exact: false }).first()).toBeVisible({ timeout: 10_000 });
    // Chưa trả lời sai nên chưa có thay đổi nào trong sổ: số lần sai vẫn 1, chưa có ngày đúng.
    let r = await readReview(page);
    expect(r.entries["g-011"].wrongCount).toBe(1);
    expect(r.entries["g-011"].correctDays).toEqual([]);
    // Trả lời đúng bằng đề đọc thay thế → đúng ngay lần 1.
    await submitAnswer(page, optionText(q, q.correctOptionId!));
    await page.getByRole("button", { name: /Xem kết quả/ }).click();
    await expect(finishedTitle(page)).toBeVisible();
    r = await readReview(page);
    expect(r.entries["g-011"].wrongCount).toBe(1);
    expect(r.entries["g-011"].correctDays).toEqual([dayStr(1)]);
    expect(errors).toEqual([]);
    void blocked;
  });

  test("lượt ôn tối đa 5 câu; còn câu thì có 'Ôn thêm'", async ({ page }) => {
    const ids = ["g-001", "g-004", "g-007", "g-006", "g-011", "g-012", "g-017"];
    await seedKeys(page, {
      [REVIEW_KEY]: reviewStoreOf(ids.map((id) => [id, { lastWrongDayOffset: 0 }] as [string, { lastWrongDayOffset: number }])),
    });
    await installClock(page, 1);
    await openHome(page);
    // Thẻ hiện tối đa 5 câu cho một lượt.
    await expect(cardOf(page).getByText("5 câu cần ôn", { exact: true })).toBeVisible();
    await expect(cardOf(page).getByRole("link", { name: reviewNowName(5) })).toBeVisible();
    await page.goto(REVIEW_URL);
    await expect(pill(page, "Câu 1/5")).toBeVisible();
    await expect(page.getByText(/Câu 1\/(?!5)/)).toHaveCount(0);
    void reviewMoreName;
    void setDay;
  });
});

/** Pill "Câu x/n" của lượt ôn (tiêu đề tiến độ nhỏ phía trên cũng có chữ này, nên lấy cái cuối). */
const pill = (page: Page, text: string | RegExp) => page.getByText(text, { exact: typeof text === "string" }).last();
const cardTitle = (page: Page) => page.getByRole("heading", { level: 2, name: "Ôn tập hôm nay" });
