import type { Metadata } from "next";

import { AdventurerLooksLab } from "@/components/design-lab/adventurers/lab";

export const metadata: Metadata = { title: "Adventurer looks lab · Loot Drop" };

/** Design lab: the new adventurer looks (docs/ADVENTURER_LOOKS_BRIEF.md) in any loadout. Dev only (`../layout.tsx`). */
export default function AdventurerLooksLabPage() {
  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-4 p-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Design lab · Adventurer looks</h1>
        <p className="max-w-4xl text-sm text-muted-foreground">
          The looks players will choose from, read straight from <code>docs/adventurers/&lt;id&gt;.json</code>: edit a look there
          and reload. Every look uses the same poses, hand positions and slot letters as the current adventurer, so the shared
          sword and shield fit and loot recolours it the same way. Pick a look, dress it with the presets or slot by slot, and
          compare every look in the same gear. Not wired into the game yet.
        </p>
      </header>
      <AdventurerLooksLab />
    </main>
  );
}
