"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { Look } from "@/components/scene/looks";
import { useLookOrRegular } from "@/components/scene/use-look";
import { useDevLookId } from "@/lib/dev/dev-look";

import { DEFAULT_LOOK, type LookId } from "./looks";

/**
 * The run's character (PLAN.md step 28): the play page provides the look its run was created with, and the room
 * scene, the boss fight and the result screen's doll draw it, whatever the home's choice is now. Outside a run (the
 * labs) it's the regular adventurer. Under `npm run dev` the dev bar's "Character" wins.
 */
const RunLook = createContext<LookId>(DEFAULT_LOOK);

export function RunCharacter({ look, children }: { look: LookId; children: ReactNode }) {
  return <RunLook.Provider value={look}>{children}</RunLook.Provider>;
}

export function useRunCharacter(): Look {
  const dev = useDevLookId();
  const run = useContext(RunLook);
  return useLookOrRegular(dev ?? run);
}
