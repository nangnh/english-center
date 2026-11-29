import { test, expect, type Page, type Locator } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeText } from "../../src/lib/audio-key";
import {
  mockSpeech,
  answerCurrent,
  sentenceBuilderQuestions,
  currentSentenceQuestion,
  buildSentenceByTap,
  type SentenceBuilderData,
} from "./helpers";

// Sắp xếp thẻ từ thành câu (sentence-builder) trong vòng bài học.

const MANIFEST: { byText: Record<string, string> } = JSON.parse(
  readFileSync(join(process.cwd(), "public/audio/manifest.json"), "utf8")
);
const STORAGE_KEY = "english-garden:progress:v1";
const UNAVAILABLE = "Không phát được giọng tiếng Anh trên thiết bị này.";
const WARNING = "Good try! That sounds funny. Try again.";

const sb = (id: string): SentenceBuilderData => {
  const q = sentenceBuilderQuestions().find((x) => x.id === id);
  expect(q, `thiếu câu ${id}`).toBeTruthy();
  return q!;
};
const sentenceOf = (q: SentenceBuilderData) => q.words.join(" ") + q.endPunctuation;
const mp3Of = (text: string): string => {
  const p = MANIFEST.byText[normalizeText(text)];
  expect(p, `manifest thiếu "${text}"`).toBeTruthy();
  return p;
};

const wordBank = (page: Page) => page.getByRole("list", { name: "Word bank" });
const tray = (page: Page) => page.getByRole("list", { name: "Your sentence" });
const checkBtn = (page: Page) => page.getByRole("button", { name: "Kiểm tra" });
const scoreText = (page: Page) => page.getByText(/^Điểm: ⭐ \d+$/);
const listenBtn = (page: Page) => page.getByRole("button", { name: "Listen", exact: true });

// Câu đúng hoàn chỉnh (dòng to, lang="en") hiện sau khi chấm.
const fullSentence = (page: Page, text: string) =>
  page.locator('p[lang="en"]').getByText(text, { exact: true });

// Gỡ Web Speech hoàn toàn.
async function removeSpeech(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      value: undefined,
      configurable: true,
    });
  });
}

// Mở /play/?round=<roundId> với một lượt đang làm chỉ gồm các câu cho trước.
async function openSeeded(page: Page, roundId: string, questionIds: string[]) {
  await page.goto("/lessons/?unit=1"); // cần origin để ghi localStorage
  await page.evaluate(
    ([key, rid, ids]) => {
      const now = Date.now();
      const attemptId = `e2e-sb-${rid}`;
      localStorage.setItem(
        key as string,
        JSON.stringify({
          schemaVersion: 1,
          unlockedRoundIds: ["round-1"],
          bestByRound: {},
          attempts: [
            {
              id: attemptId,
              mode: "round",
              roundId: rid,
              questionIds: ids,
              answersById: {},
              evaluationsById: {},
              currentIndex: 0,
              startedAtMs: now,
              deadlineMs: now + 30 * 60 * 1000,
              status: "playing",
              audioFallbackIds: [],
            },
          ],
          activeAttemptId: attemptId,
        })
      );
    },
    [STORAGE_KEY, roundId, questionIds] as const
  );
  await page.goto(`/play/?round=${roundId}`);
  await expect(wordBank(page)).toBeVisible();
}

async function storedAttempt(page: Page) {
  return page.evaluate((key) => {
    const p = JSON.parse(localStorage.getItem(key) ?? "{}");
    return (p.attempts ?? []).find((a: { id: string }) => a.id === p.activeAttemptId) as
      | { answersById: Record<string, unknown>; evaluationsById: Record<string, unknown> }
      | undefined;
  }, STORAGE_KEY);
}

async function expectTouchTarget(loc: Locator) {
  const box = await loc.boundingBox();
  expect(box, "phần tử phải hiển thị").not.toBeNull();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe("hành trình chính", () => {
  test.beforeEach(async ({ page }) => {
    await mockSpeech(page, true);
    // Ghi lại các câu được đọc bằng mock speechSynthesis.
    await page.addInitScript(() => {
      const w = window as unknown as { __spoken: string[] };
      w.__spoken = [];
      const ss = window.speechSynthesis as unknown as { speak: (u: { text: string }) => void };
      ss.speak = (u) => {
        w.__spoken.push(u.text);
      };
    });
  });

  test("/lessons → Unit 1 → Luyện bài này → xếp câu (bấm + bàn phím) → câu đúng + Listen", async ({
    page,
  }) => {
    await page.goto("/lessons/");
    await page.locator('a[href^="/lessons/?unit=1"]').filter({ hasText: /Unit 1/ }).first().click();
    await page.getByRole("link", { name: /Luyện bài này/ }).click();
    await expect(page).toHaveURL(/\/play\/\?round=lesson-01$/);

    // Làm các câu trước cho tới câu sentence-builder đầu tiên.
    for (let i = 0; i < 20; i += 1) {
      await expect(checkBtn(page)).toBeVisible();
      if (await wordBank(page).isVisible()) break;
      await answerCurrent(page);
      await page.getByRole("button", { name: /Tiếp theo/ }).click();
    }
    await expect(wordBank(page)).toBeVisible();
    await expect(page.getByText("Put the words in order.")).toBeVisible();

    const q = await currentSentenceQuestion(page);
    expect(q.id).toMatch(/^sb-u1-/);
    const n = q.words.length;
    // Thẻ hiện ra đã xáo trộn (không lộ đáp án).
    await expect(tray(page).getByRole("listitem", { name: "Empty slot" })).toHaveCount(n);
    // Chưa nộp: chưa hiện câu đúng và nút Listen.
    await expect(fullSentence(page, sentenceOf(q))).toHaveCount(0);
    await expect(listenBtn(page)).toHaveCount(0);

    // Bấm thẻ sai rồi gỡ ra khỏi khay (bấm vào thẻ trong khay).
    const bank = wordBank(page);
    await bank.getByRole("button", { name: `Add word ${q.words[n - 1]}` }).first().click();
    await expect(
      tray(page).getByRole("button", { name: `Remove word ${q.words[n - 1]}` })
    ).toBeVisible();
    // Thẻ đã dùng đổi tên thành "<chữ>, used" và bị khóa.
    await expect(
      bank.getByRole("button", { name: `${q.words[n - 1]}, used`, exact: true }).first()
    ).toBeDisabled();
    await tray(page).getByRole("button", { name: `Remove word ${q.words[n - 1]}` }).click();
    await expect(tray(page).getByRole("listitem", { name: "Empty slot" })).toHaveCount(n);

    // Từ đầu tiên: bấm. Các từ còn lại: chỉ bàn phím (focus + Enter/Space).
    await bank.getByRole("button", { name: `Add word ${q.words[0]}` }).click();
    for (let k = 1; k < n; k += 1) {
      const card = bank.locator(`button[aria-label="Add word ${q.words[k]}"]:not([disabled])`).first();
      await card.focus();
      await expect(card).toBeFocused();
      await page.keyboard.press(k % 2 === 0 ? "Space" : "Enter");
    }
    await expect(tray(page).getByRole("listitem", { name: "Empty slot" })).toHaveCount(0);
    const trayWords = await tray(page)
      .getByRole("button")
      .evaluateAll((els) => els.map((e) => (e.getAttribute("aria-label") ?? "").replace(/^Remove word /, "")));
    expect(trayWords).toEqual(q.words);

    const before = Number((await scoreText(page).innerText()).replace(/\D/g, ""));
    await checkBtn(page).click();

    // Câu hoàn chỉnh + Listen.
    await expect(fullSentence(page, sentenceOf(q))).toBeVisible();
    await expect(listenBtn(page)).toBeVisible();
    // Nhãn tiếng Anh mang lang="en" (DA-08).
    await expect(listenBtn(page)).toHaveAttribute("lang", "en");
    await expectTouchTarget(listenBtn(page));
    await expect(page.getByRole("button", { name: /Thử lại/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ })).toBeVisible();
    await expect(scoreText(page)).toHaveText(`Điểm: ⭐ ${before + 10}`);
    // Thẻ bị khóa sau khi chấm.
    await expect(tray(page).getByRole("button").first()).toBeDisabled();

    // Bấm Listen: đọc trọn câu đúng (qua mp3 hoặc Web Speech), không báo lỗi.
    const reqs: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith(".mp3")) reqs.push(new URL(r.url()).pathname);
    });
    await listenBtn(page).click();
    await expect
      .poll(async () => {
        const spoken = await page.evaluate(
          () => (window as unknown as { __spoken: string[] }).__spoken
        );
        return spoken.includes(sentenceOf(q)) || reqs.includes(mp3Of(sentenceOf(q)));
      })
      .toBe(true);
    await expect(page.getByText(UNAVAILABLE)).toHaveCount(0);
  });
});

test.describe("âm thanh Listen", () => {
  test("không có speechSynthesis: Listen tải đúng /audio/<file>.mp3 theo manifest", async ({
    page,
  }) => {
    await removeSpeech(page);
    const q = sb("sb-u1-01");
    const expected = mp3Of(sentenceOf(q));
    await openSeeded(page, "lesson-01", [q.id]);
    await buildSentenceByTap(page, q.words);
    await checkBtn(page).click();
    await expect(fullSentence(page, sentenceOf(q))).toBeVisible();

    const reqPromise = page.waitForRequest((r) => new URL(r.url()).pathname === expected);
    await listenBtn(page).click();
    const req = await reqPromise;
    const res = await req.response();
    expect(res?.status() ?? 0).toBeLessThan(400);
    // Tệp phát được nên không có thông báo "không phát được".
    await page.waitForTimeout(500);
    await expect(page.getByText(UNAVAILABLE)).toHaveCount(0);
  });

  test("thiếu mp3 + không có speechSynthesis: thông báo nhẹ, điểm không bị trừ", async ({
    page,
  }) => {
    await removeSpeech(page);
    await page.route("**/*.mp3", (route) => route.abort());
    const q = sb("sb-u1-03");
    await openSeeded(page, "lesson-01", [q.id]);
    await buildSentenceByTap(page, q.words);
    await checkBtn(page).click();
    await expect(fullSentence(page, sentenceOf(q))).toBeVisible();
    await expect(scoreText(page)).toHaveText("Điểm: ⭐ 10");

    await listenBtn(page).click();
    await expect(page.getByText(UNAVAILABLE)).toBeVisible({ timeout: 8000 });
    await expect(listenBtn(page)).toBeDisabled();
    // Điểm giữ nguyên, câu vẫn được chấm đúng, vẫn đi tiếp được.
    await expect(scoreText(page)).toHaveText("Điểm: ⭐ 10");
    const a = await storedAttempt(page);
    expect(a?.evaluationsById[q.id]).toMatchObject({ correct: true });
    await expect(page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ })).toBeEnabled();
  });
});

test.describe("cách xếp vô nghĩa đã liệt kê", () => {
  test.beforeEach(async ({ page }) => {
    await mockSpeech(page, true);
  });

  test('sb-u2-01 "He\'s a flying kite." → cảnh báo nhẹ, câu chưa chấm, không tính lượt sai', async ({
    page,
  }) => {
    const q = sb("sb-u2-01");
    const nonsense = q.nonsenseOrders?.[0];
    expect(nonsense).toEqual(["He's", "a", "flying", "kite"]);
    await openSeeded(page, "lesson-02", [q.id]);

    await buildSentenceByTap(page, nonsense!);
    await checkBtn(page).click();

    await expect(page.getByText(WARNING, { exact: true })).toBeVisible();
    // Thẻ trả về kho, khay trống, vẫn ở trạng thái làm bài (chưa chấm).
    await expect(tray(page).getByRole("listitem", { name: "Empty slot" })).toHaveCount(q.words.length);
    await expect(checkBtn(page)).toBeVisible();
    await expect(page.getByRole("button", { name: /Thử lại/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ })).toHaveCount(0);
    await expect(fullSentence(page, sentenceOf(q))).toHaveCount(0);
    await expect(scoreText(page)).toHaveText("Điểm: ⭐ 0");
    const a = await storedAttempt(page);
    expect(a?.answersById[q.id]).toBeUndefined();
    expect(a?.evaluationsById[q.id]).toBeUndefined();

    // Không tính lượt sai: lần xếp sai thật tiếp theo vẫn là lần sai ĐẦU (còn "Thử lại").
    const wrong = [...q.words].reverse();
    await buildSentenceByTap(page, wrong);
    await checkBtn(page).click();
    await expect(page.getByRole("button", { name: /Thử lại/ })).toBeVisible();
    await expect(page.getByText(WARNING, { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: /Thử lại/ }).click();

    // Xếp đúng → đủ điểm.
    await buildSentenceByTap(page, q.words);
    await checkBtn(page).click();
    await expect(fullSentence(page, sentenceOf(q))).toBeVisible();
    await expect(scoreText(page)).toHaveText("Điểm: ⭐ 10");
  });
});

for (const vp of [
  { name: "360px", width: 360, height: 740 },
  { name: "desktop", width: 1280, height: 800 },
]) {
  test.describe(`bố cục ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });
    test.beforeEach(async ({ page }) => {
      await mockSpeech(page, true);
    });

    test(`${vp.name}: không cuộn ngang, thẻ từ ≥44px (câu dài nhất)`, async ({ page }) => {
      // Câu nhiều chữ nhất làm trường hợp khó nhất cho bố cục.
      const longest = [...sentenceBuilderQuestions()].sort(
        (a, b) => sentenceOf(b).length - sentenceOf(a).length
      )[0];
      const lesson = `lesson-0${longest.id.slice(4, 5)}`;
      await openSeeded(page, lesson, [longest.id]);

      await expectNoHorizontalScroll(page);
      const bankCards = wordBank(page).getByRole("button");
      await expect(bankCards).toHaveCount(longest.words.length);
      for (let i = 0; i < longest.words.length; i += 1) await expectTouchTarget(bankCards.nth(i));

      // Xếp xong: thẻ trong khay cũng ≥44px, không cuộn ngang.
      await buildSentenceByTap(page, longest.words);
      const trayCards = tray(page).getByRole("button");
      await expect(trayCards).toHaveCount(longest.words.length);
      for (let i = 0; i < longest.words.length; i += 1) await expectTouchTarget(trayCards.nth(i));
      await expectNoHorizontalScroll(page);

      await checkBtn(page).click();
      await expect(fullSentence(page, sentenceOf(longest))).toBeVisible();
      await expectNoHorizontalScroll(page);
    });
  });
}
