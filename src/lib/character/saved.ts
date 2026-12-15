import type { KeyValueStore } from "@/lib/plays/storage";

import { DEFAULT_LOOK, toLookId, type LookId } from "./looks";

/**
 * The character a player chose (PLAN.md step 28), kept in this browser next to the anonymous player id. No accounts:
 * it never leaves the device except as the look of a new run. Anything unknown or malformed reads as the regular
 * adventurer, so a first visit (nothing saved) starts as the regular one too.
 */

export const LOOK_KEY = "loot-drop:look";

export function loadSavedLook(store: KeyValueStore): LookId {
  try {
    return toLookId(store.getItem(LOOK_KEY));
  } catch {
    return DEFAULT_LOOK;
  }
}

/** Saves the choice; the regular adventurer is saved too, so the key says the player has chosen. */
export function saveLook(store: KeyValueStore, id: LookId): void {
  try {
    store.setItem(LOOK_KEY, id);
  } catch {
    // Storage full or blocked: the choice lasts for this page only.
  }
}
