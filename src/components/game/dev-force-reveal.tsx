"use client";

import { FORCED_REVEALS, type ForcedReveal } from "@/components/scene/sequence";
import type { Dictionary } from "@/i18n";
import { FORCED_BOSS, setForcedBoss, setForcedReveal, useForcedBoss, useForcedReveal, type ForcedBoss } from "@/lib/dev/forced-reveal";
import { tierLabel } from "@/lib/items/names";
import type { Locale } from "@/lib/site";

/**
 * Dev previews (steps 15 and 17): "force tier" for the rooms and "force boss" for the fight. The dev bar's
 * controls, also shown on the room screen under `npm run dev` (`compact`: no visible labels).
 */
export function DevForceReveal({ dict, locale, compact = false }: { dict: Dictionary; locale: Locale; compact?: boolean }) {
  const forced = useForcedReveal();
  const boss = useForcedBoss();
  const label = (value: ForcedReveal) =>
    value === "wrong" ? dict.dev.forceWrong : value === "timeout" ? dict.dev.forceTimeout : tierLabel(value, locale);
  const select = `rounded border border-amber-600/70 bg-[#17131f] px-1 text-white ${compact ? "py-0 text-[11px]" : "py-0.5"}`;
  const row = `flex items-center gap-1 ${compact ? "text-[11px] text-amber-300" : ""}`;
  return (
    <div className={compact ? "flex flex-col gap-1" : "flex flex-wrap items-center gap-3"}>
      <label className={row} title={dict.dev.forceHint}>
        <span className={compact ? "sr-only" : undefined}>{dict.dev.forceReveal}</span>
        <select value={forced ?? ""} onChange={(e) => setForcedReveal((e.target.value || null) as ForcedReveal | null)} className={select} data-testid="dev-force-reveal">
          <option value="">{dict.dev.forceOff}</option>
          {FORCED_REVEALS.map((value) => (
            <option key={value} value={value}>
              {label(value)}
            </option>
          ))}
        </select>
      </label>
      <label className={row} title={dict.dev.forceHint}>
        <span className={compact ? "sr-only" : undefined}>{dict.dev.forceBoss}</span>
        <select value={boss ?? ""} onChange={(e) => setForcedBoss((e.target.value || null) as ForcedBoss | null)} className={select} data-testid="dev-force-boss">
          <option value="">{compact ? `${dict.dev.forceBoss}: ${dict.dev.forceOff}` : dict.dev.forceOff}</option>
          {FORCED_BOSS.map((value) => (
            <option key={value} value={value}>
              {compact ? `${dict.dev.forceBoss}: ` : ""}
              {value === "win" ? dict.dev.forceBossWin : dict.dev.forceBossLoss}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
