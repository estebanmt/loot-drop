"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

import styles from "@/components/home/home.module.css";
import { modeEdge, Stepped } from "@/components/home/mode-picker";
import { PixelLine } from "@/components/home/pixel-line";
import { TierPips } from "@/components/scene/tier-pips";
import { GAME_MODES, type GameMode } from "@/config/game";
import type { Dictionary } from "@/i18n";
import { tierLabel } from "@/lib/items/names";
import { browserStore, loadStats, STORAGE_EVENT } from "@/lib/plays/storage";
import { TIERS, type Tier } from "@/lib/rarity/tiers";
import type { Locale } from "@/lib/site";
import type { ModeStats } from "@/lib/stats/stats";

import { EMPTY_HEX, TIER_HEX } from "./result-parts";

/**
 * The stats (spec §9), per mode, from this browser's history: runs played, wins, win %, the current and best streak,
 * the best GS and how many items of each tier were earned (and slots left empty). Styled as the home's lower half
 * (DECISIONS L7: modern UI, stepped corners). A modal dialog: focus stays inside it (Tab and Shift+Tab wrap), Escape
 * or the close button closes it, and focus goes back to the button that opened it.
 */

const FOCUSABLE = 'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
const stepVars = { "--step": "3px" } as CSSProperties;

function CloseIcon() {
  return (
    <svg viewBox="0 0 7 7" width={14} height={14} shapeRendering="crispEdges" aria-hidden>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <g key={i} fill="currentColor">
          <rect x={i} y={i} width={1} height={1} />
          <rect x={6 - i} y={i} width={1} height={1} />
        </g>
      ))}
    </svg>
  );
}

function Numbers({ s, dict }: { s: ModeStats; dict: Dictionary }) {
  const tiles: [string, string, string][] = [
    ["played", dict.stats.played, String(s.played)],
    ["wins", dict.stats.wins, String(s.wins)],
    ["win-rate", dict.stats.winRate, String(s.winRate)],
    ["current-streak", dict.stats.currentStreak, String(s.currentStreak)],
    ["best-streak", dict.stats.bestStreak, String(s.bestStreak)],
    ["best-gs", dict.stats.bestGs, String(s.bestGs)],
  ];
  return (
    <dl className="grid grid-cols-3 gap-2">
      {tiles.map(([key, label, value]) => (
        <div key={key} className={`${styles.stepped} flex flex-col-reverse items-center justify-end gap-0.5 bg-white/[0.06] px-1 py-2 text-center`} style={stepVars}>
          <dt className="text-[11px] leading-tight text-white/70">{label}</dt>
          <dd className="text-2xl font-semibold text-white tabular-nums" data-testid={`stats-${key}`}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Tiers({ s, locale, dict }: { s: ModeStats; locale: Locale; dict: Dictionary }) {
  const rows = [...[...TIERS].reverse().map((t) => ({ key: t, tier: t as Tier | null, label: tierLabel(t, locale), color: TIER_HEX[t], count: s.tierCounts[t] })), { key: "empty", tier: null, label: dict.stats.empty, color: EMPTY_HEX, count: s.emptySlots }];
  const most = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section>
      <h3 className="mb-1.5 text-xs font-semibold text-white/75">{dict.stats.tiers}</h3>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.key} className="grid grid-cols-[8.25rem_1fr_2.5rem] items-center gap-2 text-sm" data-testid={`stats-tier-${r.key}`}>
            <span className="flex min-w-0 items-center gap-1.5 font-semibold" style={{ color: r.color }}>
              {r.tier && <TierPips tier={r.tier} pixel={2} className="shrink-0" />}
              <span className="truncate">{r.label}</span>
            </span>
            <span className="h-2 bg-white/[0.08]" aria-hidden>
              <span className="block h-full" style={{ width: `${(r.count / most) * 100}%`, background: r.color }} />
            </span>
            <span className="text-right text-white tabular-nums" data-testid="stats-tier-count">
              {r.count}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function StatsModal({ open, onClose, today, locale, dict, initialMode = "normal" }: { open: boolean; onClose: () => void; today: string; locale: Locale; dict: Dictionary; initialMode?: GameMode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [stats, setStats] = useState<Record<GameMode, ModeStats> | null>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setMode(initialMode);
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open, initialMode]);

  // On whole CSS pixels: centring with auto margins can leave the dialog half a pixel off, which blurs the pixel font.
  const [shift, setShift] = useState({ x: 0, y: 0 });
  const applied = useRef({ x: 0, y: 0 });
  useLayoutEffect(() => {
    const el = dialog.current;
    if (!open || !el) return;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const left = r.left - applied.current.x;
      const top = r.top - applied.current.y;
      const next = { x: Math.round((Math.floor(left) - left) * 1000) / 1000, y: Math.round((Math.floor(top) - top) * 1000) / 1000 };
      if (next.x !== applied.current.x || next.y !== applied.current.y) {
        applied.current = next;
        setShift(next);
      }
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const load = () => setStats(loadStats(browserStore(), today));
    load();
    window.addEventListener(STORAGE_EVENT, load);
    return () => window.removeEventListener(STORAGE_EVENT, load);
  }, [open, today]);

  /** Tab and Shift+Tab wrap inside the dialog. */
  const trap = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key !== "Tab" || !dialog.current) return;
    const items = [...dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent !== null);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const s = stats?.[mode];
  return (
    <dialog
      ref={dialog}
      aria-labelledby="stats-title"
      onKeyDown={trap}
      // Escape (the dialog's own cancel) and a click on the backdrop both close it.
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (open) onClose();
        opener.current?.focus();
      }}
      onClick={(e) => e.target === dialog.current && onClose()}
      className={`${styles.dialog} m-auto max-h-[calc(100dvh-1.5rem)] max-w-none overflow-visible bg-transparent p-0 text-white`}
      // An even width, so the two mode tabs split it into whole pixels.
      style={{ width: "round(down, min(26rem, calc(100vw - 1.5rem)), 2px)", translate: `${shift.x}px ${shift.y}px` }}
      data-testid="stats-modal"
    >
      <Stepped edge="rgba(255,255,255,0.22)" fill="#14101f" className="max-h-[calc(100dvh-1.5rem)]" innerClassName="overflow-y-auto px-4 pt-3 pb-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id="stats-title" className="text-base font-semibold">
            {dict.stats.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={dict.common.close}
            className="-mr-2 inline-flex h-10 w-10 items-center justify-center rounded-sm text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            data-testid="stats-close"
          >
            <CloseIcon />
          </button>
        </div>
        <div role="group" aria-label={dict.stats.modes} className="mb-3 grid grid-cols-2 gap-2">
          {GAME_MODES.map((m) => {
            const on = m === mode;
            const edge = modeEdge(m);
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={on}
                className={`${styles.stepped} group`}
                style={{ ...stepVars, background: on ? edge : "rgba(255,255,255,0.22)", padding: on ? 3 : 1 }}
                data-testid={`stats-mode-${m}`}
              >
                <span
                  className={`${styles.stepped} flex h-10 items-center px-3 group-hover:brightness-125 group-focus-visible:outline-2 group-focus-visible:-outline-offset-4 group-focus-visible:outline-white`}
                  style={{ ...stepVars, background: on ? (m === "hardcore" ? "#2a0d12" : "#2a2010") : "#15111f" }}
                >
                  <PixelLine size={2} style={{ color: on ? edge : "#f4f4f5" }}>
                    {dict.common[m]}
                  </PixelLine>
                </span>
              </button>
            );
          })}
        </div>
        <div data-testid="stats-body" data-mode={mode}>
          {!s ? null : s.played === 0 ? (
            <p className="py-6 text-center text-sm text-white/75" data-testid="stats-none">
              {dict.stats.none}
            </p>
          ) : (
            <div className="space-y-4">
              <Numbers s={s} dict={dict} />
              <Tiers s={s} locale={locale} dict={dict} />
            </div>
          )}
        </div>
        <p className="mt-4 text-center text-[11px] text-white/55">{dict.stats.local}</p>
      </Stepped>
    </dialog>
  );
}

/** A plain stats button with the modal (the play page's header). */
export function StatsButton({ today, locale, dict, initialMode = "normal" }: { today: string; locale: Locale; dict: Dictionary; initialMode?: GameMode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="rounded-md border px-3 py-1.5 text-sm" data-testid="stats-button">
        {dict.home.stats}
      </button>
      <StatsModal open={open} onClose={() => setOpen(false)} today={today} locale={locale} dict={dict} initialMode={initialMode} />
    </>
  );
}
