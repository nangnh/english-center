"use client";
import Link from "next/link";
import { useRef } from "react";
import { Mascot } from "@/components/Mascot";
import { SoundToggle } from "@/components/SoundToggle";
import { GardenPath } from "@/components/GardenPath";
import { buttonClass } from "@/components/ui/Button";
import { useProgress } from "@/components/useProgress";
import { TOPIC_EMOJI, TOPIC_LABELS_EN } from "@/components/topicMeta";
import { ROUNDS } from "@/data";
import { computeHomeState } from "@/lib/home";
import { MAX_ROUND_SCORE, PASS_SCORE } from "@/lib/engine";
import { TOPICS, TOPIC_LABELS_VI } from "@/types";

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

  return (
    <main className="mx-auto max-w-3xl px-4 pb-12 pt-5 sm:px-6">
      {/* 1. Thanh trên: logo + Âm thanh + Phụ huynh */}
      <header className="mb-5 flex items-center justify-between gap-2">
        <h1 className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-lg font-black text-garden-deep min-[380px]:text-xl min-[420px]:text-2xl sm:text-3xl">
          <span aria-hidden>🌱</span> English Garden
        </h1>
        <div className="flex items-start gap-1.5 sm:gap-3">
          <SoundToggle showLabel />
          <div className="flex flex-col items-center gap-1">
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

      {/* 2. Hero "Học tiếp" */}
      <section
        aria-labelledby="hero-h"
        className="eg-card flex flex-col items-center gap-5 p-6 sm:flex-row sm:p-7"
      >
        <div className="flex h-32 w-32 shrink-0 items-center justify-center rounded-full border-4 border-garden-line bg-garden-mint sm:h-36 sm:w-36">
          <Mascot className="h-24 w-24 sm:h-28 sm:w-28" />
        </div>
        <div className="flex w-full flex-col items-center gap-2 text-center sm:items-start sm:text-left">
          <h2 id="hero-h" className="text-3xl font-black text-garden-ink">
            Chào bé!
          </h2>
          <p className="text-xl font-bold text-garden-soil">{heroLine}</p>
          <Link
            href={heroHref}
            className={buttonClass("primary", "lg", "mt-2 w-full text-2xl")}
          >
            <span aria-hidden>▶</span> {heroCta}
          </Link>
          {home.resume && (
            <div className="mt-1 flex w-full items-center gap-3">
              <div
                className="h-3 w-36 overflow-hidden rounded-full bg-garden-line"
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
        </div>
      </section>

      {/* 3. Lộ trình 8 vòng */}
      <section
        aria-labelledby="path-h"
        className="mt-6 rounded-card border-2 border-garden-line bg-[#eaf5ec] p-5 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 id="path-h" className="flex items-center gap-2 text-2xl font-black text-garden-ink">
            <span aria-hidden>🌺</span> Vòng luyện
          </h2>
          <span className="rounded-full border border-garden-line bg-white px-3 py-1 text-sm font-bold text-garden-soil">
            Đạt {PASS_SCORE}/{MAX_ROUND_SCORE} điểm để mở vòng tiếp theo
          </span>
        </div>
        <GardenPath nodes={home.nodes} />
        <div className="mt-2 text-center">
          <Link
            href="/rounds"
            className="inline-flex min-h-[44px] items-center font-bold text-garden-deep underline underline-offset-4"
          >
            Xem tất cả vòng
          </Link>
        </div>
      </section>

      {/* 4. Hai ô phụ */}
      <nav aria-label="Lối vào khác" className="mt-6 grid gap-4 sm:grid-cols-2">
        <HomeTile
          href="/lessons/"
          icon="📖"
          iconClass="bg-[#f0fff4] border-garden-grass"
          title="Bài học"
          sub="Xem từ, nghe và luyện tập"
        />
        <HomeTile
          href="/mock-exam/"
          icon="📝"
          iconClass="bg-[#faf5ff] border-[#d6bcfa]"
          title="Đề thi thử"
          sub="Làm bài như thi thật"
        />
        <HomeTile
          href="/topics"
          icon="⚡"
          iconClass="bg-[#fefcbf] border-garden-sun"
          title="Luyện nhanh"
          sub="5 câu, không tính giờ"
        />
        <HomeTile
          href="/progress"
          icon="⭐"
          iconClass="bg-[#ebf8ff] border-[#90cdf4]"
          title="Tiến bộ"
          sub="Điểm và huy hiệu của bé"
        />
      </nav>

      {/* 5. Chủ đề */}
      <section aria-labelledby="topics-h" className="mt-7">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 px-1">
          <h2 id="topics-h" className="flex items-center gap-2 text-xl font-black text-garden-ink">
            <span aria-hidden>🌿</span> Chủ đề
          </h2>
          <span className="text-sm font-bold text-garden-soil">
            Chạm để luyện nhanh 5 câu
          </span>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TOPICS.map((t) => (
            <li key={t}>
              <Link
                href={`/play/?round=quick-${t}`}
                aria-label={`Luyện nhanh chủ đề ${TOPIC_LABELS_VI[t]}`}
                className="eg-press flex min-h-[72px] items-center gap-3 rounded-2xl border-2 border-garden-line bg-white px-3 py-2.5 shadow-press-soft hover:bg-garden-mint"
              >
                <span aria-hidden className="text-2xl">
                  {TOPIC_EMOJI[t]}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-base font-black leading-tight text-garden-ink">
                    {TOPIC_LABELS_EN[t]}
                  </span>
                  <span className="text-xs font-bold text-garden-soil">
                    {TOPIC_LABELS_VI[t]}
                  </span>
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
        className="group mt-8 scroll-mt-4 rounded-[20px] border-2 border-garden-line bg-white/80"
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
    </main>
  );
}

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
  title: string;
  sub: string;
}) {
  return (
    <Link
      href={href}
      className="eg-press flex min-h-[96px] items-center gap-4 rounded-3xl border-2 border-garden-line bg-white p-5 shadow-press-soft hover:bg-garden-mint"
    >
      <span
        aria-hidden
        className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 text-3xl ${iconClass}`}
      >
        {icon}
      </span>
      <div className="flex flex-col">
        <h3 className="text-2xl font-black text-garden-ink">{title}</h3>
        <span className="text-base font-bold text-garden-soil">{sub}</span>
      </div>
    </Link>
  );
}
