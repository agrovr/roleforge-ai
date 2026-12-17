"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function RefreshStatus() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button type="button" disabled={pending} aria-live="polite"
      onClick={() => startTransition(() => router.refresh())}>
      {pending ? "Checking…" : "Check again"}
    </button>
  );
}
