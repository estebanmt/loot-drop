import type { Metadata } from "next";

import { ChestLab } from "@/components/design-lab/chest/lab";

export const metadata: Metadata = { title: "Chest lab · Loot Drop" };

/**
 * Design lab: chest opening and item reveal per tier, the flight to the slot and the two failures (PLAN.md
 * step 14). Dev only (guard in `../layout.tsx`).
 */
export default function ChestLabPage() {
  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-4 p-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Design lab · Chest opening and item reveal</h1>
        <p className="max-w-4xl text-sm text-muted-foreground">
          Five animation sets in the pixel-art style (E combines D with parts of C). The buttons play a tier or a failure on all of them at once; each set can
          replay on its own. Every set fits the room-to-room budget (2.5 s, D37): the chest opens and the item holds for
          1.15 s, then flies to its slot while the adventurer walks out. Legendary gets the biggest effect within that time;
          the &ldquo;extra time&rdquo; option shows what more would cost.
        </p>
      </header>
      <ChestLab />
    </main>
  );
}
