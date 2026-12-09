import type { Metadata } from "next";

import { BossLab } from "@/components/design-lab/boss/lab";

export const metadata: Metadata = { title: "Boss lab · Loot Drop" };

/** Design lab: the boss encounter after room 7, win and loss, decided by GS (PLAN.md step 16). Dev only (`../layout.tsx`). */
export default function BossLabPage() {
  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-4 p-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Design lab · Boss encounter</h1>
        <p className="max-w-4xl text-sm text-muted-foreground">
          Four ways to fight the boss after room 7, each 2–4 s (spec §10.1). The outcome always follows from GS: at or above the
          boss&rsquo;s requirement wins, below loses, exactly as the server decides it. Pick a GS with the slider or a quick pick
          (a rout and a near thing on each side); the adventurer wears a loadout that adds up to it, so the gear on screen is the gear
          that counts. Every encounter shows how close the fight was, not only who won. B (strike exchange) was chosen (DECISIONS L4) and plays the game&rsquo;s own code; the others stay for comparison. Step 17 adds the boss looks to choose from.
        </p>
      </header>
      <BossLab />
    </main>
  );
}
