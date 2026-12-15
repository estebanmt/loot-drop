"use client";

import { useRef, type KeyboardEvent } from "react";

import { GOLD } from "@/components/game/result-parts";
import { Portrait } from "@/components/home/character-picker";
import { Stepped } from "@/components/home/mode-picker";
import type { Look } from "@/components/scene/looks";
import { GAME_CONFIG } from "@/config/game";
import { format } from "@/i18n/format";
import type { Dictionary } from "@/i18n";
import { LOOK_IDS, type LookId } from "@/lib/character/looks";

/** C (not chosen): a strip of every head under the scene, the chosen one framed, its name and line below. Lab only. */
export function PortraitStrip({ value, onChange, art, dict }: { value: LookId; onChange: (id: LookId) => void; art: Record<LookId, Look>; dict: Dictionary }) {
  const t = dict.character;
  const radios = useRef<Partial<Record<LookId, HTMLButtonElement | null>>>({});
  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const next = LOOK_IDS[(LOOK_IDS.indexOf(value) + step + LOOK_IDS.length) % LOOK_IDS.length];
    onChange(next);
    radios.current[next]?.focus();
  };
  const words = t.looks[value];
  return (
    <div className="mt-2" data-testid="portrait-strip">
      <div role="radiogroup" aria-label={t.group} onKeyDown={onKeyDown} className="flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none]">
        {LOOK_IDS.map((id) => {
          const on = id === value;
          return (
            <button
              key={id}
              ref={(n) => {
                radios.current[id] = n;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={format(t.describe, t.looks[id])}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(id)}
              className="group shrink-0 focus-visible:outline-none"
              style={{ width: GAME_CONFIG.home.minTapPx, height: GAME_CONFIG.home.minTapPx }}
            >
              <Stepped edge={on ? GOLD : "rgba(255,255,255,0.15)"} fill={on ? "#2a2010" : "#1b1626"} step={2} className="h-full" innerClassName="flex items-end justify-center group-hover:brightness-125 group-focus-visible:outline-2 group-focus-visible:-outline-offset-4 group-focus-visible:outline-white">
                <Portrait look={art[id]} pixel={2} crop="head" />
              </Stepped>
            </button>
          );
        })}
      </div>
      <p className="mt-1 truncate text-xs text-white/80">
        <span className="font-semibold text-white">{words.name}</span> · {words.line}
      </p>
    </div>
  );
}
