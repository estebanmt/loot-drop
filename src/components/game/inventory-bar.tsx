import type { Dictionary } from "@/i18n";
import { slotLabel, tierLabel } from "@/lib/items/names";
import type { RoomView } from "@/lib/runs/views";
import type { Locale } from "@/lib/site";

import { TIER_BORDER, TIER_TEXT } from "./tier-style";

/** The 7 item slots, filling as the run goes (spec §10.1). Plain until the HUD design lab (step 11). */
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
        const filled = r.status === "correct" && r.tier;
        const empty = r.status === "wrong" || r.status === "timeout";
        return (
          <li
            key={r.room}
            data-status={r.status}
            data-tier={r.tier ?? ""}
            title={r.itemName?.[locale]}
            className={`flex min-h-14 flex-col items-center justify-center rounded border p-1 text-center text-[10px] leading-tight sm:text-xs ${
              filled ? TIER_BORDER[r.tier!] : empty ? "border-zinc-700 bg-zinc-900" : "border-dashed border-zinc-700"
            } ${r.room === currentRoom ? "ring-2 ring-foreground/60" : ""}`}
          >
            <span className="text-muted-foreground">{slotLabel(r.slot, locale)}</span>
            <span className={filled ? TIER_TEXT[r.tier!] : "text-muted-foreground"}>
              {filled ? tierLabel(r.tier!, locale) : empty ? dict.run.empty : "·"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
