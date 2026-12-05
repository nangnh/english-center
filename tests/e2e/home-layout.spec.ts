import { test, expect, type Page, type Locator } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { mockSpeech } from "./helpers";

// T-6 (run 2026-12-02-home-redesign) — REQ-1, REQ-2, REQ-3, REQ-4, REQ-6, REQ-7, REQ-9.
// Bố cục trang chủ kết hợp (design-decision.md): < 1024px theo B, ≥ 1024px theo A.
// File tự đặt viewport (375×667 và 1280×800) nên chỉ chạy dưới project desktop.
// Tiến bộ được dựng thẳng trong localStorage (khóa/schema hiện có, không đổi).

const STORAGE_KEY = "english-garden:progress:v1";

interface RoundJson {
  id: string;
  questionIds: string[];
}
const ROUNDS: RoundJson[] = JSON.parse(
  readFileSync(join(process.cwd(), "src/data/rounds.json"), "utf8")
);
const R1 = ROUNDS[0];

type Seed = Record<string, unknown> | null;

const NOW = Date.UTC(2026, 11, 2, 3, 0, 0);

const SEEDS: Record<"fresh" | "resume" | "scored" | "allPassed", Seed> = {
  fresh: null,
  // Lượt vòng 1 đang dở ở câu 5/20.
  resume: {
    schemaVersion: 1,
    unlockedRoundIds: ["round-1"],
    bestByRound: {},
    attempts: [
      {
        id: "e2e-home-resume",
        mode: "round",
        roundId: R1.id,
        questionIds: R1.questionIds,
        answersById: {},
        evaluationsById: {},
        currentIndex: 4,
        startedAtMs: NOW,
        deadlineMs: NOW + 30 * 60 * 1000,
        status: "playing",
        audioFallbackIds: [],
      },
    ],
    activeAttemptId: "e2e-home-resume",
  },
  // Đã có điểm vòng 1 (chưa đạt), không có lượt dở.
  scored: {
    schemaVersion: 1,
    unlockedRoundIds: ["round-1"],
    bestByRound: { [R1.id]: { score: 100, timeMs: 600_000, achievedAtMs: NOW } },
    attempts: [],
    activeAttemptId: null,
  },
  // Qua cả 8 vòng.
  allPassed: {
    schemaVersion: 1,
    unlockedRoundIds: ROUNDS.map((r) => r.id),
    bestByRound: Object.fromEntries(
      ROUNDS.map((r) => [r.id, { score: 200, timeMs: 600_000, achievedAtMs: NOW }])
    ),
    attempts: [],
    activeAttemptId: null,
  },
};

const EXPECTED = {
  fresh: { cta: "Bắt đầu", href: "/play/?round=round-1", line: "Vòng 1 đang chờ bé" },
  resume: { cta: "Học tiếp", href: "/play/?round=round-1", line: "Vòng 1 đang chờ bé" },
  scored: { cta: "Học tiếp", href: "/play/?round=round-1", line: "Vòng 1 đang chờ bé" },
  allPassed: { cta: "Chọn vòng", href: "/rounds/", line: "Bé đã qua cả 8 vòng! Luyện lại nhé" },
} as const;

const DESTS = ["/rounds/", "/lessons/", "/mock-exam/", "/topics/", "/progress/"] as const;

const HYDRATION = /Hydration failed|did not match|Text content does not match|Minified React error #(418|423|425)/;

/** Ghi tiến bộ trước khi script trang chạy, chỉ một lần mỗi tab (không ghi đè khi điều hướng). */
async function seed(page: Page, data: Seed) {
  await page.addInitScript(
    ({ key, value }) => {
      if (sessionStorage.getItem("__eg_home_seeded__")) return;
      sessionStorage.setItem("__eg_home_seeded__", "1");
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    },
    { key: STORAGE_KEY, value: data === null ? null : JSON.stringify(data) }
  );
}

const heroSection = (page: Page) => page.locator('section[aria-labelledby="hero-h"]');

/** Nút chính trong thẻ chào bé. Chờ tới khi nhãn đúng trạng thái (sau khi nạp tiến bộ). */
async function primary(page: Page, cta: string): Promise<Locator> {
  const btn = heroSection(page).getByRole("link", { name: cta, exact: true });
  await expect(btn).toBeVisible();
  return btn;
}

/** Các phần tử tương tác nhìn thấy (bỏ display:none và nội dung details đang đóng). */
async function visibleInteractives(page: Page) {
  return page.evaluate(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("a[href], button, summary"));
    return els
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return (
          r.width > 0 &&
          r.height > 0 &&
          e.checkVisibility({ checkVisibilityCSS: true } as CheckVisibilityOptions)
        );
      })
      .map((e) => {
        const r = e.getBoundingClientRect();
        const href = e.getAttribute("href");
        return {
          tag: e.tagName.toLowerCase(),
          href,
          path: href ? new URL(href, location.href).pathname : null,
          label: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 40),
          width: r.width,
          height: r.height,
          area: r.width * r.height,
        };
      });
  });
}

async function linkCounts(page: Page): Promise<Record<string, number>> {
  const items = await visibleInteractives(page);
  const counts: Record<string, number> = {};
  for (const d of DESTS) counts[d] = items.filter((i) => i.tag === "a" && i.path === d).length;
  return counts;
}

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name.includes("mobile"),
    "File này tự đặt viewport; chỉ chạy dưới project desktop"
  );
  await mockSpeech(page);
});

const VIEWPORTS = [
  { name: "375x667 (bố cục B)", width: 375, height: 667, desktop: false },
  { name: "1280x800 (bố cục A)", width: 1280, height: 800, desktop: true },
];

for (const vp of VIEWPORTS) {
  test.describe(`trang chủ ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    // (a) REQ-1 + (b) REQ-2: nút chính trong màn đầu, lớn nhất, đúng nhãn/href/heroLine; Câu x/y.
    for (const state of ["fresh", "resume", "scored", "allPassed"] as const) {
      test(`(a)(b) nút chính và Câu x/y — trạng thái ${state}`, async ({ page }) => {
        await seed(page, SEEDS[state]);
        await page.goto("/");
        const exp = EXPECTED[state];
        const btn = await primary(page, exp.cta);
        await expect(btn).toHaveAttribute("href", exp.href);
        await expect(heroSection(page).getByText(exp.line, { exact: true })).toBeVisible();

        // Chưa cuộn: nút nằm trọn trong màn đầu.
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        const box = await btn.boundingBox();
        expect(box, "nút chính có boundingBox").not.toBeNull();
        expect(box!.y, `top nút chính = ${box!.y}`).toBeGreaterThanOrEqual(0);
        expect(
          box!.y + box!.height,
          `bottom nút chính = ${box!.y + box!.height}, viewport cao ${vp.height}`
        ).toBeLessThanOrEqual(vp.height);

        // Diện tích lớn nhất trong mọi a/button/summary nhìn thấy.
        const items = await visibleInteractives(page);
        const mine = box!.width * box!.height;
        const bigger = items
          .filter((it) => !(it.tag === "a" && it.href === exp.href && it.label.includes(exp.cta)))
          .filter((it) => it.area >= mine)
          .map(
            (it) =>
              `${it.tag} "${it.label}" ${it.width.toFixed(1)}×${it.height.toFixed(1)} = ${it.area.toFixed(0)}px²`
          );
        expect(
          bigger,
          `phần tử không nhỏ hơn nút chính ${box!.width.toFixed(1)}×${box!.height.toFixed(1)} = ${mine.toFixed(0)}px²`
        ).toEqual([]);

        // (b) Câu x/y chỉ khi có lượt dở.
        if (state === "resume") {
          await expect(heroSection(page).getByText("Câu 5/20", { exact: true })).toBeVisible();
        } else {
          await expect(page.getByText(/Câu \d+\/\d+/)).toHaveCount(0);
        }
      });
    }

    // (c) Khối hiện/ẩn theo bố cục.
    test("(c) khối hiện/ẩn đúng bố cục", async ({ page }) => {
      await seed(page, null);
      await page.goto("/");
      await primary(page, "Bắt đầu");
      const header = page.locator("header");
      const dotsInHero = heroSection(page).getByRole("list", { name: "Lộ trình 8 vòng" });
      const otherRounds = page.getByRole("link", { name: "Chọn vòng khác", exact: true });
      const quickLong = page.getByRole("link", { name: /Luyện nhanh theo chủ đề/ });
      const pathHeading = page.getByRole("heading", { name: "Vòng luyện", exact: true });
      const moreHeading = page.getByRole("heading", { name: "Luyện thêm", exact: true });
      const topicsHeading = page.getByRole("heading", { name: "Chủ đề", exact: true });
      const allRounds = page.getByRole("link", { name: "Xem tất cả vòng", exact: true });
      const chips = page.getByRole("link", { name: /^Luyện nhanh chủ đề / });
      const parentBtn = header.getByRole("button", { name: "Dành cho phụ huynh" });

      if (!vp.desktop) {
        await expect(dotsInHero).toBeVisible();
        await expect(dotsInHero.getByRole("listitem")).toHaveCount(8);
        await expect(otherRounds).toBeVisible();
        await expect(quickLong).toBeVisible();
        await expect(pathHeading).toBeHidden();
        // Heading "Luyện thêm" vẫn trong cây truy cập (sr-only), chỉ ẩn khỏi mắt nhìn.
        await expect(moreHeading).toHaveCount(1);
        await expect(moreHeading).toHaveClass(/(^|\s)sr-only(\s|$)/);
        const mh = (await moreHeading.boundingBox())!;
        expect(mh.width, `heading Luyện thêm rộng ${mh.width}px`).toBeLessThanOrEqual(1);
        expect(mh.height, `heading Luyện thêm cao ${mh.height}px`).toBeLessThanOrEqual(1);
        await expect(topicsHeading).toBeHidden();
        await expect(allRounds).toBeHidden();
        await expect(page.locator('a[href^="/play/?round=quick-"]:visible')).toHaveCount(0);
        await expect(parentBtn).toBeHidden();
      } else {
        await expect(pathHeading).toBeVisible();
        await expect(page.getByRole("link", { name: "Vòng 1, đang học" })).toBeVisible();
        await expect(allRounds).toBeVisible();
        await expect(moreHeading).toBeVisible();
        await expect(chips).toHaveCount(7);
        for (let i = 0; i < 7; i += 1) {
          const chip = chips.nth(i);
          await expect(chip).toBeVisible();
          const b = (await chip.boundingBox())!;
          expect(b.x, `chip ${i + 1} trái = ${b.x}`).toBeGreaterThanOrEqual(0);
          expect(b.x + b.width, `chip ${i + 1} phải = ${b.x + b.width}`).toBeLessThanOrEqual(vp.width);
        }
        const sw = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(sw, `scrollWidth ${sw} > ${vp.width}: có cuộn ngang`).toBeLessThanOrEqual(vp.width);
        await expect(parentBtn).toBeVisible();
        // Hàng 8 chấm (RoundDots, trong thẻ chính) ẩn; chỉ còn đúng một lộ trình nhìn thấy (GardenPath).
        await expect(dotsInHero).toBeHidden();
        await expect(page.locator('ol[aria-label="Lộ trình 8 vòng"]:visible')).toHaveCount(1);
        await expect(otherRounds).toBeHidden();
        await expect(quickLong).toBeHidden();
      }
    });

    // (d) REQ-3: lối vào, số link theo đích, thứ tự DOM.
    for (const state of ["fresh", "resume", "allPassed"] as const) {
      test(`(d) mỗi đích đúng một link nhìn thấy — trạng thái ${state}`, async ({ page }) => {
        await seed(page, SEEDS[state]);
        await page.goto("/");
        const btn = await primary(page, EXPECTED[state].cta);
        const counts = await linkCounts(page);
        for (const d of DESTS) {
          // design_notes.allowed_duplicate_links: /rounds 2 lần khi qua 8 vòng (nút chính + link vòng).
          const want = d === "/rounds/" && state === "allPassed" ? 2 : 1;
          expect(counts[d], `số link nhìn thấy tới ${d}`).toBe(want);
        }

        // Nút chính đứng trước mọi a[href] nhìn thấy khác trong DOM.
        const notBefore = await btn.evaluate((hero) => {
          const bad: string[] = [];
          for (const a of Array.from(document.querySelectorAll<HTMLElement>("a[href]"))) {
            if (a === hero) continue;
            const r = a.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            if (!a.checkVisibility({ checkVisibilityCSS: true } as CheckVisibilityOptions)) continue;
            if (!(hero.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING)) {
              bad.push(`${a.getAttribute("href")} "${(a.textContent || "").trim()}"`);
            }
          }
          return bad;
        });
        expect(notBefore, "link nhìn thấy đứng trước nút chính trong DOM").toEqual([]);

        // Thứ tự 4 thẻ lối vào.
        const tiles = page.getByRole("navigation", { name: "Lối vào khác" }).locator("a[href]");
        await expect(tiles).toHaveCount(4);
        const hrefs = await tiles.evaluateAll((as) => as.map((a) => a.getAttribute("href")));
        expect(hrefs).toEqual(["/lessons/", "/topics/", "/mock-exam/", "/progress/"]);
        const titles = await tiles.evaluateAll((as) =>
          as.map((a) => (a.querySelector("h3")?.textContent || "").trim())
        );
        expect(titles[0]).toBe("Bài học");
        expect(titles[1].startsWith("Luyện nhanh")).toBe(true);
        expect(titles[2]).toBe("Đề thi thử");
        expect(titles[3]).toBe("Tiến bộ");
      });
    }

    test("(d) bấm từng lối vào tới đúng trang", async ({ page }) => {
      await seed(page, null);
      const nav = (p: Page) => p.getByRole("navigation", { name: "Lối vào khác" });
      const targets: { path: string; link: (p: Page) => Locator }[] = [
        {
          path: "/rounds/",
          link: (p) =>
            p.getByRole("link", {
              name: vp.desktop ? "Xem tất cả vòng" : "Chọn vòng khác",
              exact: true,
            }),
        },
        { path: "/lessons/", link: (p) => nav(p).getByRole("link", { name: /^Bài học/ }) },
        { path: "/mock-exam/", link: (p) => nav(p).getByRole("link", { name: /^Đề thi thử/ }) },
        { path: "/topics/", link: (p) => nav(p).getByRole("link", { name: /^Luyện nhanh/ }) },
        { path: "/progress/", link: (p) => nav(p).getByRole("link", { name: /^Tiến bộ/ }) },
      ];
      for (const t of targets) {
        await page.goto("/");
        await primary(page, "Bắt đầu");
        const l = t.link(page);
        await expect(l).toBeVisible();
        await expect(l).toHaveAttribute("href", t.path);
        await l.click();
        await expect(page).toHaveURL(new RegExp(`${t.path.replace(/\//g, "\\/")}$`));
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      }
    });

    // T-22 (run 2026-12-05-daily-review): thẻ "Ôn tập hôm nay" có mặt nhưng không phá (a), (d), (f), (g).
    for (const card of ["due", "done-today", "empty"] as const) {
      test(`thẻ Ôn tập hôm nay (${card}) không phá nút chính, lối vào, vùng chạm, hydration`, async ({
        page,
      }) => {
        const logs: string[] = [];
        page.on("console", (m) => logs.push(m.text()));
        page.on("pageerror", (e) => logs.push(e.message));
        await seed(page, SEEDS.fresh);
        await page.addInitScript(
          ({ reviewKey, kind }) => {
            if (sessionStorage.getItem("__eg_review_seeded__")) return;
            sessionStorage.setItem("__eg_review_seeded__", "1");
            if (kind === "empty") return;
            const p = (n: number) => String(n).padStart(2, "0");
            const day = (off: number) => {
              const d = new Date();
              d.setDate(d.getDate() - off);
              return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
            };
            const t = Date.now() - 24 * 3600 * 1000;
            localStorage.setItem(
              reviewKey,
              JSON.stringify({
                schemaVersion: 1,
                entries: {
                  "c-001": {
                    wrongCount: 1,
                    firstWrongAtMs: t,
                    lastWrongAtMs: t,
                    lastWrongDay: day(1),
                    correctDays: [],
                  },
                },
                studyDays: [day(0)],
                streak: { lastDay: day(0), length: 1 },
                lastReviewDoneDay: kind === "done-today" ? day(0) : null,
              })
            );
          },
          { reviewKey: "english-garden:review:v1", kind: card }
        );
        await page.goto("/");
        const btn = await primary(page, "Bắt đầu");
        const reviewCard = page.locator('section[aria-labelledby="review-h"]');
        await expect(reviewCard.getByRole("heading", { name: "Ôn tập hôm nay" })).toBeVisible();

        // Link/nút riêng của từng trạng thái thẻ.
        let cardLink: Locator;
        if (card === "due") {
          await expect(reviewCard.getByText("1 câu cần ôn")).toBeVisible();
          cardLink = reviewCard.getByRole("link", { name: "Ôn ngay 1 câu" });
          await expect(cardLink).toHaveAttribute("href", "/play/?round=review");
        } else if (card === "done-today") {
          await expect(reviewCard.getByText("Hôm nay bé đã ôn xong. Giỏi lắm!")).toBeVisible();
          cardLink = reviewCard.getByRole("link", { name: "Ôn thêm 1 câu" });
          await expect(cardLink).toHaveAttribute("href", "/play/?round=review");
        } else {
          await expect(reviewCard.getByText("Chưa có câu cần ôn.")).toBeVisible();
          cardLink = reviewCard.getByRole("link", { name: "Học Bài 1" });
          await expect(cardLink).toHaveAttribute("href", /\/play\/\?round=lesson-\d{2}$/);
        }
        await expect(cardLink).toBeVisible();

        // (a) nút chính vẫn trong màn đầu và lớn nhất (thẻ ôn không được lớn hơn).
        const box = (await btn.boundingBox())!;
        expect(box.y + box.height, "nút chính trong màn đầu").toBeLessThanOrEqual(vp.height);
        const mine = box.width * box.height;
        const items = await visibleInteractives(page);
        const bigger = items
          .filter((it) => !(it.tag === "a" && it.href === EXPECTED.fresh.href && it.label.includes("Bắt đầu")))
          .filter((it) => it.area >= mine)
          .map((it) => `${it.tag} "${it.label}" ${it.width.toFixed(1)}×${it.height.toFixed(1)}`);
        expect(bigger, "phần tử không nhỏ hơn nút chính").toEqual([]);

        // (d) mỗi đích đúng một link; nav 4 lối vào đúng thứ tự.
        const counts = await linkCounts(page);
        for (const d of DESTS) expect(counts[d], `số link nhìn thấy tới ${d}`).toBe(1);
        const tiles = page.getByRole("navigation", { name: "Lối vào khác" }).locator("a[href]");
        await expect(tiles).toHaveCount(4);
        expect(await tiles.evaluateAll((as) => as.map((a) => a.getAttribute("href")))).toEqual([
          "/lessons/",
          "/topics/",
          "/mock-exam/",
          "/progress/",
        ]);

        // (f) vùng chạm của link trong thẻ ôn ≥ 44px.
        const cb = (await cardLink.boundingBox())!;
        expect(cb.height, `cao link thẻ ôn ${cb.height}`).toBeGreaterThanOrEqual(44);

        // (g) không lỗi hydration.
        expect(logs.filter((t) => HYDRATION.test(t)), "hydration").toEqual([]);
      });
    }

    // (e) REQ-4: phụ huynh + SoundToggle.
    test("(e) phần phụ huynh mở được và nút âm thanh đổi tên", async ({ page }) => {
      await seed(page, null);
      await page.goto("/");
      await primary(page, "Bắt đầu");
      const details = page.locator("details#phu-huynh");
      await expect(details).not.toHaveAttribute("open", "");
      const note = details.getByText(/không liên kết với\s+IOE/);

      if (vp.desktop) {
        await page.locator("header").getByRole("button", { name: "Dành cho phụ huynh" }).click();
        await expect(details).toHaveAttribute("open", "");
        await expect(note).toBeVisible();
        // Chờ cuộn smooth dừng (scrollY không đổi qua 3 lần đo liên tiếp).
        await expect
          .poll(
            async () => {
              const ys: number[] = [];
              for (let i = 0; i < 3; i += 1) {
                ys.push(await page.evaluate(() => window.scrollY));
                await page.waitForTimeout(120);
              }
              return ys.every((y) => y === ys[0]);
            },
            { timeout: 5000 }
          )
          .toBe(true);
        const b = (await details.boundingBox())!;
        expect(
          b.y < vp.height && b.y + b.height > 0,
          `phần phụ huynh y=${b.y.toFixed(0)}..${(b.y + b.height).toFixed(0)} không giao viewport cao ${vp.height}`
        ).toBe(true);
        const focusInside = await page.evaluate(
          () => !!document.activeElement?.closest("#phu-huynh")
        );
        expect(focusInside, "focus nằm trong #phu-huynh").toBe(true);
      } else {
        await details.locator("summary").click();
        await expect(details).toHaveAttribute("open", "");
        await expect(note).toBeVisible();
      }

      const sound = page.getByRole("button", { name: /(Tắt|Bật) âm thanh/ });
      await expect(sound).toHaveCount(1);
      const before = (await sound.getAttribute("aria-label"))!;
      const after = before === "Tắt âm thanh" ? "Bật âm thanh" : "Tắt âm thanh";
      await sound.click();
      await expect(page.getByRole("button", { name: after, exact: true })).toBeVisible();
      await page.getByRole("button", { name: after, exact: true }).click();
      await expect(page.getByRole("button", { name: before, exact: true })).toBeVisible();
    });

    // (f) REQ-6: vùng chạm, heading, tên truy cập, bàn phím.
    for (const state of ["fresh", "resume", "allPassed"] as const) {
      test(`(f) vùng chạm ≥ 44px, heading, tên truy cập — trạng thái ${state}`, async ({ page }) => {
        await seed(page, SEEDS[state]);
        await page.goto("/");
        await primary(page, EXPECTED[state].cta);
        // Mở phần phụ huynh để đo cả link "Tiến bộ" bên trong.
        await page.locator("details#phu-huynh > summary").click();
        await expect(page.locator("details#phu-huynh")).toHaveAttribute("open", "");
        await expect(
          page.locator("details#phu-huynh").getByRole("link", { name: "Tiến bộ", exact: true })
        ).toBeVisible();
        // design_notes.allowed_duplicate_links: /progress thêm 1 khi details mở.
        expect((await linkCounts(page))["/progress/"]).toBe(2);

        const items = await visibleInteractives(page);
        expect(items.length).toBeGreaterThan(0);
        const small = items
          .filter((i) => i.width < 44 || i.height < 44)
          .map((i) => `${i.tag} "${i.label}" ${i.width.toFixed(1)}×${i.height.toFixed(1)}`);
        expect(small, "phần tử tương tác nhỏ hơn 44×44").toEqual([]);

        // Đúng một h1; cấp heading nhìn thấy theo DOM không tăng quá 1.
        await expect(page.locator("h1")).toHaveCount(1);
        const levels = await page.evaluate(() =>
          Array.from(document.querySelectorAll<HTMLElement>("h1,h2,h3,h4,h5,h6"))
            .filter((h) => h.checkVisibility({ checkVisibilityCSS: true } as CheckVisibilityOptions))
            .map((h) => ({ level: Number(h.tagName[1]), text: (h.textContent || "").trim() }))
        );
        expect(levels[0]?.level).toBe(1);
        for (let i = 1; i < levels.length; i += 1) {
          expect(
            levels[i].level - levels[i - 1].level,
            `heading "${levels[i - 1].text}" (h${levels[i - 1].level}) → "${levels[i].text}" (h${levels[i].level})`
          ).toBeLessThanOrEqual(1);
        }

        // Mọi a/button nhìn thấy có tên truy cập khác rỗng.
        const controls = page.locator("a[href]:visible, button:visible");
        const n = await controls.count();
        expect(n).toBeGreaterThan(0);
        for (let i = 0; i < n; i += 1) {
          await expect(controls.nth(i)).toHaveAccessibleName(/\S/);
        }
      });
    }

    test("(f) bàn phím: Tab tới nút chính, có outline, Enter mở đúng trang", async ({ page }) => {
      await seed(page, null);
      await page.goto("/");
      const btn = await primary(page, "Bắt đầu");
      const headerFocusable = await page
        .locator("header")
        .locator("a[href]:visible, button:visible, summary:visible")
        .count();
      const maxTabs = headerFocusable + 1;
      let reached = false;
      for (let i = 0; i < maxTabs; i += 1) {
        await page.keyboard.press("Tab");
        if (await btn.evaluate((el) => el === document.activeElement)) {
          reached = true;
          break;
        }
      }
      expect(reached, `nút chính không nhận focus sau ${maxTabs} lần Tab`).toBe(true);
      const outline = await btn.evaluate((el) => {
        const s = getComputedStyle(el);
        return { style: s.outlineStyle, width: s.outlineWidth };
      });
      expect(outline.style, `outline-style = ${outline.style}`).not.toBe("none");
      expect(parseFloat(outline.width), `outline-width = ${outline.width}`).toBeGreaterThan(0);
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/play\/\?round=round-1$/);
    });

    // (g) REQ-7: không lỗi hydration.
    for (const state of ["fresh", "resume"] as const) {
      test(`(g) không lỗi hydration — trạng thái ${state}`, async ({ page }) => {
        const logs: string[] = [];
        const errors: string[] = [];
        page.on("console", (m) => {
          if (m.type() === "error" || m.type() === "warning") logs.push(m.text());
        });
        page.on("pageerror", (e) => errors.push(e.message));
        await seed(page, SEEDS[state]);
        await page.goto("/");
        await primary(page, EXPECTED[state].cta);
        await page.waitForLoadState("networkidle");
        expect(logs.filter((t) => HYDRATION.test(t)), "console hydration").toEqual([]);
        expect(errors.filter((t) => HYDRATION.test(t)), "pageerror hydration").toEqual([]);
        expect(errors, "pageerror").toEqual([]);
      });
    }
  });
}
