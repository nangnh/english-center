"use client";
import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { Mascot } from "@/components/Mascot";
import { SoundToggle } from "@/components/SoundToggle";
import { GardenPath } from "@/components/GardenPath";
import { ReviewTodayCard } from "@/components/review/ReviewTodayCard";
import { RoundDots } from "@/components/RoundDots";
import { buttonClass } from "@/components/ui/Button";
import { useProgress } from "@/components/useProgress";
import { TOPIC_EMOJI, TOPIC_LABELS_EN } from "@/components/topicMeta";
import { ROUNDS } from "@/data";
import { computeHomeState } from "@/lib/home";
import { MAX_ROUND_SCORE, PASS_SCORE } from "@/lib/engine";
import { TOPICS, TOPIC_LABELS_VI } from "@/types";

// Bố cục kết hợp (design-decision.md, 02/12/2026): < 1024px theo phương án B,
// ≥ 1024px (lg:) theo phương án A. Một cây DOM; khối chỉ thuộc một bố cục ẩn
// bằng display:none (`lg:hidden` / `hidden lg:block`). Không đo màn bằng JS.
export default function HomePage() {
  // Trước khi mount, progress là tiến bộ khởi tạo (vòng 1) -> HTML server và
  // client lần đầu giống nhau, không lệch hydration.
  const { progress } = useProgress();
  const home = computeHomeState(progress, ROUNDS);
  const parentRef = useRef<HTMLDetailsElement>(null);

  function openParents() {
    const el = parentRef.current;
    if (!el) return;
    el.open = true;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.querySelector("summary")?.focus();
  }

  const heroLine = home.allPassed
    ? "Bé đã qua cả 8 vòng! Luyện lại nhé"
    : home.targetNumber
    ? `Vòng ${home.targetNumber} đang chờ bé`
    : "Chọn một vòng để luyện nhé";
  const heroHref = home.targetRoundId
    ? `/play/?round=${home.targetRoundId}`
    : "/rounds";
  const hasPlayed =
    home.resume !== null || Object.keys(progress.bestByRound).length > 0;
  const heroCta = home.allPassed ? "Chọn vòng" : hasPlayed ? "Học tiếp" : "Bắt đầu";
  const passRule = `Đạt ${PASS_SCORE}/${MAX_ROUND_SCORE} điểm để mở vòng tiếp theo`;

  return (
    <main className="mx-auto max-w-3xl px-4 pb-12 pt-5 sm:px-6 lg:max-w-5xl">
      {/* 1. Thanh trên: logo + Âm thanh (+ Phụ huynh ở desktop) */}
      <header className="mb-5 flex items-center justify-between gap-2">
        <h1 className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-lg font-black text-garden-deep min-[380px]:text-xl min-[420px]:text-2xl sm:text-3xl">
          <span aria-hidden>🌱</span> English Garden
        </h1>
        <div className="flex items-start gap-1.5 sm:gap-3">
          <SoundToggle showLabel />
          <div className="hidden flex-col items-center gap-1 lg:flex">
            <button
              type="button"
              onClick={openParents}
              aria-label="Dành cho phụ huynh"
              className="eg-press flex h-12 w-12 items-center justify-center rounded-full border-2 border-garden-line bg-white text-xl shadow-press-soft hover:bg-garden-mint"
            >
              <span aria-hidden>🛡️</span>
            </button>
            <span aria-hidden className="whitespace-nowrap text-xs font-bold text-garden-soil">
              Phụ huynh
            </span>
          </div>
        </div>
      </header>

      {/* 2. Thẻ chính: chào bé + nút chính */}
      <section
        aria-labelledby="hero-h"
        className="eg-card flex flex-col items-center gap-3 p-3 text-center lg:items-stretch lg:gap-5 lg:p-7 lg:text-left"
      >
        <div className="flex flex-col items-center gap-3 lg:flex-row lg:gap-6">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-4 border-garden-line bg-garden-mint lg:h-32 lg:w-32">
            <Mascot className="h-20 w-20 lg:h-24 lg:w-24" />
          </div>
          <div className="flex flex-col items-center gap-1 lg:items-start">
            <h2 id="hero-h" className="text-3xl font-black text-garden-ink lg:text-4xl">
              Chào bé!
            </h2>
            <p className="text-xl font-bold text-garden-soil">{heroLine}</p>
          </div>
        </div>

        <div className="w-full lg:hidden">
          <RoundDots nodes={home.nodes} />
          <p className="mt-2 text-sm font-bold text-garden-soil">{passRule}</p>
        </div>

        <Link
          href={heroHref}
          className={buttonClass(
            "primary",
            "lg",
            "w-full min-h-[96px] text-3xl max-[374px]:min-h-[104px] lg:min-h-[76px] lg:text-2xl"
          )}
        >
          <span aria-hidden>▶</span> {heroCta}
        </Link>

        {home.resume && (
          <div className="flex w-full items-center gap-3 px-1">
            <div
              className="h-3 flex-1 overflow-hidden rounded-full bg-garden-line"
              aria-hidden
            >
              <div
                className="h-full rounded-full bg-garden-grass"
                style={{
                  width: `${Math.round(
                    ((home.resume.questionNumber - 1) / home.resume.total) * 100
                  )}%`,
                }}
              />
            </div>
            <span className="text-base font-bold text-garden-soil">
              Câu {home.resume.questionNumber}/{home.resume.total}
            </span>
          </div>
        )}

        <Link
          href="/rounds"
          className="inline-flex min-h-[44px] items-center font-bold text-garden-deep underline underline-offset-4 lg:hidden"
        >
          Chọn vòng khác
        </Link>
      </section>

      {/* Phần dưới: thứ tự DOM = thứ tự hiển thị (WCAG 2.4.3):
          Vòng luyện (chỉ desktop) → lối vào → Chủ đề (chỉ desktop) → Phụ huynh. */}
      <div className="mt-6 flex flex-col gap-6 lg:gap-7">
        {/* 2b. Ôn tập hôm nay: section riêng ngay dưới thẻ chào (T-15) */}
        <ReviewTodayCard progress={progress} />

        {/* 3. Vòng luyện (chỉ desktop) */}
        <section
          aria-labelledby="path-h"
          className="eg-card hidden p-6 lg:block"
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 id="path-h" className="flex items-center gap-2 text-2xl font-black text-garden-ink">
                <span aria-hidden>🌺</span> Vòng luyện
              </h2>
              <p className="text-base font-bold text-garden-soil">{passRule}</p>
            </div>
            <Link
              href="/rounds"
              className="inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap font-bold text-garden-deep underline underline-offset-4"
            >
              Xem tất cả vòng <span aria-hidden>›</span>
            </Link>
          </div>
          <GardenPath nodes={home.nodes} />
        </section>

        {/* 4. Lối vào phụ: danh sách dọc (B) / lưới 2x2 "Luyện thêm" (A) */}
        <nav aria-label="Lối vào khác">
          <h2 className="sr-only text-2xl font-black text-garden-ink lg:not-sr-only lg:mb-3 lg:flex lg:items-center lg:gap-2 lg:px-1">
            <span aria-hidden>🌱</span> Luyện thêm
          </h2>
          <div className="grid gap-3 lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-2 lg:gap-4">
            <HomeTile
              href="/lessons/"
              icon="📖"
              iconClass="bg-garden-mint border-garden-grass"
              title="Bài học"
              sub="Xem từ, nghe và luyện tập"
            />
            <HomeTile
              href="/topics"
              icon="⚡"
              iconClass="bg-garden-cream border-garden-sun"
              title={
                <>
                  Luyện nhanh<span className="lg:hidden"> theo chủ đề</span>
                </>
              }
              sub="5 câu, không tính giờ"
            />
            <HomeTile
              href="/mock-exam/"
              icon="📝"
              iconClass="bg-garden-cream border-garden-petal"
              title="Đề thi thử"
              sub="Làm bài như thi thật"
            />
            <HomeTile
              href="/progress"
              icon="⭐"
              iconClass="bg-garden-sky border-garden-line"
              title="Tiến bộ"
              sub="Điểm và huy hiệu của bé"
            />
          </div>
        </nav>

        {/* 4b. Góc chơi (P-2, run 2026-12-02-game-corner): khối riêng ngoài nav
            "Lối vào khác" (nav giữ đúng 4 link); nhìn thấy ở cả hai bố cục.
            Desktop: ô chiếm một cột lưới 2 cột để không lớn hơn nút chính. */}
        <section aria-labelledby="games-h">
          <h2
            id="games-h"
            className="mb-3 flex items-center gap-2 px-1 text-xl font-black text-garden-ink lg:text-2xl"
          >
            <span aria-hidden>🎈</span> Góc chơi
          </h2>
          <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
            <HomeTile
              href="/games/"
              icon="🎮"
              iconClass="bg-garden-sky border-garden-grass"
              title="Vào Góc chơi"
              sub="Trò chơi nhanh 60 giây"
            />
          </div>
        </section>

        {/* 5. Chủ đề (chỉ desktop): 7 chip hiện đủ, không vuốt ngang */}
        <section aria-labelledby="topics-h" className="hidden lg:block">
          <div className="mb-3 px-1">
            <h2 id="topics-h" className="flex items-center gap-2 text-2xl font-black text-garden-ink">
              <span aria-hidden>🌿</span> Chủ đề
            </h2>
            <p className="text-base font-bold text-garden-soil">
              Chạm để luyện nhanh 5 câu
            </p>
          </div>
          <ul className="flex flex-wrap gap-3">
            {TOPICS.map((t) => (
              <li key={t}>
                <Link
                  href={`/play/?round=quick-${t}`}
                  aria-label={`Luyện nhanh chủ đề ${TOPIC_LABELS_VI[t]}`}
                  className="eg-press flex min-h-[44px] items-center gap-2 rounded-full border-2 border-garden-line bg-white px-4 py-2 shadow-press-soft hover:bg-garden-mint"
                >
                  <span aria-hidden className="text-xl">
                    {TOPIC_EMOJI[t]}
                  </span>
                  <span className="text-base font-black text-garden-ink">
                    {TOPIC_LABELS_EN[t]} / {TOPIC_LABELS_VI[t]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* 6. Phụ huynh (thu gọn) */}
        <details
          ref={parentRef}
          id="phu-huynh"
          className="group scroll-mt-4 rounded-[20px] border-2 border-garden-line bg-white/80"
        >
          <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 rounded-[20px] px-5 py-3 text-lg font-bold text-garden-soil [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-3">
              <span aria-hidden>🛡️</span> Dành cho phụ huynh
            </span>
            <span aria-hidden className="transition-transform group-open:rotate-180">
              ▾
            </span>
          </summary>
          <div className="border-t border-garden-line px-5 pb-5 pt-3 text-base text-garden-soil">
            <p>
              Mọi điểm số và tiến bộ chỉ lưu trên thiết bị này, không có tài khoản
              hay quảng cáo. Đây là sản phẩm luyện tập độc lập, không liên kết với
              IOE. Nội dung nên được người lớn xem trước khi dùng rộng rãi.
            </p>
            <p className="mt-2">
              Có thể xem điểm chi tiết hoặc xóa dữ liệu ở trang{" "}
              <Link href="/progress" className="inline-flex min-h-[44px] items-center font-bold text-garden-deep underline">
                Tiến bộ
              </Link>
              .
            </p>
          </div>
        </details>
      </div>
    </main>
  );
}

// Một kiểu thẻ lối vào cho cả hai bố cục: hàng có mũi tên ở mobile,
// ô lớn trong lưới 2x2 ở desktop.
function HomeTile({
  href,
  icon,
  iconClass,
  title,
  sub,
}: {
  href: string;
  icon: string;
  iconClass: string;
  title: ReactNode;
  sub: string;
}) {
  return (
    <Link
      href={href}
      className="eg-press flex min-h-[64px] items-center gap-1.5 rounded-3xl border-2 border-garden-line bg-white px-2.5 py-2 shadow-press-soft min-[400px]:gap-3 min-[400px]:px-4 hover:bg-garden-mint lg:min-h-[96px] lg:gap-4 lg:p-5"
    >
      <span
        aria-hidden
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-xl min-[400px]:h-12 min-[400px]:w-12 min-[400px]:text-2xl lg:h-16 lg:w-16 lg:text-3xl ${iconClass}`}
      >
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="text-base font-black leading-tight text-garden-ink min-[440px]:text-lg lg:text-2xl">
          {title}
        </h3>
        <span className="text-sm font-bold leading-snug text-garden-soil lg:text-base">{sub}</span>
      </div>
      <span aria-hidden className="text-2xl font-bold text-garden-soil min-[400px]:text-3xl lg:hidden">
        ›
      </span>
    </Link>
  );
}
