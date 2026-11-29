"use client";
import { useMemo } from "react";
import type { ListeningChoiceQuestion } from "@/types";
import { stableShuffle } from "@/lib/shuffle";
import { AudioButton } from "@/components/AudioButton";
import { enLang } from "@/lib/keyword";
import type { RendererProps } from "./types";
import {
  LetterBadge,
  OPTION_LETTERS,
  ResultBadge,
  optionTone,
  textTileClass,
} from "./optionStyles";

interface ListeningProps extends RendererProps<ListeningChoiceQuestion> {
  onUseFallback: () => void;
}

export function ListeningRenderer({
  question,
  draft,
  onDraftChange,
  locked,
  audioFallback,
  onUseFallback,
}: ListeningProps) {
  const options = useMemo(
    () => stableShuffle(question.options, question.id),
    [question.options, question.id]
  );
  const selected =
    draft?.kind === "listening-choice" ? draft.optionId : undefined;

  return (
    <div>
      {audioFallback ? (
        // Chế độ đọc thay thế: hiện đề đọc, KHÔNG phải bài nghe.
        <div className="mb-4 rounded-3xl border-2 border-garden-line bg-garden-mint p-4">
          <p className="text-base font-bold" lang={enLang(question.readingFallback.promptEn)}>
            {question.readingFallback.promptEn ?? question.readingFallback.promptVi}
          </p>
          <p
            className="mt-1 text-3xl font-black text-garden-deep"
            lang={enLang(question.readingFallback.questionEn)}
          >
            {question.readingFallback.questionEn}
          </p>
          <p className="mt-1 text-sm font-semibold text-garden-soil">
            (Đây là bài đọc thay thế, không phải bài nghe.)
          </p>
        </div>
      ) : (
        // Chế độ nghe: KHÔNG hiển thị transcript làm lộ đáp án.
        <div className="mb-5 flex flex-wrap items-center gap-4 rounded-3xl bg-garden-mint p-4">
          <AudioButton
            text={question.speechTextEn}
            onUnavailable={onUseFallback}
            variant="round"
          />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
            {question.questionEn && (
              <p className="text-xl font-black text-garden-deep" lang={enLang(question.questionEn)}>
                {question.questionEn}
              </p>
            )}
            <p className="text-lg font-extrabold text-garden-ink">
              Bấm Nghe, có thể nghe nhiều lần.
            </p>
            {!locked && (
              <button
                type="button"
                onClick={onUseFallback}
                className="min-h-[44px] text-left text-base font-bold text-garden-deep underline underline-offset-4"
              >
                Không nghe được? Dùng bài đọc thay thế
              </button>
            )}
          </div>
        </div>
      )}

      <p
        className="mb-3 text-lg font-bold text-garden-soil"
        lang={question.lessonId || question.promptEn ? "en" : undefined}
      >
        {question.lessonId || question.promptEn
          ? "Choose the right answer:"
          : "Chọn nghĩa tiếng Việt đúng:"}
      </p>
      <ul className="grid gap-4 sm:grid-cols-2" role="list">
        {options.map((o, i) => {
          const tone = optionTone(locked, selected === o.id, o.id === question.correctOptionId);
          return (
            <li key={o.id}>
              <button
                type="button"
                disabled={locked}
                aria-pressed={selected === o.id}
                onClick={() =>
                  onDraftChange({ kind: "listening-choice", optionId: o.id })
                }
                className={textTileClass(tone)}
              >
                <LetterBadge letter={OPTION_LETTERS[i]} tone={tone} placement="inside" />
                {o.textEn}
                <ResultBadge tone={tone} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
