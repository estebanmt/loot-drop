"use client";

import { useEffect, useState } from "react";

import { ItemIcon } from "@/components/scene/item-icon";
import { SLOTS, slotLabel, tierLabel } from "@/lib/items/names";
import type { Tier } from "@/lib/rarity/tiers";

/** HUD pieces for the room-layout lab (PLAN.md step 12): sample data, not wired to the game. */

export type CategoryFont = "pixel" | "plain";

export interface LabState {
  category: string;
  room: number;
  timerSeconds: number;
  secondsLeft: number;
  suggestions: boolean;
  font: CategoryFont;
}

/** Loot found in the rooms before the current one (null = empty slot). */
export const SAMPLE_LOOT: (Tier | null)[] = ["epic", "common", "rare", null, "legendary", "uncommon", "rare"];

const SUGGESTIONS = [
  { name: "The Legend of Zelda: Ocarina of Time", year: 1998, color: "#2f6f4f" },
  { name: "The Legend of Zelda: Majora's Mask", year: 2000, color: "#6b2f6f" },
  { name: "The Legend of Zelda: Breath of the Wild", year: 2017, color: "#2f4f6f" },
  { name: "Zelda II: The Adventure of Link", year: 1987, color: "#6f5a2f" },
  { name: "The Legend of Zelda: A Link to the Past", year: 1991, color: "#6f2f2f" },
];

/** Counts down from the timer and starts over, so every layout shows the timer moving. */
export function useLoopingTimer(total: number, running: boolean) {
  const [left, setLeft] = useState(total);
  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    const id = setInterval(() => {
      const elapsed = ((Date.now() - started) / 1000) % (total + 2);
      setLeft(Math.max(0, total - elapsed));
    }, 100);
    return () => clearInterval(id);
  }, [total, running]);
  return running ? left : total * 0.62;
}

const timerColor = (share: number) => (share > 0.5 ? "#22c55e" : share > 0.2 ? "#f6c453" : "#ef4444");

export function TimerBar({ s, className = "" }: { s: LabState; className?: string }) {
  const share = s.secondsLeft / s.timerSeconds;
  return (
    <div className={`flex items-center gap-2 ${className}`} role="timer" aria-label={`${Math.ceil(s.secondsLeft)} s`}>
      <div className="h-2 flex-1 overflow-hidden rounded-sm bg-white/10">
        <div className="h-full transition-[width] duration-100 ease-linear" style={{ width: `${share * 100}%`, background: timerColor(share) }} />
      </div>
      <span className="w-7 text-right font-mono text-sm tabular-nums">{Math.ceil(s.secondsLeft)}</span>
    </div>
  );
}

export function TimerRing({ s, size = 44, className = "" }: { s: LabState; size?: number; className?: string }) {
  const share = s.secondsLeft / s.timerSeconds;
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  return (
    <div className={`relative shrink-0 ${className}`} style={{ width: size, height: size }} role="timer" aria-label={`${Math.ceil(s.secondsLeft)} s`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="rgba(0,0,0,0.55)" stroke="rgba(255,255,255,0.15)" strokeWidth={4} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={timerColor(share)} strokeWidth={4} strokeDasharray={c} strokeDashoffset={c * (1 - share)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-mono text-sm font-semibold tabular-nums">{Math.ceil(s.secondsLeft)}</span>
    </div>
  );
}

/** The category as pixel-cloth banner: HTML, so it wraps and stays legible at any scene scale. */
export function CategoryBanner({ s, className = "" }: { s: LabState; className?: string }) {
  return (
    <div className={`relative mx-auto ${className}`}>
      <div className="mx-[-6px] h-[3px] bg-[#6b4a2b]" />
      <div className="border-x-[3px] border-b-[3px] border-[#1a1426] bg-[#8f2d3a] px-3 py-1.5 text-center shadow-[inset_0_3px_0_#b23a48]">
        <CategoryText s={s} className="text-[#fff4d6]" />
      </div>
    </div>
  );
}

export function CategoryText({ s, large = false, className = "" }: { s: LabState; large?: boolean; className?: string }) {
  const pixel = s.font === "pixel";
  const long = s.category.length > 34;
  const size = pixel ? (large ? (long ? "text-[11px]" : "text-[13px]") : long ? "text-[9px]" : "text-[10px]") : large ? (long ? "text-lg" : "text-xl") : long ? "text-sm" : "text-base";
  return (
    <h2 className={`${pixel ? "font-pixel-art leading-[1.6]" : "font-semibold leading-snug"} ${size} text-balance ${className}`} data-testid="lab-category">
      {s.category}
    </h2>
  );
}

/** The 7 slots in a row (compact) or a column with slot names (desktop side panel). */
export function Inventory({ s, layout = "row", pixel = 2, className = "" }: { s: LabState; layout?: "row" | "column"; pixel?: number; className?: string }) {
  const items = SLOTS.map((slot, i) => {
    const room = i + 1;
    const tier = room < s.room ? SAMPLE_LOOT[i] : null;
    const done = room < s.room;
    return { slot, room, tier, done, current: room === s.room };
  });
  if (layout === "column") {
    return (
      <ol className={`space-y-1 ${className}`} aria-label="Inventory">
        {items.map((it) => (
          <li key={it.slot} className={`flex items-center gap-2 rounded px-1 py-0.5 text-xs ${it.current ? "bg-white/10" : ""}`}>
            <ItemIcon slot={it.slot} tier={it.tier} pixel={pixel} label={slotLabel(it.slot, "es-CL")} animated={false} />
            <span className={it.tier ? "" : "text-white/40"}>
              {slotLabel(it.slot, "es-CL")}
              {it.tier ? ` · ${tierLabel(it.tier, "es-CL")}` : it.done ? " · vacío" : ""}
            </span>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <ol className={`flex justify-center gap-1 ${className}`} aria-label="Inventory">
      {items.map((it) => (
        <li
          key={it.slot}
          className={`rounded-sm border p-0.5 ${it.current ? "border-white/70" : it.tier ? "border-white/20" : "border-dashed border-white/15"} bg-black/40`}
        >
          <ItemIcon slot={it.slot} tier={it.tier} pixel={pixel} label={slotLabel(it.slot, "es-CL")} animated={false} />
        </li>
      ))}
    </ol>
  );
}

/** The answer input with sample suggestions; `drop="up"` opens them above the input (input docked low). */
export function AnswerBox({
  s,
  drop,
  max = 5,
  className = "",
  dark = false,
}: {
  s: LabState;
  drop: "up" | "down";
  /** How many suggestions fit (fewer with the keyboard open). */
  max?: number;
  className?: string;
  dark?: boolean;
}) {
  const [value, setValue] = useState("zel");
  const open = s.suggestions && value.length > 0;
  return (
    <div className={`relative ${className}`}>
      {open && (
        <ul
          className={`absolute right-0 left-0 z-20 overflow-hidden rounded-md border border-white/15 bg-[#17131f] shadow-xl ${drop === "up" ? "bottom-full mb-1" : "top-full mt-1"}`}
          role="listbox"
        >
          {(drop === "up" ? SUGGESTIONS.slice(0, max).reverse() : SUGGESTIONS.slice(0, max)).map((g) => (
            <li key={g.name} role="option" aria-selected={false} className="flex items-center gap-2 px-2 py-1.5 text-sm">
              <span className="h-7 w-5 shrink-0 rounded-sm" style={{ background: g.color }} />
              <span className="flex-1 truncate">{g.name}</span>
              <span className="text-xs text-white/50 tabular-nums">{g.year}</span>
            </li>
          ))}
        </ul>
      )}
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Escribe un juego…"
        enterKeyHint="go"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className={`w-full rounded-md border px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-white/40 ${dark ? "border-white/20 bg-black/60 backdrop-blur" : "border-white/20 bg-[#17131f]"}`}
      />
    </div>
  );
}

export function RoomLabel({ s, className = "" }: { s: LabState; className?: string }) {
  return (
    <p className={`text-xs text-white/60 ${className}`}>
      Sala {s.room}/7 · {slotLabel(SLOTS[s.room - 1], "es-CL")}
    </p>
  );
}
