"use client";

import { useLayoutHeight, useViewportBox } from "@/lib/viewport/use-viewport-box";
import { keyboardOpen } from "@/lib/viewport/geometry";

import { AnswerBox, CategoryBanner, CategoryText, Inventory, RoomLabel, TimerBar, TimerRing, type LabState } from "./hud";
import { PixelStage } from "./stage";

/**
 * The four room layouts of the lab (PLAN.md step 12). Each fills the visible area that `useViewportBox` reports
 * (the visual viewport above the keyboard), and switches to its desktop arrangement on the box's width, not
 * on media queries, so the lab's frames and a real device behave the same.
 */

import type { LayoutId } from "./ids";

export type { LayoutId };

export const WIDE_FROM = 768;

function useArea() {
  const box = useViewportBox();
  const layoutHeight = useLayoutHeight();
  return { box, wide: box.width >= WIDE_FROM, keyboard: keyboardOpen(box, layoutHeight) };
}

/** A · Scene on top, input docked at the bottom (above the keyboard), suggestions open upwards over the scene. */
function Stacked({ s }: { s: LabState }) {
  const { wide, keyboard } = useArea();
  return (
    <div className={`flex h-full flex-col bg-[#120e19] ${wide ? "mx-auto max-w-3xl" : ""}`}>
      <div className="flex items-center justify-between gap-2 px-2 py-1.5">
        <RoomLabel s={s} />
        <Inventory s={s} pixel={wide ? 3 : 2} />
      </div>
      <PixelStage
        className="flex-1"
        fit="contain"
        overlay={<CategoryBanner s={s} className={`absolute top-2 right-0 left-0 ${wide ? "w-[60%]" : "w-[88%]"}`} />}
      />
      <div className={`flex items-center gap-2 px-3 ${keyboard ? "py-2" : "pt-2 pb-4"}`}>
        <AnswerBox s={s} drop="up" max={keyboard ? 3 : 5} className="flex-1" />
        <TimerRing s={s} size={44} />
      </div>
    </div>
  );
}

/** B · The room fills the screen; HUD floats over it (inventory and timer on top, input at the bottom). */
function Overlay({ s }: { s: LabState }) {
  const { wide, keyboard } = useArea();
  return (
    <div className="relative h-full">
      <PixelStage className="absolute inset-0" fit="width" anchor="bottom" />
      <div className="absolute inset-x-0 top-0 flex items-start gap-2 bg-gradient-to-b from-black/70 to-transparent p-2 pb-6">
        <div className="flex-1 space-y-1.5">
          <Inventory s={s} pixel={wide ? 3 : 2} className="justify-start" />
          <RoomLabel s={s} />
        </div>
        <TimerRing s={s} size={wide ? 56 : 46} />
      </div>
      <CategoryBanner s={s} className={`absolute right-0 left-0 ${keyboard ? "top-[72px]" : "top-[92px]"} ${wide ? "w-[44%]" : "w-[86%]"}`} />
      <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pt-8 ${keyboard ? "pb-2" : "pb-5"}`}>
        <AnswerBox s={s} drop="up" max={keyboard ? 3 : 5} dark className={wide ? "mx-auto max-w-lg" : ""} />
      </div>
    </div>
  );
}

/** C · Desktop: scene left, side panel right. Phone: small scene on top, panel below with the input high up. */
function Split({ s }: { s: LabState }) {
  const { wide, keyboard } = useArea();
  if (wide) {
    return (
      <div className="flex h-full bg-[#120e19]">
        <PixelStage className="flex-1" fit="contain" />
        <aside className="flex w-[360px] shrink-0 flex-col gap-4 border-l border-white/10 p-5">
          <RoomLabel s={s} />
          <CategoryText s={s} large />
          <TimerBar s={s} />
          <AnswerBox s={s} drop="down" />
          <div className="mt-auto">
            <Inventory s={s} layout="column" pixel={2} />
          </div>
        </aside>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col bg-[#120e19]">
      {!keyboard && <PixelStage className="min-h-[150px] flex-1" fit="contain" />}
      <div className={`flex shrink-0 flex-col gap-2 p-3 ${keyboard ? "flex-1" : ""}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <RoomLabel s={s} />
            <CategoryText s={s} />
          </div>
          <TimerRing s={s} size={42} />
        </div>
        <AnswerBox s={s} drop="down" max={keyboard ? 3 : 5} />
        <Inventory s={s} pixel={2} className="mt-auto" />
      </div>
    </div>
  );
}

/** D · A compact card: a thin strip of the room, the category large, ring timer and input; no scene with the keyboard. */
function Card({ s }: { s: LabState }) {
  const { wide, keyboard } = useArea();
  const card = (
    <div className={`flex flex-col rounded-xl border border-white/15 bg-[#17131f] shadow-2xl ${wide ? "w-[460px]" : "w-full"}`}>
      {!keyboard && <PixelStage className={`rounded-t-xl ${wide ? "h-[210px]" : "h-[160px] shrink-0"}`} fit="cover" anchor="bottom" />}
      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between">
          <RoomLabel s={s} />
          <Inventory s={s} pixel={2} />
        </div>
        <div className="flex items-center gap-3">
          <CategoryText s={s} large className="flex-1" />
          <TimerRing s={s} size={52} />
        </div>
        <AnswerBox s={s} drop="down" max={keyboard ? 3 : 5} />
      </div>
    </div>
  );
  if (!wide) return <div className={`flex h-full flex-col p-2 ${keyboard ? "" : "justify-center"}`}>{card}</div>;
  return (
    <div className="relative flex h-full items-center justify-center">
      <PixelStage className="absolute inset-0 opacity-40" fit="cover" />
      <div className="relative">{card}</div>
    </div>
  );
}

export const LAYOUTS: { id: LayoutId; title: string; Component: (p: { s: LabState }) => React.ReactNode; notes: { good: string[]; bad: string[] } }[] = [
  {
    id: "stacked",
    title: "A · Stacked: scene on top, input docked low",
    Component: Stacked,
    notes: {
      good: ["The input always sits right above the keyboard, where the thumb is", "The whole room stays visible, it just shrinks a scale step", "Same arrangement on every device"],
      bad: ["Suggestions open upwards over the scene and the banner", "On a small phone with the keyboard the room gets small (2×)"],
    },
  },
  {
    id: "overlay",
    title: "B · Full-bleed scene, overlay HUD",
    Component: Overlay,
    notes: {
      good: ["The most game-like: the room spans the screen, the biggest scale on phones (4×)", "HUD on gradients keeps the art behind it"],
      bad: ["Crops a few columns at the sides; on desktop the top of the wall", "Text over art needs gradients to stay readable", "Suggestions cover the room with the keyboard open"],
    },
  },
  {
    id: "split",
    title: "C · Split panel (desktop) / panel below (phone)",
    Component: Split,
    notes: {
      good: ["Desktop: big room left, calm reading panel right with named slots", "Phone: input high up, suggestions drop down into free space"],
      bad: ["Phone with keyboard hides the room completely", "Two different arrangements to build and test"],
    },
  },
  {
    id: "card",
    title: "D · Compact card",
    Component: Card,
    notes: {
      good: ["Biggest, clearest category text", "Simple to build; fits even the smallest phone with the keyboard"],
      bad: ["The room is a thin strip, the adventurer's walk is barely visible", "Feels more like a quiz app than a dungeon"],
    },
  },
];
