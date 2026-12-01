"use client";
import { Fragment } from "react";
import type { ListenSpellQuestion } from "@/types";
import { AudioButton } from "@/components/AudioButton";
import { replayText } from "@/lib/keyword";
import { findTargetIndex, splitSentence } from "@/lib/listenSpell";

interface ListenSpellResultProps {
  question: ListenSpellQuestion;
}

// Kết quả "Nghe rồi ghép chữ" (phương án thiết kế B, sentence-result).
// CHỈ render sau khi câu đã chấm xong (đúng, hoặc sai lần 2); PlayClient quyết
// định lúc hiện. Hiện dòng câu đã mở (nghe-câu: mọi từ của câu nguồn; nghe-từ:
// một viên từ đích), tranh gợi ý và nút "Nghe lại". Âm thanh chỉ qua
// AudioButton (playText, MG-01).
export function ListenSpellResult({ question }: ListenSpellResultProps) {
  const replay = replayText(question);

  let words: string[];
  let end = "";
  let target: number;
  if (question.variant === "sentence") {
    const split = splitSentence(question.speechTextEn);
    words = split.words;
    end = split.endPunctuation;
    target = findTargetIndex(words, question.answerEn);
  } else {
    words = [question.answerEn];
    target = 0;
  }

  return (
    <div className="eg-ls-result mb-4 flex flex-col items-center gap-4">
      <p
        className="eg-ls-result-line flex flex-wrap items-center justify-center gap-2"
        lang="en"
      >
        {/* Khoảng trắng " " giữa các viên: trong flex nó không hiện ra (giữ nguyên
            giao diện) nhưng giúp textContent/trình đọc màn hình tách từng từ. */}
        {words.map((w, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            {i === target ? (
              <span
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full border-b-4 border-garden-deep bg-garden-grass px-5 text-2xl font-black text-white sm:text-3xl"
              >
                {w}
                <span aria-hidden="true" className="text-xl leading-none">✓</span>
              </span>
            ) : (
              <span
                className="inline-flex min-h-[48px] items-center rounded-full bg-white px-5 text-2xl font-black text-garden-ink shadow-press-soft sm:text-3xl"
              >
                {w}
              </span>
            )}
          </Fragment>
        ))}
        {end && (
          <span aria-hidden="true" className="self-end text-3xl font-black leading-none text-garden-ink">
            {end}
          </span>
        )}
      </p>

      <div className="eg-ls-result-card flex w-full flex-col items-center gap-4 rounded-3xl border-2 border-garden-line bg-white px-4 py-5">
        <div className="flex h-32 w-40 items-center justify-center rounded-3xl bg-garden-mint/60 p-3 sm:h-40 sm:w-48">
          {/* SVG tĩnh trong /public; dùng img để tránh tối ưu hóa SVG. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={question.hintAsset}
            alt={question.hintAlt}
            lang="en"
            width={160}
            height={160}
            className="h-full w-full object-contain"
          />
        </div>
        {replay && (
          <AudioButton key={`ls-replay-${question.id}`} text={replay} label="Nghe lại" />
        )}
      </div>
    </div>
  );
}
