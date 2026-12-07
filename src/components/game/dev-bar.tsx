"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { GameMode } from "@/config/game";
import type { Dictionary } from "@/i18n";
import { api } from "@/lib/plays/api";
import { browserStore, forgetRun, getPlayerId, notifyStorage } from "@/lib/plays/storage";
import type { Locale } from "@/lib/site";

import { DevForceReveal } from "./dev-force-reveal";

/**
 * Dev only (spec §11): play another day's puzzle (`?date=`), reset this day's run, and force the reveal of every
 * room to a tier or failure (step 15). The server refuses the first two outside `npm run dev`; the page only
 * renders this bar there.
 */
export function DevBar({ date, today, modes, dict, locale }: { date: string; today: string; modes: readonly GameMode[]; dict: Dictionary; locale: Locale }) {
  const router = useRouter();
  const [value, setValue] = useState(date);
  const [message, setMessage] = useState("");
  const go = (next: string) => router.push(next === today ? "?" : `?date=${next}`);
  const reset = async () => {
    const store = browserStore();
    const playerId = getPlayerId(store);
    for (const mode of modes) {
      await api.resetRun(playerId, mode, date).catch(() => null);
      forgetRun(store, date, mode);
    }
    notifyStorage();
    setMessage(dict.dev.resetDone);
    window.location.reload();
  };
  return (
    <div className="flex flex-wrap items-center gap-2 border-y border-dashed border-amber-600/60 bg-amber-950/30 px-3 py-2 text-xs" data-testid="dev-bar">
      <strong className="text-amber-400">{dict.dev.label}</strong>
      <label className="flex items-center gap-1">
        {dict.dev.date}
        <input type="date" value={value} onChange={(e) => setValue(e.target.value)} className="rounded border bg-transparent px-1" />
      </label>
      <button type="button" onClick={() => go(value)} className="rounded border px-2 py-0.5">
        {dict.dev.go}
      </button>
      <button type="button" onClick={() => go(today)} className="rounded border px-2 py-0.5">
        {dict.dev.today}
      </button>
      <button type="button" onClick={reset} className="rounded border border-amber-600 px-2 py-0.5" data-testid="dev-reset">
        {dict.dev.reset}
      </button>
      <DevForceReveal dict={dict} locale={locale} />
      <span className="text-muted-foreground">{message || date}</span>
    </div>
  );
}
