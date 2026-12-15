"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

import { GOLD } from "@/components/game/result-parts";
import { PLAIN_PALETTE } from "@/components/scene/adventurer-frames";
import { CAMP_HERO_X, GROUND } from "@/components/scene/camp";
import { lookPalette, REGULAR_LOOK, type Look } from "@/components/scene/looks";
import { Sprite } from "@/components/scene/sprite";
import { preloadLooks } from "@/components/scene/use-look";
import { format } from "@/i18n/format";
import type { Dictionary } from "@/i18n";
import { LOOK_IDS, type LookId } from "@/lib/character/looks";

import { Stepped } from "./mode-picker";
import { PixelLine } from "./pixel-line";

/**
 * The character picker (PLAN.md step 28, DECISIONS L9: B, arrows and a roster sheet). The home's ◀ ▶ and the tap on
 * the adventurer still turn through the characters (L7); after each change the name shows on a plate over its head
 * for a moment. A button in the header (the chosen character's head; "Personaje" beside it on desktop) opens the
 * roster: every character's portrait, name and line, in a radio group. Choosing one changes it at once.
 */

const PLATE_MS = 2500;

/** The idle frame, still (no bob): whole (13 × 21) or the head and shoulders (13 × 10). */
export function Portrait({ look, pixel, crop = "full" }: { look: Look; pixel: number; crop?: "full" | "head" }) {
  const h = crop === "head" ? 10 : 21;
  const palette = look === REGULAR_LOOK ? PLAIN_PALETTE : lookPalette(look);
  return (
    <svg viewBox={`0 0 13 ${h}`} width={13 * pixel} height={h * pixel} shapeRendering="crispEdges" aria-hidden className="block" data-look={look.id}>
      <Sprite rows={look.frames.idle.rows} palette={palette} />
    </svg>
  );
}

/**
 * The character's name on a dark plate over the adventurer's head for 2.5 s after each change made on this page
 * (`changes` counts them; 0 shows nothing). Pixel art inside the scene: Jersey 10 at the sign's size. Decorative:
 * the change is announced by the home's live region.
 */
export function NamePlate({ p, name, changes, reduced }: { p: number; name: string; changes: number; reduced: boolean }) {
  const [hidden, setHidden] = useState(0);
  const visible = changes !== 0 && hidden !== changes;
  useEffect(() => {
    if (changes === 0) return;
    const id = setTimeout(() => setHidden(changes), PLATE_MS);
    return () => clearTimeout(id);
  }, [changes]);
  const k = Math.max(1, Math.floor(p / 3));
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -translate-x-1/2"
      style={{ left: (CAMP_HERO_X + 6.5) * p, top: (GROUND - 21 - 4) * p - 12 * k, opacity: visible ? 1 : 0, transition: reduced ? "none" : "opacity 200ms" }}
      data-testid="home-look-name"
      data-visible={visible}
    >
      <div style={{ background: "#1b1424", border: `${k}px solid #000`, padding: `${2 * k}px ${3 * k}px`, boxShadow: `0 0 0 ${k}px #eadbb4` }}>
        <PixelLine size={k} style={{ color: "#f4e7c3" }}>
          {name}
        </PixelLine>
      </div>
    </div>
  );
}

/**
 * The header button: the chosen character's head and, on desktop, "Personaje". It looks 40 px tall, like
 * "Estadísticas", and its transparent 2 px border makes it a 44 px target.
 */
export function RosterButton({ look, dict, wide, onOpen }: { look: Look | null; dict: Dictionary; wide: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      onPointerEnter={() => void preloadLooks()}
      onFocus={() => void preloadLooks()}
      aria-haspopup="dialog"
      aria-label={wide ? undefined : dict.character.open}
      className={`-my-0.5 mr-auto -ml-0.5 inline-flex h-11 items-center justify-center gap-1.5 rounded-[4px] border-2 border-transparent bg-white/10 bg-clip-padding text-xs font-semibold text-white/85 hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white ${wide ? "px-3" : "w-12"}`}
      data-testid="home-character"
    >
      {look ? <Portrait look={look} pixel={2} crop="head" /> : <span className="block h-5 w-[26px]" />}
      {wide && <span>{dict.character.open}</span>}
    </button>
  );
}

/** The roster: a modal with every character, as a radio group (the arrow keys move and choose, as ARIA's pattern says). */
export function RosterSheet({ open, onClose, value, onChoose, dict, wide }: {
  open: boolean;
  onClose: () => void;
  value: LookId;
  onChoose: (id: LookId) => void;
  dict: Dictionary;
  wide: boolean;
}) {
  const t = dict.character;
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const radios = useRef<Partial<Record<LookId, HTMLButtonElement | null>>>({});
  const [art, setArt] = useState<Record<LookId, Look> | null>(null);
  const columns = wide ? 5 : 2;

  useLayoutEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      el.showModal();
      radios.current[value]?.focus();
    } else if (!open && el.open) el.close();
  }, [open, value]);

  useEffect(() => {
    if (!open || art) return;
    let live = true;
    void preloadLooks().then((all) => live && setArt(all));
    return () => {
      live = false;
    };
  }, [open, art]);

  const onKeyDown = (e: KeyboardEvent) => {
    const i = LOOK_IDS.indexOf(value);
    const step = { ArrowRight: 1, ArrowDown: columns, ArrowLeft: -1, ArrowUp: -columns, Home: -i, End: LOOK_IDS.length - 1 - i }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const next = LOOK_IDS[(((i + step) % LOOK_IDS.length) + LOOK_IDS.length) % LOOK_IDS.length];
    onChoose(next);
    radios.current[next]?.focus();
  };

  /** Tab and Shift+Tab wrap inside the dialog: the radio group is one stop, "Listo" the other. */
  const trap = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key !== "Tab" || !dialog.current) return;
    e.preventDefault();
    const done = dialog.current.querySelector<HTMLElement>("[data-testid=character-done]");
    if (document.activeElement === done) radios.current[value]?.focus();
    else done?.focus();
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="character-title"
      onKeyDown={trap}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (open) onClose();
        opener.current?.focus();
      }}
      onClick={(e) => e.target === dialog.current && onClose()}
      className="m-auto max-h-[calc(100dvh-1.5rem)] max-w-none overflow-visible bg-transparent p-0 text-white backdrop:bg-black/60"
      style={{ width: wide ? "min(46rem, calc(100vw - 1.5rem))" : "round(down, min(26rem, calc(100vw - 1.5rem)), 2px)" }}
      data-testid="character-sheet-dialog"
    >
      <Stepped edge="rgba(255,255,255,0.22)" fill="#14101f" className="max-h-[calc(100dvh-1.5rem)]" innerClassName="overflow-y-auto px-4 pt-3 pb-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id="character-title" className="text-base font-semibold">
            {t.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1 inline-flex h-11 min-w-11 items-center justify-center rounded-sm bg-white/10 px-3 text-xs font-semibold hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
            data-testid="character-done"
          >
            {t.done}
          </button>
        </div>
        <div role="radiogroup" aria-label={t.group} onKeyDown={onKeyDown} className={`grid items-stretch gap-2 ${wide ? "grid-cols-5" : "grid-cols-2"}`}>
          {LOOK_IDS.map((id) => {
            const on = id === value;
            const words = t.looks[id];
            const look = art?.[id];
            return (
              <button
                key={id}
                ref={(n) => {
                  radios.current[id] = n;
                }}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={format(t.describe, { name: words.name, line: words.line })}
                tabIndex={on ? 0 : -1}
                onClick={() => onChoose(id)}
                className="group text-left focus-visible:outline-none"
                data-testid={`character-${id}`}
              >
                {/* The same 3 px frame on every card (only its colour changes), so the cards stay one size. */}
                <Stepped
                  edge={on ? GOLD : "rgba(255,255,255,0.16)"}
                  fill={on ? "#2a2010" : "#1b1626"}
                  className="h-full"
                  innerClassName="flex h-full flex-col items-center gap-1.5 px-2 pt-2 pb-2.5 group-hover:brightness-125 group-focus-visible:outline-2 group-focus-visible:-outline-offset-4 group-focus-visible:outline-white"
                >
                  <span className="flex h-[63px] items-end">{look ? <Portrait look={look} pixel={3} /> : <span className="block h-[63px] w-[39px]" />}</span>
                  <span className="text-sm font-semibold" style={{ color: on ? GOLD : "#f4f4f5" }}>
                    {words.name}
                  </span>
                  <span className="text-center text-[11px] leading-snug text-white/75">{words.line}</span>
                </Stepped>
              </button>
            );
          })}
        </div>
      </Stepped>
    </dialog>
  );
}
