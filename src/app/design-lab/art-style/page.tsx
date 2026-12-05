import type { Metadata } from "next";
import Link from "next/link";

import { handFont as hand, pixelFont as pixel, roundedFont as rounded } from "@/components/design-lab/art-style/fonts";
import { KitGallery } from "@/components/design-lab/art-style/kit-gallery";
import { ArtStyleLab } from "@/components/design-lab/art-style/lab";

export const metadata: Metadata = { title: "Art style lab · Loot Drop" };

/**
 * Design lab: art style (PLAN.md step 10, spec §10.2), and with `?kit=1` the pixel-art kit built from the chosen
 * option (step 11, DECISIONS L1). Dev only (guard in `../layout.tsx`).
 */
export default async function ArtStyleLabPage(props: PageProps<"/design-lab/art-style">) {
  const kit = (await props.searchParams).kit === "1";
  return (
    <main className={`mx-auto w-full max-w-6xl space-y-4 p-4 ${pixel.variable} ${rounded.variable} ${hand.variable}`}>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{kit ? "Pixel-art kit" : "Design lab · Art style"}</h1>
        <p className="text-sm text-muted-foreground">
          {kit
            ? "Every asset of the chosen style (DECISIONS L1), drawn in code: adventurer poses, chests, the 7 slot items in every tier, the room kit and a boss placeholder."
            : "Four original styles, all drawn in code, on the same room. Pixel art (option 1) was chosen (DECISIONS L1)."}{" "}
          <Link href={kit ? "?" : "?kit=1"} className="underline underline-offset-4">
            {kit ? "Back to the four options" : "Open the pixel-art kit"}
          </Link>
        </p>
      </header>
      {kit ? <KitGallery /> : <ArtStyleLab />}
      <footer className="border-t pt-3 text-xs text-muted-foreground">
        Credits: every shape is drawn in code for Loot Drop. Fonts from Google Fonts under the SIL Open Font License: Press Start 2P
        (CodeMan38), Fredoka (Milena Brandão, Hafontia), Patrick Hand (Patrick Wagesreiter).
      </footer>
    </main>
  );
}
