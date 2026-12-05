"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import { GAME_MODES, type GameMode } from "@/config/game";
import { format, type Dictionary } from "@/i18n";
import { slotLabel, tierLabel } from "@/lib/items/names";
import type { RunView } from "@/lib/runs/views";
import { buildShareText } from "@/lib/share/share-text";
import type { Locale } from "@/lib/site";

import { ItemIcon } from "@/components/scene/item-icon";

import { Countdown } from "./countdown";
import { ShareButton } from "./share-button";
import { TIER_TEXT } from "./tier-style";

const subscribeNever = () => () => {};

/** The plain result (spec §8, before its design lab): GS, the boss outcome, each item and the share text. */
export function ResultPlain({
  run,
  locale,
  dict,
  otherModeHref,
}: {
  run: RunView;
  locale: Locale;
  dict: Dictionary;
  otherModeHref: string;
}) {
  const site = useSyncExternalStore(subscribeNever, () => window.location.host, () => "");
  const boss = run.boss!;
  const otherMode = GAME_MODES.find((m) => m !== run.mode) as GameMode;
  const shareText = buildShareText({
    puzzleNumber: run.puzzleNumber,
    mode: run.mode,
    rooms: run.rooms.map((r) => r.tier ?? null),
    locale,
    site: site || "loot-drop",
  });
  return (
    <section className="space-y-4" data-testid="result">
      <h2 className="text-xl font-semibold">{dict.result.title}</h2>
      <div className="space-y-1">
        <p className="text-3xl font-semibold tabular-nums" data-testid="result-gs">
          {format(dict.result.gs, { gs: run.totalGs })}
        </p>
        <p className="text-sm text-muted-foreground">{format(dict.result.requirement, { requirement: boss.requirement })}</p>
        <p className={`text-lg ${boss.won ? "text-green-400" : "text-red-400"}`} data-testid="result-outcome" data-won={boss.won}>
          {boss.won ? `${dict.result.won} ⚔️` : `${dict.result.lost} 💀`}
        </p>
      </div>
      <ul className="space-y-1 text-sm">
        {run.rooms.map((r) => (
          <li key={r.room} className="flex items-center gap-2">
            <ItemIcon slot={r.slot} tier={r.tier ?? null} pixel={2} label={r.itemName?.[locale] ?? `${slotLabel(r.slot, locale)}: ${dict.run.empty}`} />
            <span className="w-24 shrink-0 text-muted-foreground">{slotLabel(r.slot, locale)}</span>
            {r.tier && r.itemName ? (
              <span className={TIER_TEXT[r.tier]}>
                {r.itemName[locale]} <span className="text-muted-foreground">· {tierLabel(r.tier, locale)} · {r.gs} GS</span>
              </span>
            ) : (
              <span className="text-muted-foreground">{dict.run.empty}</span>
            )}
          </li>
        ))}
      </ul>
      <pre className="rounded-md border p-3 font-sans text-sm whitespace-pre-wrap" data-testid="share-text">
        {shareText}
      </pre>
      <div className="flex flex-wrap items-center gap-3">
        <ShareButton text={shareText} label={dict.result.share} copiedLabel={dict.result.copied} />
        <Link href={otherModeHref} className="rounded-md border px-4 py-2">
          {format(dict.result.playOther, { mode: dict.common[otherMode] })}
        </Link>
      </div>
      <p className="text-sm text-muted-foreground">
        <Countdown template={dict.result.nextPuzzle} />
      </p>
    </section>
  );
}
