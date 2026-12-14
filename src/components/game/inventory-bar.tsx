import { ItemIcon } from "@/components/scene/item-icon";
import type { Dictionary } from "@/i18n";
import { slotLabel, tierLabel } from "@/lib/items/names";
import type { RoomView } from "@/lib/runs/views";
import type { Locale } from "@/lib/site";

import { TIER_BORDER, TIER_TEXT } from "./tier-style";

/** The 7 item slots with their pixel-art icons, filling as the run goes (spec §10.1; layout comes in step 12). */
export function InventoryBar({
  rooms,
  currentRoom,
  locale,
  dict,
}: {
  rooms: readonly RoomView[];
  currentRoom: number | null;
  locale: Locale;
  dict: Dictionary;
}) {
  return (
    <ol className="grid grid-cols-7 gap-1" data-testid="inventory">
      {rooms.map((r) => {
        const tier = r.status === "correct" && r.tier ? r.tier : null;
        const empty = r.status === "wrong" || r.status === "timeout";
        const slot = slotLabel(r.slot, locale);
        const label = tier ? (r.itemName?.[locale] ?? `${tierLabel(tier, locale)} · ${slot}`) : `${slot}: ${empty ? dict.run.empty : dict.run.pending}`;
        return (
          <li
            key={r.room}
            data-status={r.status}
            data-tier={r.tier ?? ""}
            title={label}
            className={`flex flex-col items-center justify-center gap-0.5 rounded border bg-[#211b30] p-1 text-center text-[10px] leading-tight sm:text-xs ${
              tier ? TIER_BORDER[tier] : empty ? "border-zinc-800 opacity-60" : "border-dashed border-zinc-700"
            } ${r.room === currentRoom ? "ring-2 ring-foreground/60" : ""}`}
          >
            <ItemIcon slot={r.slot} tier={tier} pixel={3} label={label} glow={tier === "legendary" || tier === "epic"} pips className="h-auto w-full max-w-[42px]" />
            <span className={tier ? TIER_TEXT[tier] : "text-muted-foreground"}>{tier ? tierLabel(tier, locale) : empty ? dict.run.empty : slot}</span>
          </li>
        );
      })}
    </ol>
  );
}
