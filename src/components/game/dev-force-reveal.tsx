"use client";

import { EXTRA_LOOKS, type ExtraLookId } from "@/components/scene/looks";
import { FORCED_REVEALS, type ForcedReveal } from "@/components/scene/sequence";
import type { Dictionary } from "@/i18n";
import { setDevLook, useDevLookId } from "@/lib/dev/dev-look";
import { FORCED_BOSS, setForcedBoss, setForcedReveal, useForcedBoss, useForcedReveal, type ForcedBoss } from "@/lib/dev/forced-reveal";
import { tierLabel } from "@/lib/items/names";
import type { Locale } from "@/lib/site";

/**
 * Dev previews (steps 15 and 17): "force tier" for the rooms and "force boss" for the fight, plus "character"
 * (step 28's looks, drawn in rooms, the boss fight and the result screen). The dev bar's
 * controls, also shown on the room screen under `npm run dev` (`compact`: no visible labels).
 */
export function DevForceReveal({ dict, locale, compact = false }: { dict: Dictionary; locale: Locale; compact?: boolean }) {
  const forced = useForcedReveal();
  const boss = useForcedBoss();
  const lookId = useDevLookId();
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
      <label className={row} title={dict.dev.lookHint}>
        <span className={compact ? "sr-only" : undefined}>{dict.dev.look}</span>
        <select value={lookId ?? ""} onChange={(e) => setDevLook((e.target.value || null) as ExtraLookId | null)} className={select} data-testid="dev-look">
          <option value="">{compact ? `${dict.dev.look}: ${dict.dev.lookRegular}` : dict.dev.lookRegular}</option>
          {EXTRA_LOOKS.map(({ id, name }) => (
            <option key={id} value={id}>
              {compact ? `${dict.dev.look}: ` : ""}
              {name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
