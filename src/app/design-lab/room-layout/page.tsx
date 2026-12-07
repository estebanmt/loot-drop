import type { Metadata } from "next";

import { RoomLayoutLab } from "@/components/design-lab/room-layout/lab";
import { isLayoutId } from "@/components/design-lab/room-layout/ids";

export const metadata: Metadata = { title: "Room layout lab · Loot Drop" };

/**
 * Design lab: room layout and HUD on phone (with and without the keyboard) and desktop (PLAN.md step 12).
 * `?live=<layout>` shows one layout full screen on the real device. Dev only (guard in `../layout.tsx`).
 */
export default async function RoomLayoutLabPage(props: PageProps<"/design-lab/room-layout">) {
  const live = (await props.searchParams).live;
  if (isLayoutId(live)) return <RoomLayoutLab live={live} />;
  return (
    <main className="mx-auto w-full max-w-[1800px] space-y-4 p-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Design lab · Room layout and HUD</h1>
        <p className="max-w-4xl text-sm text-muted-foreground">
          Four layouts with the banner, chest, door, timer, input and inventory. Each one fills the area above the keyboard,
          measured the way the game will measure it (<code>window.visualViewport</code>); the phone frames simulate that area.
          The room is drawn at whole-number scales only (the badge in each corner). To try the real keyboard, open a layout
          full screen on your phone.
        </p>
      </header>
      <RoomLayoutLab live={null} />
    </main>
  );
}
