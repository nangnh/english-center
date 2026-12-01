import type { LessonWord } from "@/types";
import { AudioButton } from "@/components/AudioButton";

export function WordCard({ word }: { word: LessonWord }) {
  return (
    <div className="eg-card flex flex-col items-center gap-4 p-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={word.asset}
        alt={word.alt}
        className="h-56 w-full max-w-xs rounded-3xl bg-garden-mint object-contain p-3 sm:h-64"
      />
      <p lang="en" className="text-4xl font-black text-garden-ink sm:text-5xl">{word.en}</p>
      <AudioButton text={word.en} variant="round" label="Listen" labelLang="en" />
    </div>
  );
}
