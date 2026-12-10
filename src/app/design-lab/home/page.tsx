import type { Metadata } from "next";

import { HomeLab } from "@/components/design-lab/home/lab";
import { isHomeId } from "@/components/design-lab/home/layouts";
import { isLookId, isSampleId } from "@/components/design-lab/home/samples";
import { isLocale } from "@/i18n";

export const metadata: Metadata = { title: "Home lab · Loot Drop" };

/**
 * Design lab: the home screen and mode select (PLAN.md step 20, spec §2, §3). `?live=<home>` shows one home as a
 * whole page on the real device (`&sample=fresh|one-done|both-done|playing`, `&lang=en`, `&reduced=1`,
 * `&look=<look id>`). Dev only (guard in `../layout.tsx`).
 */
export default async function HomeLabPage(props: PageProps<"/design-lab/home">) {
  const q = await props.searchParams;
  if (isHomeId(q.live)) {
    return (
      <HomeLab
        live={{
          home: q.live,
          sample: isSampleId(q.sample) ? q.sample : "fresh",
          locale: isLocale(q.lang) ? q.lang : "es-CL",
          reduced: q.reduced === "1",
          look: isLookId(q.look) ? q.look : "adventurer",
        }}
      />
    );
  }
  return (
    <main className="mx-auto w-full max-w-[2300px] space-y-4 p-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Design lab · Home screen and mode select</h1>
        <p className="max-w-4xl text-sm text-muted-foreground">
          Eight homes (spec §2, §3); F and G follow your sketch (the camp by the castle), and H combines G&rsquo;s top with F&rsquo;s bottom. Each shows the game&rsquo;s name, the puzzle number, the countdown to the next puzzle, both modes with
          their one-line rules and today&rsquo;s state (not started, in progress, or finished with the GS and the outcome), the stats button
          (the game&rsquo;s modal, with this browser&rsquo;s history), the language switch and the IGDB credit. A and D–H have a place for
          step 28&rsquo;s character picker: &ldquo;change&rdquo; under the adventurer cycles the looks here. Buttons stay in the lab (a
          mode&rsquo;s button says where it would go). Each frame scrolls like the phone would. <strong>H was chosen (DECISIONS L7)</strong>{" "}
          and is the game&rsquo;s own home since step 21, drawing the sample; the look arrows are the lab&rsquo;s until step 28.
        </p>
      </header>
      <HomeLab live={null} />
    </main>
  );
}
