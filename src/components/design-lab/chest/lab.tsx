"use client";

import { useEffect, useRef, useState } from "react";

import { GAME_CONFIG } from "@/config/game";
import { slotLabel, SLOTS, tierLabel, type Slot } from "@/lib/items/names";
import { TIERS, type Tier } from "@/lib/rarity/tiers";

import { FAILURES, SET_IDS, SETS, timeline, type Failure, type Play, type SetId } from "./sets";
import { ChestStage } from "./stage";

const FAILURE_LABEL: Record<Failure, string> = { locked: "Fail: rattles, stays locked", dust: "Fail: opens to dust" };

/** The room-to-room time a play implies (D37): walk to the chest, this reveal, then out and into the next room. */
function roomToRoomMs(play: Play, extraTime: boolean): number {
  const t = GAME_CONFIG.transitions;
  return t.walkToChestMs + timeline(play, extraTime).holdEnd + t.walkOutMs + t.fadeMs + t.walkInMs;
}

const ROOM_TO_ROOM_MS = 2500;

export function ChestLab() {
  const [play, setPlay] = useState<Play>({ kind: "tier", tier: "rare" });
  const [run, setRun] = useState(0);
  const [replays, setReplays] = useState<Record<SetId, number>>({ pop: 0, pillar: 0, burst: 0, rays: 0, raysPlus: 0 });
  const [slot, setSlot] = useState<Slot>("helm");
  const [pixel, setPixel] = useState(4);
  const [reduced, setReduced] = useState(false);
  const [extraTime, setExtraTime] = useState(true);
  const sequence = useRef<ReturnType<typeof setTimeout>[]>([]);

  const stopSequence = () => {
    sequence.current.forEach(clearTimeout);
    sequence.current = [];
  };
  useEffect(() => stopSequence, []);

  const start = (next: Play) => {
    setPlay(next);
    setRun((n) => n + 1);
  };
  const playOne = (next: Play) => {
    stopSequence();
    start(next);
  };
  const playAllTiers = () => {
    stopSequence();
    let at = 0;
    for (const tier of TIERS) {
      const next: Play = { kind: "tier", tier };
      sequence.current.push(setTimeout(() => start(next), at));
      at += timeline(next, extraTime).flyEnd + 700;
    }
  };

  const total = roomToRoomMs(play, extraTime);
  // D37's room-to-room budget when this lab was made (step 14); since step 29 the wait between rooms splits it (D88).
  const budget = ROOM_TO_ROOM_MS + (extraTime && play.kind === "tier" ? (GAME_CONFIG.transitions.extraRevealHoldMs[play.tier] ?? 0) : 0);
  const t = timeline(play, extraTime);
  const isActive = (p: Play) => (p.kind === "tier" ? play.kind === "tier" && play.tier === p.tier : play.kind === "fail" && play.failure === p.failure);

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center gap-2" aria-label="Play">
        {TIERS.map((tier) => (
          <PlayButton key={tier} active={isActive({ kind: "tier", tier })} onClick={() => playOne({ kind: "tier", tier })} tier={tier}>
            {tierLabel(tier, "en")}
          </PlayButton>
        ))}
        {FAILURES.map((failure) => (
          <PlayButton key={failure} active={isActive({ kind: "fail", failure })} onClick={() => playOne({ kind: "fail", failure })}>
            {FAILURE_LABEL[failure]}
          </PlayButton>
        ))}
        <PlayButton active={false} onClick={playAllTiers}>
          ▶ All tiers in a row
        </PlayButton>
      </section>

      <section className="flex flex-wrap items-center gap-4 text-sm" aria-label="Options">
        <label className="flex items-center gap-2">
          Slot
          <select value={slot} onChange={(e) => setSlot(e.target.value as Slot)} className="rounded border bg-background px-2 py-1">
            {SLOTS.map((s) => (
              <option key={s} value={s}>
                {slotLabel(s, "en")}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Scale
          <select value={pixel} onChange={(e) => setPixel(Number(e.target.value))} className="rounded border bg-background px-2 py-1">
            {[3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} />
          Reduced motion (fades only)
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={extraTime} onChange={(e) => setExtraTime(e.target.checked)} />
          Extra time for Epic (+250 ms) and Legendary (+500 ms)
        </label>
      </section>

      <p className="text-sm text-muted-foreground">
        Timing ({play.kind === "tier" ? tierLabel(play.tier, "en") : FAILURE_LABEL[play.failure]}): lid opens at {t.openAt} ms
        {play.kind === "tier" && <>, item up at {t.riseEnd} ms, leaves for its slot at {t.holdEnd} ms (the adventurer starts walking out), in the slot at {t.flyEnd} ms</>}
        . Room to room:{" "}
        <span className={total > budget ? "font-semibold text-amber-600" : "font-semibold"}>
          {total} ms of {budget} ms
        </span>
        {total > budget && " (over the budget)"}.
      </p>

      <div className="grid gap-6 xl:grid-cols-2">
        {SET_IDS.map((id) => (
          <article key={id} className="space-y-2" data-testid={`chest-set-${id}`}>
            <header className="flex items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">
                {SETS[id].letter} · {SETS[id].name}
              </h2>
              <button
                type="button"
                className="rounded border px-2 py-0.5 text-xs hover:bg-muted"
                onClick={() => setReplays((r) => ({ ...r, [id]: r[id] + 1 }))}
              >
                ↻ Replay
              </button>
            </header>
            <ChestStage key={`${run}-${replays[id]}`} set={id} play={play} slot={slot} pixel={pixel} reduced={reduced} extraTime={extraTime} />
            <p className="max-w-[560px] text-sm">{SETS[id].summary}</p>
            <p className="max-w-[560px] text-sm text-muted-foreground">{SETS[id].grows}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

const TIER_BUTTON: Record<Tier, string> = {
  common: "border-zinc-400",
  uncommon: "border-green-500",
  rare: "border-blue-500",
  epic: "border-purple-500",
  legendary: "border-orange-500",
};

function PlayButton({ active, onClick, tier, children }: { active: boolean; onClick: () => void; tier?: Tier; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-md border-2 px-3 py-1.5 text-sm ${tier ? TIER_BUTTON[tier] : "border-border"} ${active ? "bg-foreground text-background" : "hover:bg-muted"}`}
    >
      {children}
    </button>
  );
}
