import type { Metadata } from "next";

import { NamePlateLab } from "@/components/design-lab/name-plate/lab";
import { isPlateOption } from "@/components/design-lab/name-plate/options";
import { isLocale } from "@/i18n";

export const metadata: Metadata = { title: "Name plate lab · Loot Drop" };

/**
 * Design lab: the character's name plate over the adventurer (step 28, after L9). Three styles on the scene's pixel
 * grid, and the first version, on the game's own home. `?live=plank|ribbon|scroll|flat` shows one as a whole page on
 * the real device (`&lang=en`, `&reduced=1`). Dev only (guard in `../layout.tsx`).
 */
export default async function NamePlateLabPage(props: PageProps<"/design-lab/name-plate">) {
  const q = await props.searchParams;
  if (isPlateOption(q.live)) {
    return <NamePlateLab live={{ option: q.live, locale: isLocale(q.lang) ? q.lang : "es-CL", reduced: q.reduced === "1" }} />;
  }
  return (
    <main className="mx-auto w-full max-w-[2300px] space-y-4 p-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Design lab · Name plate</h1>
        <p className="max-w-4xl text-sm text-muted-foreground">
          The character&rsquo;s name over the adventurer after each change (step 28). Each frame is the game&rsquo;s own home with one style; use the
          arrows, tap the adventurer or the buttons under each frame. The plate&rsquo;s frame is drawn on the scene&rsquo;s pixel grid and the name is
          Jersey 10 at the sign&rsquo;s size. The gallery at the bottom shows every character&rsquo;s plate.
        </p>
      </header>
      <NamePlateLab live={null} />
    </main>
  );
}
