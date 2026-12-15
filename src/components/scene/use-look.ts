"use client";

import { useEffect, useSyncExternalStore } from "react";

import { DEFAULT_LOOK, LOOK_IDS } from "@/lib/character/looks";

import { LOOK_LOADERS } from "./look-loaders";
import { REGULAR_LOOK, type Look, type LookId } from "./looks";

/**
 * A look's art, loaded on demand (PLAN.md step 28), one look per chunk: a player downloads only the character they
 * play, and the roster loads the rest when it opens. Loaded looks are kept for the page's life, so a look that's
 * already here draws at once (no flash of the regular adventurer). If a look's chunk fails to load (offline), it
 * draws as the regular adventurer, and the next request for it tries again.
 */

const loaded = new Map<LookId, Look>([[DEFAULT_LOOK, REGULAR_LOOK]]);
const failed = new Set<LookId>();
const pending = new Map<LookId, Promise<Look>>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Starts loading a look's art (once); resolves with it, or with the regular adventurer if it can't be loaded. */
export function loadLook(id: LookId): Promise<Look> {
  const have = loaded.get(id);
  if (have) return Promise.resolve(have);
  let p = pending.get(id);
  if (!p) {
    failed.delete(id);
    p = LOOK_LOADERS[id as Exclude<LookId, typeof DEFAULT_LOOK>]()
      .then((look) => {
        loaded.set(id, look);
        return look;
      })
      .catch(() => {
        failed.add(id);
        return REGULAR_LOOK;
      })
      .finally(() => {
        pending.delete(id);
        notify();
      });
    pending.set(id, p);
  }
  return p;
}

/** Every look's art (the roster). */
export async function preloadLooks(): Promise<Record<LookId, Look>> {
  const all = await Promise.all(LOOK_IDS.map(loadLook));
  return Object.fromEntries(LOOK_IDS.map((id, i) => [id, all[i]])) as Record<LookId, Look>;
}

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
};
const snapshot = (id: LookId | null): Look | null => (id === null ? REGULAR_LOOK : (loaded.get(id) ?? (failed.has(id) ? REGULAR_LOOK : null)));

/** The look to draw: `id`'s art, or null while it loads (a look already loaded comes back at once). Null is the regular adventurer. */
export function useLook(id: LookId | null): Look | null {
  const look = useSyncExternalStore(
    subscribe,
    () => snapshot(id),
    () => (id === null || id === DEFAULT_LOOK ? REGULAR_LOOK : null),
  );
  useEffect(() => {
    if (id !== null && !look) void loadLook(id);
  }, [id, look]);
  return look;
}

/** As `useLook`, drawing the regular adventurer while the look loads (the labs and the dev option). */
export function useLookOrRegular(id: LookId | null): Look {
  return useLook(id) ?? REGULAR_LOOK;
}
