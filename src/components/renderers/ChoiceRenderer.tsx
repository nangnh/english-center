"use client";
import { useMemo } from "react";
import type { ChoiceQuestion } from "@/types";
import { stableShuffle } from "@/lib/shuffle";
import type { RendererProps } from "./types";
import {
  LetterBadge,
  OPTION_LETTERS,
  ResultBadge,
  optionTone,
  textTileClass,
} from "./optionStyles";

export function ChoiceRenderer({
  question,
  draft,
  onDraftChange,
  locked,
}: RendererProps<ChoiceQuestion>) {
  const options = useMemo(
    () => stableShuffle(question.options, question.id),
    [question.options, question.id]
  );
  const selected = draft?.kind === "choice" ? draft.optionId : undefined;

  return (
    <div>
      {/* Câu hỏi tiếng Anh (questionEn) hiển thị trên thẻ đề bài ở PlayClient. */}
      <ul className="eg-options grid gap-4 sm:grid-cols-2" role="list" aria-label={question.questionEn}>
        {options.map((o, i) => {
          const tone = optionTone(locked, selected === o.id, o.id === question.correctOptionId);
          return (
            <li key={o.id}>
              <button
                type="button"
                disabled={locked}
                aria-pressed={selected === o.id}
                onClick={() => onDraftChange({ kind: "choice", optionId: o.id })}
                className={textTileClass(tone)}
                lang="en"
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

/** Giữ API cũ cho nơi khác còn import (class ô đáp án dạng chữ). */
export function optionClass(
  locked: boolean,
  selected: boolean,
  correct: boolean
): string {
  return textTileClass(optionTone(locked, selected, correct));
}
