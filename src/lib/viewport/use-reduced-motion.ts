"use client";

import { createContext, createElement, useContext, useSyncExternalStore, type ReactNode } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

const Override = createContext<boolean | null>(null);

/** The design labs' "reduced motion" switch: the components inside play as if the device asked for it (or not). */
export function ReducedMotionOverride({ reduced, children }: { reduced: boolean; children: ReactNode }) {
  return createElement(Override.Provider, { value: reduced }, children);
}

/** Whether the device asks for reduced motion (spec §10.1: then rooms change with simple fades). */
export function useReducedMotion(): boolean {
  const override = useContext(Override);
  const real = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
  return override ?? real;
}
