import { test, expect, type Page, type Locator } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeText } from "../../src/lib/audio-key";
import { mockSpeech } from "./helpers";

// "Nghe rồi ghép chữ" (listen-spell) trên dữ liệu thật: âm thanh mp3 (MG-01),
// đề thay thế khi không phát được, chỉ bàn phím, bố cục 360px và 1440×760.
// Không phụ thuộc mp3 của promptEn (manifest đã có "Listen and spell.", do
// audio-coverage.test.ts kiểm; ở đây chỉ kiểm mp3 của speechTextEn).

interface LsData {
  id: string;
  kind: "listen-spell";
  lessonId: string;
  variant: "word" | "sentence";
  answerEn: string;
  speechTextEn: string;
  hintAsset: string;
  hintAlt: string;
  promptEn: string;
  readingFallback: { promptEn: string };
}

const ALL: LsData[] = (
  JSON.parse(readFileSync(join(process.cwd(), "src/data/lesson-questions.json"), "utf8")) as {
    kind: string;
  }[]
).filter((q) => q.kind === "listen-spell") as LsData[];

const MANIFEST: { byText: Record<string, string> } = JSON.parse(
  readFileSync(join(process.cwd(), "public/audio/manifest.json"), "utf8")
);
const mp3Of = (text: string): string => {
  const p = MANIFEST.byText[normalizeText(text)];
  expect(p, `manifest thiếu "${text}"`).toBeTruthy();
  return p;
};

const ls = (id: string): LsData => {
  const q = ALL.find((x) => x.id === id);
  expect(q, `thiếu câu ${id}`).toBeTruthy();
  return q!;
};
// Câu có từ dài nhất theo từng biến thể trong dữ liệu thật (tối đa 8 chữ). Từ 11 chữ
// (REQ-15) kiểm riêng ở khối CR-03 cuối file bằng câu giả qua route mock.
const longest = (variant: LsData["variant"]): LsData =>
  ALL.filter((q) => q.variant === variant).reduce((a, b) =>
    b.answerEn.length > a.answerEn.length ? b : a
  );

const STORAGE_KEY = "english-garden:progress:v1";
const UNAVAILABLE = "Không phát được giọng tiếng Anh trên thiết bị này.";
const FALLBACK_NOTE = /không phải bài nghe/;

const pool = (page: Page) => page.getByRole("list", { name: "Chữ cái để chọn" });
const slotGroup = (page: Page) => page.getByRole("group", { name: /^Từ cần ghép, \d+ chữ$/ });
const slots = (page: Page) => slotGroup(page).getByRole("button");
const checkBtn = (page: Page) => page.getByRole("button", { name: "Kiểm tra" });
const nextBtn = (page: Page) => page.getByRole("button", { name: /Tiếp theo|Xem kết quả/ });
const scoreText = (page: Page) => page.getByText(/^Điểm: ⭐ \d+$/);
const bigListen = (page: Page) => page.getByRole("button", { name: "Nghe phát âm tiếng Anh" });
const replayBtn = (page: Page) => page.getByRole("button", { name: "Nghe lại", exact: true });
const resultLine = (page: Page) => page.locator("p.eg-ls-result-line");
const score = async (page: Page) =>
  Number((await scoreText(page).innerText()).replace(/\D/g, ""));

// Gỡ Web Speech và ghi lại mọi lần HTMLMediaElement.play (src), phát "xong" ngay.
async function removeSpeechAndRecordPlays(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      value: undefined,
      configurable: true,
    });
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

// Gỡ Web Speech hoàn toàn (không ghi lại play: để mp3 thật tải/lỗi).
async function removeSpeech(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      value: undefined,
      configurable: true,
    });
  });
}

// Mở /play/?round=<lessonId> với lượt đang làm chỉ gồm các câu cho trước.
async function openSeeded(page: Page, questionIds: string[]) {
  const roundId = ls(questionIds[0]).lessonId;
  await page.goto("/lessons/?unit=1"); // cần origin để ghi localStorage
  await page.evaluate(
    ([key, rid, ids]) => {
      const now = Date.now();
      const attemptId = `e2e-ls-${rid}`;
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
  await expect(slotGroup(page)).toBeVisible();
}

async function storedAttempt(page: Page) {
  return page.evaluate((key) => {
    const p = JSON.parse(localStorage.getItem(key) ?? "{}");
    return (p.attempts ?? []).find((a: { id: string }) => a.id === p.activeAttemptId) as
      | { audioFallbackIds: string[]; evaluationsById: Record<string, { correct: boolean }> }
      | undefined;
  }, STORAGE_KEY);
}

// Ghép đúng đáp án bằng chuột/chạm: mỗi chữ bấm hạt khả dụng đầu tiên có chữ đó.
async function spellByTap(page: Page, word: string) {
  for (const ch of word) {
    await pool(page).locator(`button[aria-label="Chữ ${ch}"]:not([disabled])`).first().click();
  }
}

async function expectTouchTarget(loc: Locator, what: string) {
  const box = await loc.boundingBox();
  expect(box, `${what} phải hiển thị`).not.toBeNull();
  expect(box!.width, `${what} rộng`).toBeGreaterThanOrEqual(44);
  expect(box!.height, `${what} cao`).toBeGreaterThanOrEqual(44);
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow, "không được cuộn ngang").toBeLessThanOrEqual(0);
}

// Chữ hiển thị trên trang không được chứa từ đích / chữ của câu nghe (trước khi nộp).
async function expectNoLeak(page: Page, q: LsData) {
  const text = (await page.locator("body").innerText()).toLowerCase();
  expect(text).not.toContain(q.answerEn.toLowerCase());
  if (q.variant === "sentence") expect(text).not.toContain(q.speechTextEn.toLowerCase());
}

// Chỉ bàn phím: nhấn Tab tới khi focus ở nút khả dụng khớp (aria-label hoặc chữ).
async function tabTo(page: Page, target: { label?: string; text?: string }) {
  const focused = () =>
    page.evaluate(({ label, text }) => {
      const a = document.activeElement as HTMLButtonElement | null;
      if (!a || a.tagName !== "BUTTON" || a.disabled) return false;
      if (label !== undefined) return a.getAttribute("aria-label") === label;
      return (a.textContent ?? "").trim() === text;
    }, target);
  for (let i = 0; i < 120; i += 1) {
    if (await focused()) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Không Tab tới được ${JSON.stringify(target)}`);
}

test.describe("listen-spell: âm thanh mp3 (MG-01)", () => {
  test("nghe-từ và nghe-câu: bấm loa phát đúng mp3 của speechTextEn, không tự phát", async ({
    page,
  }) => {
    await removeSpeechAndRecordPlays(page);
    const word = ls("ls-u01-01");
    const sentence = ls("ls-u01-02");
    expect(word.variant).toBe("word");
    expect(sentence.variant).toBe("sentence");
    await openSeeded(page, [word.id, sentence.id]);

    for (const q of [word, sentence]) {
      await expect(slots(page)).toHaveCount(q.answerEn.length);
      await expect(page.getByText(q.promptEn, { exact: true })).toBeVisible();
      // Không tự phát văn bản nghe khi câu hiện ra (REQ-9).
      await page.waitForTimeout(500);
      expect(await plays(page)).not.toContain(mp3Of(q.speechTextEn));
      await expectNoLeak(page, q);

      const before = (await plays(page)).length;
      await bigListen(page).click();
      await expect.poll(async () => (await plays(page)).slice(before)).toContain(
        mp3Of(q.speechTextEn)
      );
      // Bấm lại được nhiều lần (nút "Nghe lại").
      const again = (await plays(page)).length;
      await replayBtn(page).click();
      await expect.poll(async () => (await plays(page)).slice(again)).toContain(
        mp3Of(q.speechTextEn)
      );
      await expect(page.getByText(UNAVAILABLE)).toHaveCount(0);
      await expect(page.getByText(FALLBACK_NOTE)).toHaveCount(0);

      const s = await score(page);
      await spellByTap(page, q.answerEn);
      await checkBtn(page).click();
      await expect(scoreText(page)).toHaveText(`Điểm: ⭐ ${s + 10}`);
      await expect(resultLine(page)).toBeVisible();
      if (q === word) await nextBtn(page).click();
    }
  });
});

test.describe("listen-spell: đề thay thế khi không phát được âm thanh", () => {
  test("chặn mp3 + gỡ speechSynthesis ⇒ thông báo, đề tranh, ghép đúng 10 điểm", async ({
    page,
  }) => {
    await removeSpeech(page);
    await page.route("**/*.mp3", (route) => route.abort());
    const word = ls("ls-u01-01");
    const sentence = ls("ls-u01-02");
    await openSeeded(page, [word.id, sentence.id]);

    for (const q of [word, sentence]) {
      await expect(slots(page)).toHaveCount(q.answerEn.length);
      await bigListen(page).click();

      // Chuyển sang đề thay thế: thông báo tiếng Việt, đề "Look and spell.", tranh gợi ý.
      await expect(page.getByText(FALLBACK_NOTE)).toBeVisible();
      // CT-01: tiêu đề h1 đổi sang "Look and spell."; chữ đó cũng có trong khối đề thay thế.
      await expect(page.locator("h1#q-prompt")).toHaveText(q.readingFallback.promptEn);
      await expect(page.getByText(q.promptEn, { exact: true })).toHaveCount(0);
      await expect(
        page.locator(".eg-ls-audio").getByText(q.readingFallback.promptEn, { exact: true })
      ).toBeVisible();
      // CR-02: khối đề thay thế trong vùng aria-live; focus vào vùng trả lời, không về <body>.
      await expect(page.locator("[aria-live='polite'] .eg-ls-audio")).toHaveCount(1);
      await expect
        .poll(() =>
          page.evaluate(() => {
            const a = document.activeElement;
            if (!a || a === document.body) return false;
            const g = document.querySelector('[role="group"][aria-label^="Từ cần ghép"]');
            const p = document.querySelector('[role="list"][aria-label="Chữ cái để chọn"]');
            return Boolean(g?.contains(a) || p?.contains(a));
          })
        )
        .toBe(true);
      const hint = page.locator(`.eg-ls-audio img[src="${q.hintAsset}"]`);
      await expect(hint).toBeVisible();
      // Trước khi nộp, tranh không lộ từ đích qua alt.
      await expect(hint).toHaveAttribute("alt", "");
      await expect(bigListen(page)).toHaveCount(0);
      await expectNoLeak(page, q);
      expect((await storedAttempt(page))?.audioFallbackIds).toContain(q.id);

      // Chấm như thường: ghép đúng được 10 điểm, kết quả mở câu + tranh.
      const s = await score(page);
      await spellByTap(page, q.answerEn);
      await checkBtn(page).click();
      await expect(scoreText(page)).toHaveText(`Điểm: ⭐ ${s + 10}`);
      await expect(resultLine(page)).toContainText(q.answerEn);
      await expect(page.getByRole("img", { name: q.hintAlt })).toBeVisible();
      expect((await storedAttempt(page))?.evaluationsById[q.id]?.correct).toBe(true);
      if (q === word) await nextBtn(page).click();
    }
  });
});

test.describe("listen-spell: chỉ bàn phím", () => {
  test("Tab + Enter/Space: đặt ô, trả ô, ghép lại, nộp; sau nộp thấy câu mở + tranh", async ({
    page,
  }) => {
    await mockSpeech(page, true);
    const q = ls("ls-u01-02"); // nghe-câu: "The popcorn is yummy."
    await openSeeded(page, [q.id]);
    const word = q.answerEn;
    const n = word.length;

    await expect(checkBtn(page)).toBeDisabled();

    // Đặt nhầm chữ cuối vào ô 1 rồi trả lại bằng bàn phím.
    const wrong = word[n - 1];
    await tabTo(page, { label: `Chữ ${wrong}` });
    await page.keyboard.press("Enter");
    await expect(slots(page).nth(0)).toHaveAttribute("aria-label", `Ô 1, chữ ${wrong}`);
    await tabTo(page, { label: `Ô 1, chữ ${wrong}` });
    await page.keyboard.press("Space");
    await expect(slots(page).nth(0)).toHaveAttribute("aria-label", "Ô 1, trống");
    await expect(pool(page).locator("button:not([disabled])")).toHaveCount(n);

    // Ghép lại đúng thứ tự, xen kẽ Enter/Space.
    for (let k = 0; k < n; k += 1) {
      await tabTo(page, { label: `Chữ ${word[k]}` });
      await page.keyboard.press(k % 2 === 0 ? "Enter" : "Space");
      await expect(slots(page).nth(k)).toHaveAttribute("aria-label", `Ô ${k + 1}, chữ ${word[k]}`);
      if (k < n - 1) await expect(checkBtn(page)).toBeDisabled();
    }
    await expect(checkBtn(page)).toBeEnabled();
    // CR-01: điền ô cuối bằng bàn phím thì focus tự sang "Kiểm tra" (Enter kế tiếp nộp bài).
    await expect(checkBtn(page)).toBeFocused();

    const s = await score(page);
    await tabTo(page, { text: "Kiểm tra" });
    await page.keyboard.press("Enter");

    await expect(scoreText(page)).toHaveText(`Điểm: ⭐ ${s + 10}`);
    // Câu mở đủ các từ của câu nguồn, có lang="en", kèm tranh gợi ý (alt tiếng Anh).
    const line = resultLine(page);
    await expect(line).toBeVisible();
    await expect(line).toHaveAttribute("lang", "en");
    for (const w of q.speechTextEn.replace(/[.?!]+$/, "").split(/\s+/)) {
      await expect(line).toContainText(w);
    }
    await expect(page.getByRole("img", { name: q.hintAlt })).toBeVisible();
    await expect(replayBtn(page)).toBeVisible();
    await expect(page.getByRole("button", { name: /Thử lại/ })).toHaveCount(0);
    await expect(nextBtn(page)).toBeVisible();
  });
});

test.describe("listen-spell: bố cục 360×740 và 1440×760", () => {
  const viewports = [
    { width: 360, height: 740 },
    { width: 1440, height: 760 },
  ];
  const cases = [longest("word"), longest("sentence")];

  for (const vp of viewports) {
    for (const q of cases) {
      test(`${vp.width}×${vp.height} ${q.variant} "${q.answerEn}" (${q.id}): không cuộn ngang, đủ ô, vùng chạm ≥ 44`, async ({
        page,
      }, testInfo) => {
        await mockSpeech(page, true);
        await page.setViewportSize(vp);
        await openSeeded(page, [q.id]);
        const n = q.answerEn.length;

        await expectNoHorizontalScroll(page);
        // Đủ ô chữ của từ dài nhất, mỗi ô nằm trọn trong bề ngang khung nhìn.
        await expect(slots(page)).toHaveCount(n);
        for (let i = 0; i < n; i += 1) {
          const slot = slots(page).nth(i);
          await expect(slot).toBeVisible();
          await expectTouchTarget(slot, `ô ${i + 1}`);
          const box = (await slot.boundingBox())!;
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
        }
        const seeds = pool(page).getByRole("button");
        await expect(seeds).toHaveCount(n);
        for (let i = 0; i < n; i += 1) await expectTouchTarget(seeds.nth(i), `hạt ${i + 1}`);
        await expectTouchTarget(bigListen(page), "nút loa");
        await expectTouchTarget(replayBtn(page), "nút Nghe lại");

        await page.screenshot({
          path: testInfo.outputPath(`listen-spell-${vp.width}x${vp.height}-${q.id}-before.png`),
          fullPage: true,
        });

        // Điền đủ: nút Kiểm tra bật và tới được (cuộn dọc).
        await spellByTap(page, q.answerEn);
        await expectNoHorizontalScroll(page);
        await checkBtn(page).scrollIntoViewIfNeeded();
        await expect(checkBtn(page)).toBeInViewport();
        await expect(checkBtn(page)).toBeEnabled();
        await checkBtn(page).click();
        await expect(resultLine(page)).toBeVisible();
        await expectNoHorizontalScroll(page);
        await page.screenshot({
          path: testInfo.outputPath(`listen-spell-${vp.width}x${vp.height}-${q.id}-after.png`),
          fullPage: true,
        });
      });
    }
  }
});

// CR-03 (REQ-15): bố cục từ 11 chữ trên trình duyệt thật. Dữ liệu đã duyệt không có từ
// 11 chữ, nên test chặn (page.route) chunk JS chứa ngân hàng câu và thay tại chỗ hai câu
// thật bằng câu giả "grandmother": ls-u05-01 (nghe-từ) và ls-u05-02 (nghe-câu,
// "This is my grandmother."). Không sửa src/data; nếu chuỗi gốc đổi, test báo lỗi rõ.
// CR-05: vá cả explanationEn và tranh gợi ý (hintAsset/hintAlt lấy từ từ "grandmother"
// trong src/data/lessons.json) để màn hình sau nộp không ghép "grandmother" với giải
// thích hay tranh của từ gốc.
const LONG = "grandmother";
const LESSON_WORDS = (
  JSON.parse(readFileSync(join(process.cwd(), "src/data/lessons.json"), "utf8")) as {
    words?: { en: string; asset: string; alt: string }[];
  }[]
).flatMap((l) => l.words ?? []);
const LONG_PIC = (() => {
  const w = LESSON_WORDS.find((x) => x.en === LONG);
  if (!w) throw new Error(`lessons.json thiếu từ "${LONG}"`);
  // Giá trị được chèn thẳng vào chuỗi JSON trong chunk JS: không được chứa " hoặc \.
  if (/["\\]/.test(`${w.asset}${w.alt}`)) throw new Error(`tranh "${LONG}" có ký tự cần thoát`);
  return { asset: w.asset, alt: w.alt };
})();
const FAKE_LONG: Record<string, { from: string; to: string }[]> = {
  "ls-u05-01": [
    {
      from: '"answerEn":"question","speechTextEn":"question"',
      to: `"answerEn":"${LONG}","speechTextEn":"${LONG}"`,
    },
    {
      from: '"hintAsset":"/illustrations/question.svg","hintAlt":"A girl with a big question mark in a thought bubble."',
      to: `"hintAsset":"${LONG_PIC.asset}","hintAlt":"${LONG_PIC.alt}"`,
    },
    // Trong chunk, JSON nằm trong chuỗi JS nên dấu " của giải thích là \\" (hai gạch).
    {
      from: '"explanationEn":"The word is \\\\"question\\\\"."',
      to: `"explanationEn":"The word is \\\\"${LONG}\\\\"."`,
    },
  ],
  "ls-u05-02": [
    {
      from: '"answerEn":"square","speechTextEn":"This is a square."',
      to: `"answerEn":"${LONG}","speechTextEn":"This is my ${LONG}."`,
    },
    {
      from: '"hintAsset":"/illustrations/square.svg","hintAlt":"A big red square."',
      to: `"hintAsset":"${LONG_PIC.asset}","hintAlt":"${LONG_PIC.alt}"`,
    },
    { from: '"explanationEn":"This is a square."', to: `"explanationEn":"This is my ${LONG}."` },
  ],
};
const FAKE_EXPLANATION: Record<string, string> = {
  "ls-u05-01": `The word is "${LONG}".`,
  "ls-u05-02": `This is my ${LONG}.`,
};

async function routeFakeLong(page: Page): Promise<() => string[]> {
  const patched: string[] = [];
  await page.route("**/_next/static/chunks/**/*.js", async (route) => {
    const res = await route.fetch();
    let body = await res.text();
    for (const [id, reps] of Object.entries(FAKE_LONG)) {
      const head = `{"id":"${id}","kind":"listen-spell"`;
      const start = body.indexOf(head);
      if (start < 0) continue;
      const end = body.indexOf('},{"id":', start + head.length);
      let obj = body.slice(start, end < 0 ? undefined : end);
      for (const r of reps) {
        expect(obj, `chunk: ${id} phải chứa ${r.from}`).toContain(r.from);
        obj = obj.replace(r.from, r.to);
      }
      body = body.slice(0, start) + obj + (end < 0 ? "" : body.slice(end));
      patched.push(id);
    }
    await route.fulfill({ response: res, body });
  });
  return () => patched;
}

test.describe("listen-spell: bố cục từ 11 chữ (CR-03, câu giả qua route mock)", () => {
  const viewports = [
    { width: 360, height: 740 },
    { width: 1440, height: 760 },
  ];
  for (const vp of viewports) {
    for (const id of ["ls-u05-01", "ls-u05-02"]) {
      test(`${vp.width}×${vp.height} ${id} → "${LONG}": không cuộn ngang, 11 ô trong khung, dấu chấm dính viên cuối`, async ({
        page,
      }, testInfo) => {
        await mockSpeech(page, true);
        const patched = await routeFakeLong(page);
        await page.setViewportSize(vp);
        await openSeeded(page, [id]);
        expect(patched(), "route mock phải thay được câu").toContain(id);
        const n = LONG.length;
        expect(n).toBe(11);

        await expect(slots(page)).toHaveCount(n);
        await expect(slotGroup(page)).toHaveAttribute("aria-label", `Từ cần ghép, ${n} chữ`);
        await expectNoHorizontalScroll(page);
        const track = page.locator(".eg-ls-track");
        const trackBox = (await track.boundingBox())!;
        for (let i = 0; i < n; i += 1) {
          const slot = slots(page).nth(i);
          await expect(slot).toBeVisible();
          await expectTouchTarget(slot, `ô ${i + 1}`);
          const box = (await slot.boundingBox())!;
          expect(box.x, `ô ${i + 1} trái`).toBeGreaterThanOrEqual(trackBox.x);
          expect(box.x + box.width, `ô ${i + 1} phải`).toBeLessThanOrEqual(
            trackBox.x + trackBox.width
          );
          expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
        }
        const seeds = pool(page).getByRole("button");
        await expect(seeds).toHaveCount(n);
        for (let i = 0; i < n; i += 1) await expectTouchTarget(seeds.nth(i), `hạt ${i + 1}`);
        // DA-04: không còn một chữ đứng lẻ ở hàng cuối của kho chữ.
        const rows = new Map<number, number>();
        for (let i = 0; i < n; i += 1) {
          const y = Math.round((await seeds.nth(i).boundingBox())!.y);
          rows.set(y, (rows.get(y) ?? 0) + 1);
        }
        for (const c of rows.values()) expect(c, "hàng kho chữ có > 1 hạt").toBeGreaterThan(1);

        if (id === "ls-u05-02") {
          // DA-01: dấu chấm cùng hàng với viên từ đích (từ cuối câu), không rơi xuống dòng riêng.
          const group = (await slotGroup(page).boundingBox())!;
          const dot = track.locator('span[aria-hidden="true"]', { hasText: /^\.$/ });
          await expect(dot).toHaveCount(1);
          const d = (await dot.boundingBox())!;
          expect(d.y + d.height, "dấu chấm cùng hàng viên cuối").toBeLessThanOrEqual(
            group.y + group.height + 2
          );
          expect(d.y).toBeGreaterThanOrEqual(group.y - 2);
          expect(d.x + d.width).toBeLessThanOrEqual(vp.width);
        }
        await page.screenshot({
          path: testInfo.outputPath(`listen-spell-11-${vp.width}x${vp.height}-${id}-before.png`),
          fullPage: true,
        });

        await spellByTap(page, LONG);
        await expectNoHorizontalScroll(page);
        await checkBtn(page).scrollIntoViewIfNeeded();
        await expect(checkBtn(page)).toBeInViewport();
        await expect(checkBtn(page)).toBeEnabled();
        await checkBtn(page).click();
        const line = resultLine(page);
        await expect(line).toBeVisible();
        await expect(line).toContainText(LONG);
        // CR-05: giải thích và tranh sau nộp khớp câu giả, không còn của từ gốc.
        if (id === "ls-u05-02") {
          // Nghe-câu: explanationEn trùng câu nguồn nên PlayClient ẩn dòng giải thích; nếu
          // explanationEn chưa được vá ("This is a square.") thì dòng đó sẽ hiện ra.
          await expect(page.locator(".eg-fb-text")).toHaveCount(0);
        } else {
          await expect(page.locator(".eg-fb-text")).toHaveText(FAKE_EXPLANATION[id]);
        }
        const pic = page.getByRole("img", { name: LONG_PIC.alt, exact: true });
        await expect(pic).toBeVisible();
        await expect(pic).toHaveAttribute("src", LONG_PIC.asset);
        await expectNoHorizontalScroll(page);
        const lineBox = (await line.boundingBox())!;
        expect(lineBox.x).toBeGreaterThanOrEqual(0);
        expect(lineBox.x + lineBox.width).toBeLessThanOrEqual(vp.width);
        if (id === "ls-u05-02") {
          // Sau nộp: textContent dòng câu (bỏ ✓) đúng câu giả; dấu chấm cùng hàng viên cuối.
          const text = ((await line.textContent()) ?? "").replace(/✓/g, "").replace(/\s+/g, " ").trim();
          expect(text).toBe(`This is my ${LONG}.`);
          const last = line.locator(":scope > *").last();
          const pill = last.locator("span").first();
          const dot = last.locator('span[aria-hidden="true"]', { hasText: /^\.$/ });
          const pb = (await pill.boundingBox())!;
          const db = (await dot.boundingBox())!;
          expect(db.y + db.height).toBeLessThanOrEqual(pb.y + pb.height + 2);
          expect(db.y).toBeGreaterThanOrEqual(pb.y - 2);
          expect(db.x + db.width).toBeLessThanOrEqual(vp.width);
        }
        await page.screenshot({
          path: testInfo.outputPath(`listen-spell-11-${vp.width}x${vp.height}-${id}-after.png`),
          fullPage: true,
        });
      });
    }
  }
});

// DA-06: ở 1440×760 (laptop thấp) màn listen-spell không cuộn dọc, trước và sau khi nộp,
// và nút "Kiểm tra" / "Tiếp theo" ("Xem kết quả") nằm trọn trong khung nhìn mà không cần
// cuộn. Cùng dung sai với tests/e2e/g1-no-scroll.spec.ts. Câu thật nghe-từ, nghe-câu và
// từ 11 chữ (câu giả CR-03). Nhánh sai lần 2 (viên vàng + lời động viên) cũng phải vừa.
test.describe("listen-spell: DA-06 vừa 1440×760, không cuộn dọc trước/sau nộp", () => {
  const TOL = 1; // dung sai 1px, như g1-no-scroll.spec.ts
  const VP = { width: 1440, height: 760 };
  const cases: { id: string; fake: boolean; wrong?: boolean }[] = [
    { id: "ls-u05-01", fake: false },
    { id: "ls-u13-02", fake: false },
    { id: "ls-u13-02", fake: false, wrong: true },
    { id: "ls-u05-01", fake: true },
    { id: "ls-u05-02", fake: true },
    { id: "ls-u05-02", fake: true, wrong: true },
  ];

  async function expectFits(page: Page, label: string, button: Locator) {
    await page.waitForTimeout(150);
    const m = await page.evaluate(() => ({
      s: document.documentElement.scrollHeight,
      h: window.innerHeight,
      y: window.scrollY,
    }));
    expect(
      m.s,
      `${label}: scrollHeight=${m.s} > innerHeight=${m.h} (thừa ${m.s - m.h}px)`
    ).toBeLessThanOrEqual(m.h + TOL);
    expect(m.y, `${label}: trang không được cuộn`).toBeLessThanOrEqual(TOL);
    await expect(button, `${label}: nút trong khung nhìn`).toBeInViewport({ ratio: 1 });
    const box = (await button.boundingBox())!;
    expect(box.y + box.height, `${label}: đáy nút`).toBeLessThanOrEqual(VP.height + TOL);
  }

  for (const c of cases) {
    const word = c.fake ? LONG : ls(c.id).answerEn;
    test(`${c.id}${c.fake ? ` → "${LONG}"` : ""} ${ls(c.id).variant}${c.wrong ? " (sai 2 lần)" : ""}: vừa 760px`, async ({
      page,
    }, testInfo) => {
      await mockSpeech(page, true);
      const patched = c.fake ? await routeFakeLong(page) : null;
      await page.setViewportSize(VP);
      await openSeeded(page, [c.id]);
      if (patched) expect(patched()).toContain(c.id);
      await expect(slots(page)).toHaveCount(word.length);

      await expectFits(page, "trước khi ghép", checkBtn(page));
      if (c.wrong) {
        // Sai 2 lần: đảo hai chữ đầu (khác nhau) để ra từ sai.
        const k = [...word].findIndex((ch, i) => i > 0 && ch !== word[0]);
        const bad = [...word];
        [bad[0], bad[k]] = [bad[k], bad[0]];
        for (let attempt = 0; attempt < 2; attempt += 1) {
          await spellByTap(page, bad.join(""));
          await expectFits(page, `đã ghép sai lần ${attempt + 1}`, checkBtn(page));
          await checkBtn(page).click();
          if (attempt === 0) {
            const retry = page.getByRole("button", { name: /Thử lại/ });
            await expect(retry).toBeVisible();
            await retry.click();
          }
        }
      } else {
        await spellByTap(page, word);
        await expectFits(page, "đã ghép, trước khi nộp", checkBtn(page));
        await checkBtn(page).click();
      }
      await expect(resultLine(page)).toBeVisible();
      await expect(resultLine(page)).toContainText(word);
      await expect(page.getByRole("button", { name: /Thử lại/ })).toHaveCount(0);
      await page.screenshot({
        path: testInfo.outputPath(
          `listen-spell-da06-${c.id}${c.fake ? "-11" : ""}${c.wrong ? "-wrong" : ""}-after.png`
        ),
      });
      // Không tự cuộn bù: đưa về đầu trang rồi mới đo (PlayClient có thể đã cuộn khung phản hồi).
      await page.evaluate(() => window.scrollTo(0, 0));
      await expectFits(page, "sau khi nộp", nextBtn(page));
    });
  }
});
