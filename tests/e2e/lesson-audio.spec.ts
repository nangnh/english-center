import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeText } from "../../src/lib/audio-key";

// Âm thanh bài học: khi KHÔNG có speechSynthesis, nút Nghe vẫn phát mp3 đã tạo sẵn
// (tra manifest.byText theo văn bản chuẩn hóa) và không báo lỗi "Không phát được giọng".

const MANIFEST: { byText: Record<string, string> } = JSON.parse(
  readFileSync(join(process.cwd(), "public/audio/manifest.json"), "utf8")
);
const mp3Of = (text: string): string => {
  const p = MANIFEST.byText[normalizeText(text)];
  expect(p, `manifest thiếu "${text}"`).toBeTruthy();
  return p;
};

const STORAGE_KEY = "english-garden:progress:v1";
const UNAVAILABLE = "Không phát được giọng tiếng Anh trên thiết bị này.";

// Gỡ Web Speech và ghi lại mọi lần HTMLMediaElement.play (src), phát "xong" ngay.
async function removeSpeechAndRecordPlays(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: undefined, configurable: true });
    const w = window as unknown as { __plays: string[] };
    w.__plays = [];
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      w.__plays.push(new URL(this.currentSrc || this.src, location.href).pathname);
      setTimeout(() => this.dispatchEvent(new Event("ended")), 20);
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function () {};
  });
}

const plays = (page: Page) =>
  page.evaluate(() => (window as unknown as { __plays: string[] }).__plays);

test("thẻ từ Unit 1: Listen phát đúng mp3 cho pasta, popcorn, pizza", async ({ page }) => {
  await removeSpeechAndRecordPlays(page);
  await page.goto("/lessons/?unit=1");

  const card = page.getByRole("region", { name: "Word card" });
  const next = page.getByRole("button", { name: "Từ sau" });

  for (const word of ["pasta", "popcorn", "pizza"]) {
    await expect(card.locator("p").first()).toHaveText(word);
    const before = (await plays(page)).length;
    const listen = card.getByRole("button", { name: "Listen", exact: true });
    // Nhãn tiếng Anh mang lang="en" (DA-08).
    await expect(listen).toHaveAttribute("lang", "en");
    await listen.click();
    await expect
      .poll(async () => (await plays(page)).slice(before))
      .toContain(mp3Of(word));
    await expect(page.getByText(UNAVAILABLE)).toHaveCount(0);
    if (word !== "pizza") await next.click();
  }
});

test("lesson-01: câu nghe bấm Nghe phát mp3 đúng speechTextEn", async ({ page }) => {
  await removeSpeechAndRecordPlays(page);
  const questions: { id: string; kind: string; lessonId?: string; speechTextEn?: string }[] =
    JSON.parse(readFileSync(join(process.cwd(), "src/data/lesson-questions.json"), "utf8"));
  const q = questions.find(
    (x) => x.id.startsWith("g-") && x.kind === "listening-choice" && x.lessonId === "lesson-01"
  )!;
  expect(q?.speechTextEn).toBeTruthy();

  await page.goto("/lessons/?unit=1"); // cần origin để ghi localStorage
  await page.evaluate(
    ([key, id]) => {
      const now = Date.now();
      const attemptId = `e2e-la-${id}`;
      localStorage.setItem(
        key,
        JSON.stringify({
          schemaVersion: 1,
          unlockedRoundIds: ["round-1"],
          bestByRound: {},
          attempts: [
            {
              id: attemptId,
              mode: "round",
              roundId: "lesson-01",
              questionIds: [id],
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
    [STORAGE_KEY, q.id]
  );

  await page.goto("/play/?round=lesson-01");
  await expect(page.getByRole("button", { name: "Kiểm tra" })).toBeVisible();
  const before = (await plays(page)).length;
  await page.getByRole("button", { name: "Nghe phát âm tiếng Anh" }).click();
  await expect
    .poll(async () => (await plays(page)).slice(before))
    .toContain(mp3Of(q.speechTextEn!));
  await expect(page.getByText(UNAVAILABLE)).toHaveCount(0);
  await expect(page.getByText(/không phải bài nghe/)).toHaveCount(0);
});

// Lỗi 29/11/2026 (giọng nam lạ): phần tự đọc khi đổi câu phải phát mp3 tạo sẵn,
// không gọi thẳng Web Speech. Không có speechSynthesis mà vẫn nghe được mp3.
test("tự đọc khi mở câu phát mp3 (không dùng Web Speech)", async ({ page }) => {
  await removeSpeechAndRecordPlays(page);
  const id = "g-001"; // choice có tranh, tự đọc "What is this?"
  await page.goto("/lessons/?unit=1");
  await page.evaluate(
    ([key, qid]) => {
      const now = Date.now();
      localStorage.setItem(
        key,
        JSON.stringify({
          schemaVersion: 1,
          unlockedRoundIds: ["round-1"],
          bestByRound: {},
          attempts: [
            {
              id: "e2e-auto",
              mode: "round",
              roundId: "lesson-01",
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
          activeAttemptId: "e2e-auto",
        })
      );
    },
    [STORAGE_KEY, id]
  );
  await page.goto("/play/?round=lesson-01");
  await expect(page.getByRole("button", { name: "Kiểm tra" })).toBeVisible();
  await expect.poll(() => plays(page)).toContain(mp3Of("What is this?"));
});
