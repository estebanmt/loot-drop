import type { ComponentType } from "react";

import { CardsLayout } from "./cards";
import { InventoryLayout } from "./inventory";
import { ReceiptLayout } from "./receipt";
import type { LayoutProps } from "./shared";
import { SheetLayout } from "./sheet";

/** The result-screen lab's four layouts (PLAN.md step 18), with what each does well and badly. */

export const LAYOUT_IDS = ["sheet", "inventory", "receipt", "cards"] as const;
export type LayoutId = (typeof LAYOUT_IDS)[number];
export const isLayoutId = (v: unknown): v is LayoutId => LAYOUT_IDS.includes(v as LayoutId);

export const LAYOUTS: { id: LayoutId; letter: string; title: string; Component: ComponentType<LayoutProps>; summary: string; good: string[]; bad: string[] }[] = [
  {
    id: "sheet",
    letter: "A",
    title: "Character sheet",
    Component: SheetLayout,
    summary: "The adventurer as a paper doll, the body's slots down one side and the hands' down the other, each named in its tier colour. Room by room below, each row opening to its reveal.",
    good: ["Reads as an RPG at once: the gear is on the body", "Every item's name is on the first screen", "Reveal rows stay short until opened"],
    bad: ["Long item names wrap to 3–4 lines on phones", "Reveals take a tap each"],
  },
  {
    id: "inventory",
    letter: "B",
    title: "Inventory grid",
    Component: InventoryLayout,
    summary: "An inventory: portrait and score on top, eight cells (the seven items and the boss). Tap a cell for its details: the item, category, answer and reveal; the boss shows each strike.",
    good: ["Most compact: the whole run fits above the fold", "Boss cell explains the fight strike by strike", "Feels like a game menu"],
    bad: ["One reveal at a time", "Names are small under the cells; the details pane carries them"],
  },
  {
    id: "receipt",
    letter: "C",
    title: "Loot receipt",
    Component: ReceiptLayout,
    summary: "The run printed as a receipt on parchment: a line per room (slot, item, GS), the category in small print, answers folded under each line, the total against the boss's price, and a rubber stamp.",
    good: ["The most distinctive and shareable look", "The sum is explicit: lines, total, price", "Prints in, then the stamp lands"],
    bad: ["Light paper breaks from the dark dungeon", "Long page; the share button is at the bottom", "The doll is small on phones"],
  },
  {
    id: "cards",
    letter: "D",
    title: "Card per room",
    Component: CardsLayout,
    summary: "The boss room as the fight ended, the outcome and score, then a card per room with the item, category, answer and reveal always open. The share button is docked at the bottom on phones.",
    good: ["Every reveal visible without a tap", "Ties back to the fight just seen", "Share always in reach (docked)"],
    bad: ["Longest page by far", "No single view of the whole loadout's names"],
  },
];
