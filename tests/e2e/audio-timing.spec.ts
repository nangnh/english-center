import { test, expect, type Page } from "@playwright/test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join } from "node:path";
import { normalizeText } from "../../src/lib/audio-key";

// native-pronunciation task 11 (tùy chọn): smoke tích hợp cho âm thanh tạo sẵn.
//  - 11.1: thời gian từ lúc bấm Nghe tới lúc bắt đầu phát mp3 (R1.2 ≤ 500 ms,
//    R6.2 ≤ 300 ms) trên bản build tĩnh chạy local.
//  - 11.2: sau build, out/audio có đủ tệp (R2.5); lần phát thứ hai lấy từ bộ nhớ
//    đệm trình duyệt, không tải lại từ máy chủ (R5.4).
// Đo trên máy local, không đo mạng thật hay thiết bị yếu.

const ROOT = process.cwd();
const MANIFEST: { byText: Record<string, string> } = JSON.parse(
  readFileSync(join(ROOT, "public/audio/manifest.json"), "utf8")
);
const mp3Of = (text: string): string => {
  const p = MANIFEST.byText[normalizeText(text)];
  expect(p, `manifest thiếu "${text}"`).toBeTruthy();
  return p;
};

// Ghi thời điểm bấm (pointerdown/keydown, pha capture) và thời điểm gọi play().
// play() được thay bằng bản giả kết thúc ngay để test không phát tiếng thật.
async function recordPlayTiming(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __activations: number[];
      __plays: { src: string; at: number }[];
    };
    w.__activations = [];
    w.__plays = [];
    const mark = () => w.__activations.push(performance.now());
    document.addEventListener("pointerdown", mark, true);
    document.addEventListener("keydown", mark, true);
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      w.__plays.push({
        src: new URL(this.currentSrc || this.src, location.href).pathname,
        at: performance.now(),
      });
      setTimeout(() => this.dispatchEvent(new Event("ended")), 20);
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function () {};
  });
}

type Timing = { activations: number[]; plays: { src: string; at: number }[] };
const timing = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as Timing & {
      __activations: number[];
      __plays: Timing["plays"];
    };
    return { activations: w.__activations, plays: w.__plays };
  });

test("11.1: bấm Listen bắt đầu phát mp3 trong 300 ms (chuột và bàn phím)", async ({ page }) => {
  await recordPlayTiming(page);
  await page.goto("/lessons/?unit=1");

  const card = page.getByRole("region", { name: "Word card" });
  await expect(card.locator("p").first()).toHaveText("pasta");
  const listen = card.getByRole("button", { name: "Listen", exact: true });
  const src = mp3Of("pasta");

  // Lần 1 bằng chuột (gồm cả tải manifest lần đầu), lần 2 bằng phím Enter.
  for (const activate of [() => listen.click(), () => listen.press("Enter")]) {
    const before = await timing(page);
    await activate();
    await expect
      .poll(async () => (await timing(page)).plays.length)
      .toBeGreaterThan(before.plays.length);
    const after = await timing(page);
    const startedAt = after.activations[after.activations.length - 1];
    const play = after.plays[after.plays.length - 1];
    expect(play.src).toBe(src);
    const delay = play.at - startedAt;
    expect(delay, `trễ ${delay.toFixed(1)} ms`).toBeGreaterThanOrEqual(0);
    expect(delay, `trễ ${delay.toFixed(1)} ms`).toBeLessThan(300);
  }
});

test("11.2: sau build, out/audio có đủ mp3 cho mọi mục manifest", async () => {
  const outAudio = join(ROOT, "out", "audio");
  expect(existsSync(outAudio), "chưa có out/audio: cần build trước").toBe(true);
  const outMp3 = new Set(readdirSync(outAudio).filter((n) => n.endsWith(".mp3")));
  const publicMp3 = readdirSync(join(ROOT, "public", "audio")).filter((n) => n.endsWith(".mp3"));
  expect(outMp3.size).toBe(publicMp3.length);
  for (const path of new Set(Object.values(MANIFEST.byText))) {
    expect(outMp3.has(path.replace(/^\/audio\//, "")), path).toBe(true);
  }
  expect(existsSync(join(outAudio, "manifest.json"))).toBe(true);
});

// Máy chủ tĩnh nhỏ phục vụ out/ và áp tiêu đề từ public/_headers, giống
// Cloudflare Pages lúc triển khai. Máy chủ test mặc định (python http.server)
// không gửi Cache-Control nên không dùng để kiểm R5.4.
function headerRules(): { pattern: RegExp; headers: Record<string, string> }[] {
  const rules: { pattern: RegExp; headers: Record<string, string> }[] = [];
  for (const line of readFileSync(join(ROOT, "public", "_headers"), "utf8").split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      const glob = line.trim().replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
      rules.push({ pattern: new RegExp(`^${glob}$`), headers: {} });
    } else if (rules.length > 0) {
      const i = line.indexOf(":");
      if (i > 0) rules[rules.length - 1].headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return rules;
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg",
  ".txt": "text/plain",
};

function startStaticServer(): Promise<{ server: Server; base: string; mp3Hits: string[] }> {
  const outDir = join(ROOT, "out");
  const rules = headerRules();
  const mp3Hits: string[] = [];
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
    let file = join(outDir, path);
    if (!file.startsWith(outDir)) {
      res.writeHead(403).end();
      return;
    }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    if (path.endsWith(".mp3")) mp3Hits.push(path);
    const headers: Record<string, string> = {
      "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
    };
    for (const rule of rules) if (rule.pattern.test(path)) Object.assign(headers, rule.headers);
    const body = readFileSync(file);
    headers["Content-Length"] = String(body.length);
    res.writeHead(200, headers).end(body);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      resolve({ server, base: `http://127.0.0.1:${port}`, mp3Hits });
    });
  });
}

test.describe("11.2: bộ nhớ đệm mp3 với tiêu đề như khi triển khai", () => {
  let srv: Awaited<ReturnType<typeof startStaticServer>>;
  test.beforeAll(async () => {
    srv = await startStaticServer();
  });
  test.afterAll(async () => {
    await new Promise((r) => srv.server.close(r));
  });

  test("lần phát thứ hai lấy mp3 từ bộ nhớ đệm, không tải lại", async ({ page }) => {
    // Không thay play(): để trình duyệt tải mp3 thật. Tắt tiếng để không kêu.
    await page.addInitScript(() => {
      const orig = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
        this.muted = true;
        return orig.call(this);
      };
    });
    const src = mp3Of("pasta");

    await page.goto(`${srv.base}/lessons/?unit=1`);
    const card = page.getByRole("region", { name: "Word card" });
    await expect(card.locator("p").first()).toHaveText("pasta");
    const listen = card.getByRole("button", { name: "Listen", exact: true });

    await listen.click();
    await expect
      .poll(() => srv.mp3Hits.filter((p) => p === src).length, {
        message: "lần 1 phải tải mp3 từ máy chủ",
      })
      .toBeGreaterThan(0);
    await page.waitForTimeout(1000);
    const hitsAfterFirst = srv.mp3Hits.filter((p) => p === src).length;

    await listen.click();
    await page.waitForTimeout(1500);
    expect(
      srv.mp3Hits.filter((p) => p === src).length,
      "lần 2 không được tải lại mp3 từ máy chủ"
    ).toBe(hitsAfterFirst);
  });
});
