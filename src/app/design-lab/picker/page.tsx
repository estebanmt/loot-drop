import type { Metadata } from "next";

import { PickerLab } from "@/components/design-lab/picker/lab";
import { isOptionId } from "@/components/design-lab/picker/options";
import { isLocale } from "@/i18n";

export const metadata: Metadata = { title: "Character picker lab · Loot Drop" };

/**
 * Design lab: where step 28's character picker lives (PLAN.md step 28, DECISIONS L7). Three options on the game's own
 * home. `?live=a|b|c` shows one as a whole page on the real device (`&lang=en`, `&reduced=1`). Dev only (guard in
 * `../layout.tsx`).
 */
export default async function PickerLabPage(props: PageProps<"/design-lab/picker">) {
  const q = await props.searchParams;
  if (isOptionId(q.live)) {
    return <PickerLab live={{ option: q.live, locale: isLocale(q.lang) ? q.lang : "es-CL", reduced: q.reduced === "1" }} />;
  }
  return (
    <main className="mx-auto w-full max-w-[2300px] space-y-4 p-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Design lab · Character picker</h1>
        <p className="max-w-4xl text-sm text-muted-foreground">
          Where players choose their adventurer (step 28). Each frame is the game&rsquo;s own home (L7) with a picker added; the choice here isn&rsquo;t
          saved. The names and lines are proposals (table at the bottom).
        </p>
      </header>
      <PickerLab live={null} />
    </main>
  );
}
