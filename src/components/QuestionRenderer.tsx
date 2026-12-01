"use client";
import type { Answer, Question } from "@/types";
import { ChoiceRenderer } from "./renderers/ChoiceRenderer";
import { PictureChoiceRenderer } from "./renderers/PictureChoiceRenderer";
import { FillRenderer } from "./renderers/FillRenderer";
import { ListeningRenderer } from "./renderers/ListeningRenderer";
import { MatchingRenderer } from "./renderers/MatchingRenderer";
import { SpellFillRenderer } from "./renderers/SpellFillRenderer";
import { OddOneOutRenderer } from "./renderers/OddOneOutRenderer";
import { UnscrambleRenderer } from "./renderers/UnscrambleRenderer";
import { SentenceBuilderRenderer } from "./renderers/SentenceBuilderRenderer";
import { ListenSpellRenderer } from "./renderers/ListenSpellRenderer";

interface QuestionRendererProps {
  question: Question;
  draft: Answer | undefined;
  onDraftChange: (answer: Answer) => void;
  locked: boolean;
  correct?: boolean;
  audioFallback: boolean;
  onUseFallback: () => void;
  /** Chỉ sentence-builder: gọi khi đã thêm thẻ cuối (xem SentenceBuilderRenderer). */
  onSentenceComplete?: () => boolean;
}

export function QuestionRenderer({
  question,
  draft,
  onDraftChange,
  locked,
  correct,
  audioFallback,
  onUseFallback,
  onSentenceComplete,
}: QuestionRendererProps) {
  switch (question.kind) {
    case "choice":
      return (
        <ChoiceRenderer
          question={question}
          draft={draft}
          onDraftChange={onDraftChange}
          locked={locked}
          correct={correct}
        />
      );
    case "picture-choice":
      return (
        <PictureChoiceRenderer
          question={question}
          draft={draft}
          onDraftChange={onDraftChange}
          locked={locked}
          correct={correct}
        />
      );
    case "fill":
      return (
        <FillRenderer
          question={question}
          draft={draft}
          onDraftChange={onDraftChange}
          locked={locked}
          correct={correct}
        />
      );
    case "matching":
      return (
        <MatchingRenderer
          question={question}
          draft={draft}
          onDraftChange={onDraftChange}
          locked={locked}
          correct={correct}
        />
      );
    case "listening-choice":
      return (
        <ListeningRenderer
          question={question}
          draft={draft}
          onDraftChange={onDraftChange}
          locked={locked}
          correct={correct}
          audioFallback={audioFallback}
          onUseFallback={onUseFallback}
        />
      );
    case "spell-fill":
      return (
        <SpellFillRenderer
          question={question}
          draft={draft}
          onDraftChange={onDraftChange}
          locked={locked}
          correct={correct}
        />
      );
    case "unscramble":
      return (
        <UnscrambleRenderer
          question={question}
          draft={draft}
          onDraftChange={onDraftChange}
          locked={locked}
          correct={correct}
        />
      );
    case "odd-one-out":
      return (
        <OddOneOutRenderer
          question={question}
          draft={draft}
          onDraftChange={onDraftChange}
          locked={locked}
          correct={correct}
        />
      );
    case "sentence-builder":
      return (
        <SentenceBuilderRenderer
          question={question}
          draft={draft}
          onDraftChange={onDraftChange}
          locked={locked}
          correct={correct}
          onComplete={onSentenceComplete}
        />
      );
    case "listen-spell":
      return (
        <ListenSpellRenderer
          question={question}
          draft={draft}
          onDraftChange={onDraftChange}
          locked={locked}
          correct={correct}
          audioFallback={audioFallback}
          onUseFallback={onUseFallback}
        />
      );
    default: {
      const _exhaustive: never = question;
      void _exhaustive;
      return null;
    }
  }
}
