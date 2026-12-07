"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";

import { viewportBox, type ViewportBox } from "./geometry";

/**
 * The visible area above the on-screen keyboard, from `window.visualViewport` (PLAN.md step 12). The room screen
 * sizes itself to this box so the answer input stays above the keyboard. The design lab's phone frames provide a
 * simulated box through `ViewportOverride`, so the lab and the game run the same layout code.
 */

const Override = createContext<ViewportBox | null>(null);

export function ViewportOverride({ box, children }: { box: ViewportBox; children: ReactNode }) {
  return <Override.Provider value={box}>{children}</Override.Provider>;
}

let cached: ViewportBox | null = null;
let cachedKey = "";

function read(): ViewportBox {
  const vv = window.visualViewport;
  const box = viewportBox(
    { width: window.innerWidth, height: window.innerHeight },
    vv ? { width: vv.width, height: vv.height, offsetTop: vv.offsetTop } : null,
  );
  const key = `${box.width}x${box.height}+${box.offsetTop}/${box.keyboard}`;
  if (key !== cachedKey) {
    cachedKey = key;
    cached = box;
  }
  return cached!;
}

function subscribe(onChange: () => void) {
  const vv = window.visualViewport;
  vv?.addEventListener("resize", onChange);
  vv?.addEventListener("scroll", onChange);
  window.addEventListener("resize", onChange);
  return () => {
    vv?.removeEventListener("resize", onChange);
    vv?.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
  };
}

const SERVER_BOX: ViewportBox = { width: 390, height: 844, offsetTop: 0, keyboard: 0 };

/** The simulated box inside a lab frame, otherwise the real visual viewport. */
export function useViewportBox(): ViewportBox {
  const override = useContext(Override);
  const real = useSyncExternalStore(subscribe, read, () => SERVER_BOX);
  return override ?? real;
}

/** The layout viewport height the box is measured against (the frame's in the lab). */
export function useLayoutHeight(): number {
  const override = useContext(Override);
  const real = useSyncExternalStore(
    subscribe,
    () => window.innerHeight,
    () => SERVER_BOX.height,
  );
  return override ? override.height + override.keyboard + override.offsetTop : real;
}
