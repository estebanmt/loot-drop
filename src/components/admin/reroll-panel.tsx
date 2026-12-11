"use client";

import { useState, useTransition } from "react";

import { applyRerollAction, rerollOptionsAction } from "@/app/admin/actions";
import type { RerollChoice } from "@/lib/admin/service";

import { ActionButton, buttonClass } from "./action-form";

type Loaded = { options: RerollChoice[]; poolSize: number; currentScore: number; page: number };

const pct = (v: number) => `${Math.round(v * 100)}%`;

/**
 * "Reroll": a few rooms that could take this one's place (run rules, variety and cooldown kept, `reroll.ts`),
 * each with the score the puzzle would get. "Use this" checks it again on the server and freezes it.
 */
export function RerollPanel({ puzzleId, room }: { puzzleId: number; room: number }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const load = (page: number) =>
    startTransition(async () => {
      setError(null);
      const result = await rerollOptionsAction(puzzleId, room, page);
      if ("error" in result) setError(result.error);
      else setLoaded({ ...result, page });
    });

  if (!loaded) {
    return (
      <div className="space-y-1">
        <button type="button" className={buttonClass()} disabled={pending} onClick={() => load(0)} data-testid={`reroll-${puzzleId}-${room}`}>
          {pending ? "Drawing… (a few seconds)" : "Reroll"}
        </button>
        {error && (
          <p role="alert" className="text-xs text-red-400">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="w-full space-y-2 rounded-md border border-zinc-700 p-3">
      <p className="text-xs text-zinc-400">
        Room {room}: {loaded.poolSize} categories fit (run rules, variety, cooldown). Score now {loaded.currentScore.toFixed(1)}.
      </p>
      {loaded.options.length === 0 && <p className="text-sm">No category fits this room.</p>}
      <ul className="space-y-2">
        {loaded.options.map((o) => (
          <li key={o.categoryKey} className="space-y-1 rounded-md bg-zinc-900 p-2">
            <div className="text-sm break-words">{o.nameEsCl}</div>
            <div className="text-xs break-words text-zinc-400">
              {o.nameEn} · <code className="break-all">{o.categoryKey}</code>
            </div>
            <div className="text-xs text-zinc-400">
              {o.totalGames} games · {o.eligibleGames} known · top Q {o.topQuartileGames} · ease {o.ease.toFixed(1)}
            </div>
            <div className="text-xs text-zinc-400">{o.topGames.join(", ")}</div>
            <div className="text-xs">
              Score with it <strong>{o.breakdown.score.toFixed(1)}</strong>{" "}
              <span className="text-zinc-400">
                (familiarity {pct(o.breakdown.familiarity)}, coverage {pct(o.breakdown.coverage)}, variety {pct(o.breakdown.variety)}, pool
                fit {pct(o.breakdown.poolFit)})
              </span>
            </div>
            <ActionButton
              action={applyRerollAction}
              fields={{ puzzleId, room, categoryKey: o.categoryKey }}
              pendingLabel="Saving…"
              onDone={() => setLoaded(null)}
            >
              Use this
            </ActionButton>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass()} disabled={pending} onClick={() => load(loaded.page + 1)}>
          {pending ? "Drawing…" : "Other options"}
        </button>
        <button type="button" className={buttonClass()} onClick={() => setLoaded(null)}>
          Close
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
