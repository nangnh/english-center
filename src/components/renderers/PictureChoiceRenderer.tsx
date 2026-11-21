"use client";
import { useMemo } from "react";
import type { PictureChoiceQuestion } from "@/types";
import { stableShuffle } from "@/lib/shuffle";
import type { RendererProps } from "./types";
import {
  LetterBadge,
  OPTION_LETTERS,
  ResultBadge,
  optionTone,
  pictureTileClass,
} from "./optionStyles";

export function PictureChoiceRenderer({
  question,
  draft,
  onDraftChange,
  locked,
}: RendererProps<PictureChoiceQuestion>) {
  const options = useMemo(
    () => stableShuffle(question.options, question.id),
    [question.options, question.id]
  );
  const selected =
    draft?.kind === "picture-choice" ? draft.optionId : undefined;

  return (
    <div>
      {/* Câu hỏi tiếng Anh (questionEn) hiển thị trên thẻ đề bài ở PlayClient. */}
      <ul
        className="grid grid-cols-3 gap-3 pt-2 sm:gap-5"
        role="list"
        aria-label={question.questionEn}
      >
        {options.map((o, i) => {
          const tone = optionTone(locked, selected === o.id, o.id === question.correctOptionId);
          return (
            <li key={o.id}>
              <button
                type="button"
                disabled={locked}
                aria-pressed={selected === o.id}
                aria-label={o.alt}
                onClick={() =>
                  onDraftChange({ kind: "picture-choice", optionId: o.id })
                }
                className={pictureTileClass(tone)}
              >
                <LetterBadge letter={OPTION_LETTERS[i]} tone={tone} placement="corner" />
                {/* SVG tĩnh trong /public; dùng img để tránh tối ưu hóa SVG. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={o.asset}
                  alt={o.alt}
                  width={160}
                  height={160}
                  className="h-full max-h-40 w-full max-w-40 object-contain"
                />
                <ResultBadge tone={tone} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
