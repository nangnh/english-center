"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { SoundsClient } from "@/components/phonics/SoundsClient";

function UnitParamBridge() {
  const searchParams = useSearchParams();
  return <SoundsClient unitParam={searchParams.get("unit") ?? ""} />;
}

export default function SoundsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl px-4 py-8" aria-live="polite">
          <p>Đang tải luyện âm…</p>
        </main>
      }
    >
      <UnitParamBridge />
    </Suspense>
  );
}
