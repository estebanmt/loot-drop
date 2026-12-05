"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { GAME_MODES, type GameMode } from "@/config/game";
import { format, type Dictionary } from "@/i18n";
import { browserStore, loadCachedRun, STORAGE_EVENT } from "@/lib/plays/storage";
import type { RunView } from "@/lib/runs/views";

/** The two mode buttons, each with today's result or "continue" when this browser has a run (spec §2). */
export function HomeModes({ date, dict, query }: { date: string; dict: Dictionary; query: string }) {
  const [runs, setRuns] = useState<Partial<Record<GameMode, RunView | null>>>({});
  useEffect(() => {
    const load = () => {
      const store = browserStore();
      setRuns(Object.fromEntries(GAME_MODES.map((m) => [m, loadCachedRun(store, date, m)])));
    };
    load();
    window.addEventListener(STORAGE_EVENT, load);
    return () => window.removeEventListener(STORAGE_EVENT, load);
  }, [date]);

  return (
    <div className="grid w-full max-w-md gap-3">
      {GAME_MODES.map((mode) => {
        const run = runs[mode];
        return (
          <Link
            key={mode}
            href={`/play/${mode}${query}`}
            className="rounded-lg border p-4 text-left hover:bg-muted"
            data-testid={`play-${mode}`}
          >
            <div className="font-semibold">{format(dict.home.play, { mode: dict.common[mode] })}</div>
            <div className="text-xs text-muted-foreground">{mode === "normal" ? dict.home.normalHint : dict.home.hardcoreHint}</div>
            {run?.finished && run.boss ? (
              <div className={`mt-2 text-sm ${run.boss.won ? "text-green-400" : "text-red-400"}`} data-testid={`today-${mode}`}>
                {format(dict.home.todayResult, { gs: run.totalGs, outcome: run.boss.won ? dict.result.won : dict.result.lost })}
              </div>
            ) : run && run.currentRoom ? (
              <div className="mt-2 text-sm">{format(dict.home.continueRun, { room: run.currentRoom })}</div>
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}
