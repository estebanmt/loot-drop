"use client";

import { useEffect, useRef, useState } from "react";

import { GAME_MODES, type GameMode } from "@/config/game";
import { format, type Dictionary } from "@/i18n";
import { tierLabel } from "@/lib/items/names";
import { browserStore, loadHistory, STORAGE_EVENT } from "@/lib/plays/storage";
import { TIERS } from "@/lib/rarity/tiers";
import type { Locale } from "@/lib/site";
import { computeStats, type ModeStats } from "@/lib/stats/stats";

import { TIER_TEXT } from "./tier-style";

/** Stats per mode, from the browser's history (spec §9). */
export function StatsButton({ today, locale, dict, initialMode = "normal" }: { today: string; locale: Locale; dict: Dictionary; initialMode?: GameMode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [stats, setStats] = useState<Record<GameMode, ModeStats> | null>(null);

  useEffect(() => {
    const load = () => {
      const store = browserStore();
      setStats(Object.fromEntries(GAME_MODES.map((m) => [m, computeStats(loadHistory(store, m), today)])) as Record<GameMode, ModeStats>);
    };
    load();
    window.addEventListener(STORAGE_EVENT, load);
    return () => window.removeEventListener(STORAGE_EVENT, load);
  }, [today]);

  const s = stats?.[mode];
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className="rounded-md border px-3 py-1.5 text-sm" data-testid="stats-button">
        {dict.home.stats}
      </button>
      <dialog
        ref={dialog}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-lg border bg-background p-5 text-foreground backdrop:bg-black/60"
        data-testid="stats-modal"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="font-semibold">{format(dict.stats.title, { mode: dict.common[mode] })}</h2>
          <button type="button" onClick={() => dialog.current?.close()} className="text-sm text-muted-foreground">
            {dict.common.close}
          </button>
        </div>
        <div className="mb-4 flex gap-1">
          {GAME_MODES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              aria-pressed={m === mode}
              className={`rounded px-3 py-1 text-sm ${m === mode ? "bg-foreground text-background" : "border"}`}
            >
              {dict.common[m]}
            </button>
          ))}
        </div>
        {!s || s.played === 0 ? (
          <p className="text-sm text-muted-foreground">{dict.stats.none}</p>
        ) : (
          <div className="space-y-4 text-sm">
            <dl className="grid grid-cols-3 gap-3 text-center">
              {(
                [
                  [dict.stats.played, s.played],
                  [dict.stats.winRate, s.winRate],
                  [dict.stats.wins, s.wins],
                  [dict.stats.currentStreak, s.currentStreak],
                  [dict.stats.bestStreak, s.bestStreak],
                  [dict.stats.bestGs, s.bestGs],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                </div>
              ))}
            </dl>
            <div>
              <h3 className="mb-1 text-xs text-muted-foreground">{dict.stats.tiers}</h3>
              <ul className="space-y-0.5">
                {TIERS.map((t) => (
                  <li key={t} className="flex justify-between">
                    <span className={TIER_TEXT[t]}>{tierLabel(t, locale)}</span>
                    <span className="tabular-nums">{s.tierCounts[t]}</span>
                  </li>
                ))}
                <li className="flex justify-between text-muted-foreground">
                  <span>{dict.stats.empty}</span>
                  <span className="tabular-nums">{s.emptySlots}</span>
                </li>
              </ul>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
