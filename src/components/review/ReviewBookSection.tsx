"use client";
import { LESSONS, getQuestion } from "@/data";
import {
  BOOK_EMPTY,
  BOOK_HEADING,
  SENTENCE_GROUP,
  letterText,
  waitingText,
  wordWrongText,
} from "@/lib/review/labels";
import { weakWords, type WeakWord } from "@/lib/review/weakWords";
import type { ReviewStore } from "@/types/review";

function itemText(w: WeakWord): string {
  return wordWrongText(w.type === "letter" ? letterText(w.text.toUpperCase()) : w.text, w.wrongCount);
}

/** Sổ ôn tập cho phụ huynh (REQ-9): chỉ đếm và liệt kê từ; không tiến độ từng từ, không xóa từng mục. */
export function ReviewBookSection({ store }: { store: ReviewStore }) {
  const words = weakWords(store.entries, getQuestion, LESSONS);
  const waiting = Object.keys(store.entries).filter((id) => getQuestion(id)).length;
  const plain = words.filter((w) => w.type !== "sentence");
  const sentences = words.filter((w) => w.type === "sentence");
  return (
    <section aria-labelledby="book-h" className="mt-6">
      <h2 id="book-h" className="text-2xl font-black">
        {BOOK_HEADING}
      </h2>
      <div className="eg-card mt-3 p-4">
        <p className="text-lg font-bold">{waitingText(waiting)}</p>
        {words.length === 0 ? (
          <p className="mt-2 text-base">{BOOK_EMPTY}</p>
        ) : (
          <>
            {plain.length > 0 && (
              <ul className="mt-3 space-y-1 text-base">
                {plain.map((w) => (
                  <li key={`${w.type}:${w.text}`} className="break-words">
                    {w.type === "letter" ? (
                      itemText(w)
                    ) : (
                      <>
                        <span lang="en" className="font-bold">
                          {w.text}
                        </span>
                        {` · ${w.wrongCount} lần sai`}
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {sentences.length > 0 && (
              <div className="mt-3">
                <h3 className="text-base font-black">{SENTENCE_GROUP}</h3>
                <ul className="mt-1 space-y-1 text-base">
                  {sentences.map((w) => (
                    <li key={w.text} className="break-words">
                      <span lang="en" className="font-bold">
                        {w.text}
                      </span>
                      {` · ${w.wrongCount} lần sai`}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
