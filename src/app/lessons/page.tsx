"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { LessonsClient } from "@/components/LessonsClient";

function UnitParamBridge() {
  const searchParams = useSearchParams();
  return <LessonsClient unitParam={searchParams.get("unit") ?? ""} />;
}

export default function LessonsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl px-4 py-8" aria-live="polite">
          <p>Đang tải bài học…</p>
        </main>
      }
    >
      <UnitParamBridge />
    </Suspense>
  );
}
