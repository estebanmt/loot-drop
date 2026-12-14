import type { Metadata } from "next";

import { TiersLab } from "@/components/design-lab/tiers/lab";

export const metadata: Metadata = { title: "Tier marks lab · Loot Drop" };

/**
 * Design lab: tiers shown by more than colour (PLAN.md step 26, accessibility). Three marks on every surface that
 * shows a tier by colour only, with a colour-blindness preview. Dev only (guard in `../layout.tsx`).
 */
export default function TiersLabPage() {
  return (
    <main className="mx-auto w-full max-w-[1800px] space-y-4 p-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Design lab · Tier marks</h1>
        <p className="max-w-4xl text-sm text-muted-foreground">
          Step 26: a tier must read without its colour. The same run (every tier, two empty slots) on each surface that shows the tier by
          colour alone today. The colour stays; each option adds a mark. Try the colour-blindness filters.
        </p>
      </header>
      <TiersLab />
    </main>
  );
}
