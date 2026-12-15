"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";

import { useLocaleChoice } from "@/components/game/locale-switch";
import { SiteFooter } from "@/components/game/site-footer";
import { StatsModal } from "@/components/game/stats-modal";
import type { Look } from "@/components/scene/looks";
import { preloadLooks, useLook } from "@/components/scene/use-look";
import { GAME_MODES, type GameMode } from "@/config/game";
import type { Dictionary } from "@/i18n";
import { useCharacter } from "@/lib/character/use-character";
import { loadModeDays } from "@/lib/plays/mode-day";
import { browserStore, runKey, STORAGE_EVENT } from "@/lib/plays/storage";
import type { Locale } from "@/lib/site";
import { useReducedMotion } from "@/lib/viewport/use-reduced-motion";

import { HOME_PAGE_BG, HomeScreen } from "./home-screen";

/**
 * The game's home (PLAN.md step 21, DECISIONS L7): today's state of each mode from this browser's run cache, the
 * stats modal, the language switch (the cookie) and each mode's play route. The adventurer is the player's saved
 * character (step 28, `useCharacter`; the regular one on a first visit); the arrows, the tap and the roster change it,
 * and the next run takes it.
 *
 * Nothing that depends on the browser (the run cache, the screen's size) exists on the server, so until the page
 * has hydrated it shows only the header-less frame, the heading and the footer; the scene then fades in.
 */

const subscribeNever = () => () => {};
const subscribeStorage = (onChange: () => void) => {
  window.addEventListener(STORAGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(STORAGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
};
/** The raw cache entries, as one string, so React can tell when they change. */
const rawRuns = (date: string) => {
  const store = browserStore();
  return GAME_MODES.map((m) => store.getItem(runKey(date, m)) ?? "").join("\n");
};

export function Home({ date, puzzleNumber, query, locale, dict }: { date: string; puzzleNumber: number; query: string; locale: Locale; dict: Dictionary }) {
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const raw = useSyncExternalStore(subscribeStorage, () => rawRuns(date), () => null);
  // `raw` only says when to read again; `loadModeDays` validates the entries.
  const modes = useMemo(() => (raw === null ? null : loadModeDays(browserStore(), date)), [raw, date]);
  const reduced = useReducedMotion();
  const character = useCharacter();
  const lookId = character.lookId;
  // The character's art. While a newly chosen one loads, the one before stays (no flash of the regular adventurer);
  // on a returning player's first view the camp shows without the adventurer until its art is here, then it fades in.
  const art = useLook(lookId);
  const [held, setHeld] = useState<Look | null>(null);
  if (art && art !== held) setHeld(art);
  const look = art ?? held;
  const onLookIntent = useCallback(() => void preloadLooks(), []);
  const { choose, pending } = useLocaleChoice();
  const [stats, setStats] = useState<GameMode | null>(null);

  if (!hydrated || !modes) {
    return (
      <div className="flex min-h-full flex-1 flex-col px-3 pt-2 pb-3 text-white" style={{ background: HOME_PAGE_BG }} data-testid="home-loading">
        <h1 className="sr-only">Loot Drop</h1>
        <SiteFooter dict={dict} className="mt-auto pt-4 text-xs text-white/60" />
      </div>
    );
  }

  return (
    <>
      <HomeScreen
        puzzleNumber={puzzleNumber}
        modes={modes}
        locale={locale}
        dict={dict}
        reduced={reduced}
        lookId={lookId}
        look={look}
        playHref={(mode) => `/play/${mode}${query}`}
        onStats={setStats}
        onLocale={choose}
        localePending={pending}
        onLook={character.choose}
        onLookIntent={onLookIntent}
      />
      <StatsModal open={stats !== null} onClose={() => setStats(null)} today={date} locale={locale} dict={dict} initialMode={stats ?? "normal"} />
    </>
  );
}
