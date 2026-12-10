"use client";

import { useEffect, useState } from "react";

import type { LOOK_DATA } from "./look-data";
import { REGULAR_LOOK, type Look, type LookId } from "./looks";

/**
 * A look's art, loaded on demand (PLAN.md step 28): the other nine looks' pixels stay out of the page until one is
 * asked for, so a player who never turns the home's arrows never downloads them.
 */

type LookData = typeof LOOK_DATA;
let loading: Promise<LookData> | null = null;

/** Starts loading the looks' art (once); the home calls it as a pointer or focus reaches its arrows. */
export function preloadLooks(): Promise<LookData> {
  loading ??= import("./look-data").then((m) => m.LOOK_DATA);
  return loading;
}

/** The look to draw: `id`'s once its art has loaded, the regular adventurer until then. */
export function useLook(id: LookId | null): Look {
  const [data, setData] = useState<LookData | null>(null);
  const extra = id !== null && id !== "adventurer";
  useEffect(() => {
    if (extra && !data) void preloadLooks().then(setData);
  }, [extra, data]);
  return (extra && data?.[id]) || REGULAR_LOOK;
}
