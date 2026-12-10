"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";

import { useLocaleChoice } from "@/components/game/locale-switch";
import { SiteFooter } from "@/components/game/site-footer";
import { StatsModal } from "@/components/game/stats-modal";
import { stepLook, type LookId } from "@/components/scene/looks";
import { preloadLooks, useLook } from "@/components/scene/use-look";
import { GAME_MODES, type GameMode } from "@/config/game";
import type { Dictionary } from "@/i18n";
import { useDevLookId } from "@/lib/dev/dev-look";
import { loadModeDays } from "@/lib/plays/mode-day";
import { browserStore, runKey, STORAGE_EVENT } from "@/lib/plays/storage";
import type { Locale } from "@/lib/site";
import { useReducedMotion } from "@/lib/viewport/use-reduced-motion";

import { HOME_PAGE_BG, HomeScreen } from "./home-screen";

/**
 * The game's home (PLAN.md step 21, DECISIONS L7): today's state of each mode from this browser's run cache, the
 * stats modal, the language switch (the cookie) and each mode's play route. The adventurer starts as the regular
 * one (under `npm run dev`, the dev bar's "Character"); the arrows by it, or tapping it, turn to the other looks.
 * The choice lives only on this page for now: step 28 keeps it and takes it into the runs.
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
  const devLook = useDevLookId();
  // The arrows' choice, until the dev option changes (then the dev option's look shows again).
  const [picked, setPicked] = useState<{ id: LookId; over: LookId | null } | null>(null);
  const lookId: LookId = picked && picked.over === devLook ? picked.id : (devLook ?? "adventurer");
  const look = useLook(lookId);
  const changeLook = useCallback(
    (step: 1 | -1) => {
      void preloadLooks();
      setPicked({ id: stepLook(lookId, step), over: devLook });
    },
    [lookId, devLook],
  );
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
        look={look}
        playHref={(mode) => `/play/${mode}${query}`}
        onStats={setStats}
        onLocale={choose}
        localePending={pending}
        onLook={changeLook}
        onLookIntent={preloadLooks}
      />
      <StatsModal open={stats !== null} onClose={() => setStats(null)} today={date} locale={locale} dict={dict} initialMode={stats ?? "normal"} />
    </>
  );
}
