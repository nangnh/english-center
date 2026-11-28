import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { TOPIC_EMOJI, TOPIC_LABELS_EN } from "@/components/topicMeta";
import { TOPICS, TOPIC_LABELS_VI } from "@/types";
import { getQuestionsByTopic } from "@/data";

export default function TopicsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 pb-12 pt-5 sm:px-6">
      <PageHeader
        title="Luyện nhanh"
        icon="⚡"
        subtitle="Chọn một chủ đề để làm 5 câu. Không giới hạn thời gian, không ảnh hưởng việc mở khóa vòng."
      />

      <ul className="grid gap-4 sm:grid-cols-2">
        {TOPICS.filter((t) => t !== "lessons").map((topic) => {
          const count = getQuestionsByTopic(topic).length;
          return (
            <li key={topic}>
              <Link
                href={`/play/?round=quick-${topic}`}
                className="eg-press flex min-h-[96px] items-center gap-4 rounded-3xl border-2 border-garden-line bg-white p-5 shadow-press-soft hover:bg-garden-mint"
                aria-label={`Luyện nhanh chủ đề ${TOPIC_LABELS_VI[topic]}, ${count} câu`}
              >
                <span
                  aria-hidden
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-garden-mint text-4xl"
                >
                  {TOPIC_EMOJI[topic]}
                </span>
                <span className="flex flex-col">
                  <span className="text-xl font-black text-garden-ink">
                    {TOPIC_LABELS_EN[topic]}
                  </span>
                  <span className="text-base font-bold text-garden-soil">
                    {TOPIC_LABELS_VI[topic]} · {count} câu để chọn
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
