"use client";

import { useEffect } from "react";

/**
 * An admin page or action failed (PLAN.md step 26): usually the database (a slow or dropped Neon connection). Says so
 * plainly, with the error's digest to find it in the server log; nothing about the error itself reaches the page.
 * In English, like the rest of the admin pages.
 */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  return (
    <div className="mx-auto w-full max-w-5xl space-y-3 px-4 py-8 text-sm text-zinc-100" data-testid="admin-error">
      <h1 className="text-lg font-semibold">The admin page hit an error</h1>
      <p className="text-zinc-300">
        Nothing was changed unless the page says so after a retry. If the database was slow to answer, trying again usually works.
      </p>
      {digest && <p className="text-zinc-400">Error reference (search the server log for it): <code>{digest}</code></p>}
      <div className="flex gap-3">
        <button type="button" onClick={() => retry()} className="rounded-md bg-amber-400 px-3 py-1.5 font-medium text-zinc-900">
          Try again
        </button>
        <a href="/admin" className="rounded-md border border-zinc-600 px-3 py-1.5">
          Back to puzzles
        </a>
      </div>
    </div>
  );
}
