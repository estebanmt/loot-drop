import type { Metadata } from "next";

import { handFont as hand, pixelFont as pixel, roundedFont as rounded } from "@/components/design-lab/art-style/fonts";
import { ArtStyleLab } from "@/components/design-lab/art-style/lab";

export const metadata: Metadata = { title: "Art style lab · Loot Drop" };

/** Design lab: art style (PLAN.md step 10, spec §10.2). Dev only (guard in `../layout.tsx`). */
export default function ArtStyleLabPage() {
  return (
    <main className={`mx-auto w-full max-w-6xl space-y-4 p-4 ${pixel.variable} ${rounded.variable} ${hand.variable}`}>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Design lab · Art style</h1>
        <p className="text-sm text-muted-foreground">
          Four original styles, all drawn in code, on the same room: the adventurer (idle or walking), the chest, the item rising
          with its tier glow (Legendary adds rays), the door, torches and the category banner. Below each room, one item per tier.
        </p>
      </header>
      <ArtStyleLab />
      <footer className="border-t pt-3 text-xs text-muted-foreground">
        Credits: every shape is drawn in code for Loot Drop. Fonts from Google Fonts under the SIL Open Font License: Press Start 2P
        (CodeMan38), Fredoka (Milena Brandão, Hafontia), Patrick Hand (Patrick Wagesreiter).
      </footer>
    </main>
  );
}
