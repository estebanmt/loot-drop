"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import type { RegenerationJob } from "@/lib/admin/regeneration-queue";

/** How often the page re-renders while later days are being regenerated. */
const POLL_MS = 4000;

const range = (j: RegenerationJob) => `${j.mode[0].toUpperCase()}${j.mode.slice(1)} ${j.from.slice(5)} … ${j.to.slice(5)}`;

/**
 * The background regenerations of this server instance (`regeneration-queue.ts`): while one is queued or running
 * the page refreshes itself every few seconds, so the later days show their new candidates without F5.
 */
export function RegenerationBanner({ jobs }: { jobs: RegenerationJob[] }) {
  const router = useRouter();
  const busy = jobs.some((j) => j.state === "queued" || j.state === "running");

  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [busy, router]);

  if (!jobs.length) return null;
  return (
    <ul className="space-y-1" data-testid="regeneration" data-busy={busy}>
      {jobs.map((j) => (
        <li
          key={j.id}
          role={j.state === "failed" ? "alert" : "status"}
          className={`rounded-md border px-3 py-2 ${
            j.state === "failed"
              ? "border-red-500/60 bg-red-950/60 text-red-100"
              : j.state === "done"
                ? "border-emerald-500/50 bg-emerald-950/50 text-emerald-100"
                : "border-sky-500/50 bg-sky-950/50 text-sky-100"
          }`}
        >
          {j.state === "queued" && <>⏳ Waiting to regenerate {range(j)} (another regeneration of this mode runs first)…</>}
          {j.state === "running" && <>⏳ Regenerating {range(j)} in the background (several seconds a day); the page updates when it&apos;s done.</>}
          {j.state === "done" && (
            <>
              ✓ Regenerated {range(j)}: {j.days} {j.days === 1 ? "day" : "days"} got new candidates.
            </>
          )}
          {j.state === "failed" && (
            <>
              ✖ Regenerating {range(j)} failed: {j.error}. Run <code>npm run puzzles:generate</code> or let the cron top
              it up.
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
