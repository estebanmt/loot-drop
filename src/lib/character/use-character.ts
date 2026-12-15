"use client";

import { useCallback, useSyncExternalStore } from "react";

import { setDevLook, useDevLookId } from "@/lib/dev/dev-look";
import { browserStore, notifyStorage, STORAGE_EVENT } from "@/lib/plays/storage";

import { DEFAULT_LOOK, type LookId } from "./looks";
import { loadSavedLook, saveLook } from "./saved";

/**
 * The player's character on the home (PLAN.md step 28): the saved choice, kept in sync across tabs, and a way to
 * change it. Under `npm run dev` the dev bar's "Character" wins while it's set; choosing here clears it.
 */

const subscribe = (onChange: () => void) => {
  window.addEventListener(STORAGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(STORAGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
};

/** The saved choice (the regular adventurer on the server and on a first visit). */
export function useSavedLook(): LookId {
  return useSyncExternalStore(subscribe, () => loadSavedLook(browserStore()), () => DEFAULT_LOOK);
}

export function useCharacter(): { lookId: LookId; saved: LookId; choose: (id: LookId) => void } {
  const saved = useSavedLook();
  const dev = useDevLookId();
  const choose = useCallback((id: LookId) => {
    saveLook(browserStore(), id);
    setDevLook(null);
    notifyStorage();
  }, []);
  return { lookId: dev ?? saved, saved, choose };
}
