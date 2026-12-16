import type { Metadata } from "next";

import { RoomAdvanceLab } from "@/components/design-lab/room-advance/lab";
import { isLocale } from "@/i18n";

export const metadata: Metadata = { title: "Room advance lab · Loot Drop" };

/**
 * Design lab: a confirmation between rooms (step 29, DECISIONS L11). The chosen design on the game's own room screen,
 * which plays against a pretend server (no database). `?live=1` shows it as a whole page on the real device
 * (`&lang=en`, `&reduced=1`): type a real game, and the lab's bar says what it gives. Dev only (guard in `../layout.tsx`).
 */
export default async function RoomAdvanceLabPage(props: PageProps<"/design-lab/room-advance">) {
  const q = await props.searchParams;
  if (q.live === "1") {
    return <RoomAdvanceLab live={{ locale: isLocale(q.lang) ? q.lang : "es-CL", reduced: q.reduced === "1" }} />;
  }
  return (
    <main className="mx-auto w-full max-w-[2300px] space-y-4 p-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Design lab · A confirmation between rooms</h1>
        <p className="max-w-4xl text-sm text-muted-foreground">
          After a room resolves, the game waits until the player goes on, and only then starts the next room and its timer (step 29). Each frame is the
          game&rsquo;s own room screen, playing against a pretend server: use the bar to answer on every frame at once (each outcome), then &ldquo;Go
          on&rdquo;, or play inside a frame (Enter, or tap the button or the door).
        </p>
      </header>
      <RoomAdvanceLab live={null} />
    </main>
  );
}
