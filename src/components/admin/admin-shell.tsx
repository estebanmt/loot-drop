import Link from "next/link";
import type { ReactNode } from "react";

import { logoutAction } from "@/app/admin/actions";
import { pendingReportCount } from "@/lib/admin/service";

import { FlashProvider } from "./flash";

const TABS = [
  { id: "puzzles", href: "/admin", label: "Puzzles" },
  { id: "reports", href: "/admin/reports", label: "Reports" },
  { id: "tuning", href: "/admin/tuning", label: "Tuning" },
] as const;

/** Header and tabs of every admin page (signed in). */
export async function AdminShell({ active, children }: { active: (typeof TABS)[number]["id"]; children: ReactNode }) {
  const pending = await pendingReportCount();
  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-5 text-sm text-zinc-100">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <Link href="/" className="text-lg font-semibold">
            Loot Drop
          </Link>
          <span className="text-zinc-400">admin</span>
        </div>
        <form action={logoutAction}>
          <button type="submit" className="text-zinc-400 underline-offset-4 hover:text-zinc-100 hover:underline">
            Log out
          </button>
        </form>
      </header>
      <nav className="flex gap-1 border-b border-zinc-700" aria-label="Admin">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            aria-current={t.id === active ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 ${t.id === active ? "border-amber-400 text-zinc-100" : "border-transparent text-zinc-400 hover:text-zinc-100"}`}
          >
            {t.label}
            {t.id === "reports" && pending > 0 && (
              <span className="ml-1.5 rounded-full bg-amber-400 px-1.5 text-xs font-semibold text-zinc-950">{pending}</span>
            )}
          </Link>
        ))}
      </nav>
      <FlashProvider>{children}</FlashProvider>
    </div>
  );
}
