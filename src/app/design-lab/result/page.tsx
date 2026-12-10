import type { Metadata } from "next";

import { ResultLab } from "@/components/design-lab/result/lab";
import { isLayoutId } from "@/components/design-lab/result/layouts";
import { isSampleId } from "@/components/design-lab/result/samples";
import { isLocale } from "@/i18n";

export const metadata: Metadata = { title: "Result lab · Loot Drop" };

/**
 * Design lab: the result screen and character sheet (PLAN.md step 18, spec §8). `?live=<layout>` shows one layout
 * as a whole page on the real device (`&sample=normal-win|normal-loss|hardcore-win|hardcore-loss`, `&lang=en`,
 * `&reduced=1`). Dev only (guard in `../layout.tsx`).
 */
export default async function ResultLabPage(props: PageProps<"/design-lab/result">) {
  const q = await props.searchParams;
  if (isLayoutId(q.live)) {
    return (
      <ResultLab
        live={{
          layout: q.live,
          sample: isSampleId(q.sample) ? q.sample : "normal-win",
          locale: isLocale(q.lang) ? q.lang : "es-CL",
          reduced: q.reduced === "1",
        }}
      />
    );
  }
  return (
    <main className="mx-auto w-full max-w-[1800px] space-y-4 p-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Design lab · Result screen and character sheet</h1>
        <p className="max-w-4xl text-sm text-muted-foreground">
          Four layouts for the screen after the boss (spec §8): the adventurer wearing the seven items, each named in its tier&rsquo;s
          colour (empty slots too), the GS against the boss&rsquo;s requirement, the outcome, each room&rsquo;s reveal (the
          player&rsquo;s answer and tier, the 3 most common and 3 of the rarest valid answers; sample data here, real in step 19), the
          share button with the share text, the countdown and the other mode. Each frame scrolls like the phone would. Wrong answers
          show where step 19&rsquo;s &ldquo;I think this was correct&rdquo; goes. Pick one, or a mix.
        </p>
      </header>
      <ResultLab live={null} />
    </main>
  );
}
