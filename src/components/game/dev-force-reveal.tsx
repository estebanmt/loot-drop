"use client";

import { FORCED_REVEALS, type ForcedReveal } from "@/components/scene/sequence";
import type { Dictionary } from "@/i18n";
import { setForcedReveal, useForcedReveal } from "@/lib/dev/forced-reveal";
import { tierLabel } from "@/lib/items/names";
import type { Locale } from "@/lib/site";

/** Dev "force tier" (step 15): the dev bar's control, also shown on the room screen under `npm run dev` (`compact`: no visible label). */
export function DevForceReveal({ dict, locale, compact = false }: { dict: Dictionary; locale: Locale; compact?: boolean }) {
  const forced = useForcedReveal();
  const label = (value: ForcedReveal) =>
    value === "wrong" ? dict.dev.forceWrong : value === "timeout" ? dict.dev.forceTimeout : tierLabel(value, locale);
  return (
    <label className={`flex items-center gap-1 ${compact ? "text-[11px] text-amber-300" : ""}`} title={dict.dev.forceHint}>
      <span className={compact ? "sr-only" : undefined}>{dict.dev.forceReveal}</span>
      <select
        value={forced ?? ""}
        onChange={(e) => setForcedReveal((e.target.value || null) as ForcedReveal | null)}
        className={`rounded border border-amber-600/70 bg-[#17131f] px-1 text-white ${compact ? "py-0 text-[11px]" : "py-0.5"}`}
        data-testid="dev-force-reveal"
      >
        <option value="">{dict.dev.forceOff}</option>
        {FORCED_REVEALS.map((value) => (
          <option key={value} value={value}>
            {label(value)}
          </option>
        ))}
      </select>
    </label>
  );
}
