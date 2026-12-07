"use client";

import { useSyncExternalStore } from "react";

import { FORCED_REVEALS, type ForcedReveal } from "@/components/scene/sequence";

import { devToolsEnabled } from "./guard";

/**
 * Dev "force tier" (PLAN.md step 15, `npm run dev` only): every resolved room plays this tier or failure, whatever
 * the answer was, to preview the reveals in a real room. Only the animation and the outcome's label change; the
 * server's result, the inventory and the score stay real. Kept for the tab's session.
 */

const KEY = "loot-drop:dev-forced-reveal";
const EVENT = "loot-drop:dev-forced-reveal";

function read(): ForcedReveal | null {
  if (!devToolsEnabled()) return null;
  const value = window.sessionStorage.getItem(KEY);
  return (FORCED_REVEALS as readonly string[]).includes(value ?? "") ? (value as ForcedReveal) : null;
}

export function setForcedReveal(value: ForcedReveal | null): void {
  if (!devToolsEnabled()) return;
  if (value) window.sessionStorage.setItem(KEY, value);
  else window.sessionStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}

/** The forced reveal, or null (always null outside `npm run dev`). */
export function useForcedReveal(): ForcedReveal | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
