"use client";

import { useSyncExternalStore } from "react";

import { FORCED_REVEALS, type ForcedReveal } from "@/components/scene/sequence";

import { devToolsEnabled } from "./guard";

/**
 * Dev previews (`npm run dev` only), kept for the tab's session. Only the animation and its label change; the
 * server's result, the inventory and the score stay real.
 * - "Force tier" (PLAN.md step 15): every resolved room plays this tier or failure, whatever the answer was.
 * - "Force boss" (step 17): the boss fight ends in this win or loss, whatever the GS.
 */

export function devChoice<T extends string>(key: string, values: readonly T[]) {
  const read = (): T | null => {
    if (!devToolsEnabled()) return null;
    const value = window.sessionStorage.getItem(key);
    return (values as readonly string[]).includes(value ?? "") ? (value as T) : null;
  };
  const set = (value: T | null): void => {
    if (!devToolsEnabled()) return;
    if (value) window.sessionStorage.setItem(key, value);
    else window.sessionStorage.removeItem(key);
    window.dispatchEvent(new Event(key));
  };
  const subscribe = (onChange: () => void) => {
    window.addEventListener(key, onChange);
    return () => window.removeEventListener(key, onChange);
  };
  /** The forced value, or null (always null outside `npm run dev`). */
  const useValue = (): T | null => useSyncExternalStore(subscribe, read, () => null);
  return { set, useValue };
}

const reveal = devChoice<ForcedReveal>("loot-drop:dev-forced-reveal", FORCED_REVEALS);
export const setForcedReveal = reveal.set;
export const useForcedReveal = reveal.useValue;

export const FORCED_BOSS = ["win", "loss"] as const;
export type ForcedBoss = (typeof FORCED_BOSS)[number];
const boss = devChoice<ForcedBoss>("loot-drop:dev-forced-boss", FORCED_BOSS);
export const setForcedBoss = boss.set;
export const useForcedBoss = boss.useValue;
