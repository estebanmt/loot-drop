"use client";

import type { CSSProperties } from "react";

import { TIER_COLORS } from "@/components/scene/colors";
import { ItemIcon } from "@/components/scene/item-icon";
import { PIPS_EXTRA_HEIGHT } from "@/components/scene/tier-pips";
import { GAME_CONFIG } from "@/config/game";
import type { Dictionary } from "@/i18n";
import { slotForRoom, slotLabel, tierLabel } from "@/lib/items/names";
import { slotStates, type ModeDay } from "@/lib/plays/mode-day";
import type { Locale } from "@/lib/site";

import styles from "./home.module.css";
import { statusText } from "./words";

/**
 * The seven rooms of a mode today, one icon per slot (the inventory's icons): dashed and faint before they're
 * reached, the room being played outlined (it breathes), then each item in its tier's colour or the empty slot.
 * `bright` draws the rooms still to come and the empty slots lighter (the home, L7); the home lab's other homes
 * use the darker look.
 */
export function SlotRow({ day, locale, dict, pixel = 2, reduced, gap = 4, className = "", bright = false }: { day: ModeDay; locale: Locale; dict: Dictionary; pixel?: number; reduced: boolean; gap?: number; className?: string; bright?: boolean }) {
  const faint = bright ? "#7a7296" : "#3b3452";
  const size = 10 * pixel + 4;
  // The tier's pips under each icon (DECISIONS L8) make the slot taller than wide.
  const height = (10 + PIPS_EXTRA_HEIGHT) * pixel + 4;
  const pulse = { "--pulse": `${GAME_CONFIG.home.currentRoomPulseMs}ms` } as CSSProperties;
  return (
    <ol className={`flex ${className}`} style={{ gap }} aria-label={statusText(day, dict)} data-testid="home-slots">
      {slotStates(day).map((st, i) => {
        const slot = slotForRoom(i + 1);
        const name = slotLabel(slot, locale);
        const tier = st.kind === "tier" ? st.tier : null;
        const border = st.kind === "tier" ? (tier ? TIER_COLORS[tier].base : faint) : st.kind === "current" ? "#ffffff" : faint;
        return (
          <li
            key={slot}
            className={`flex shrink-0 items-center justify-center rounded-[3px] ${st.kind === "current" && !reduced ? styles.pulse : ""}`}
            style={{
              ...pulse,
              width: size,
              height,
              border: `1px ${st.kind === "pending" ? "dashed" : "solid"} ${border}`,
              background: tier ? `${TIER_COLORS[tier].dark}55` : bright ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.25)",
            }}
            title={st.kind === "tier" ? `${name}: ${tier ? tierLabel(tier, locale) : dict.run.empty}` : name}
            data-kind={st.kind}
            data-tier={tier ?? ""}
          >
            <ItemIcon slot={slot} tier={tier} pixel={pixel} animated={!reduced} pips label={name} className={st.kind === "pending" ? (bright ? "opacity-75" : "opacity-40") : st.kind === "tier" && !tier ? (bright ? "opacity-90" : "opacity-60") : ""} />
          </li>
        );
      })}
    </ol>
  );
}
