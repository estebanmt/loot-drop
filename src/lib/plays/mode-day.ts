import { GAME_CONFIG, GAME_MODES, type GameMode } from "@/config/game";
import type { Tier } from "@/lib/rarity/tiers";
import type { RunView } from "@/lib/runs/views";
import { bossOutcome, bossRequirement } from "@/lib/scoring/boss";

import { loadCachedRun, type KeyValueStore } from "./storage";

/**
 * What the home knows about a mode today (PLAN.md step 21, DECISIONS L7), worked out from the browser's run cache
 * (`loadCachedRun`): not started, in progress (the rooms resolved so far and the room being played) or finished
 * (the seven tiers, GS and the boss's outcome).
 */
export type ModeDay =
  | { status: "fresh" }
  | { status: "playing"; /** The room being played (1–7). */ room: number; /** Rooms resolved so far (null: empty slot). */ tiers: (Tier | null)[]; gs: number }
  | { status: "done"; tiers: (Tier | null)[]; gs: number; requirement: number; won: boolean };

/**
 * A mode's day from its cached run. No run, or a run whose first room never started (the play page creates the
 * run as it opens, before "Comenzar"), is a fresh day. A finished run takes the boss's outcome from the server's
 * view, or from the scoring if the view has none.
 */
export function modeDayOf(run: RunView | null | undefined, mode: GameMode): ModeDay {
  if (!run || run.rooms.length === 0) return { status: "fresh" };
  if (run.finished) {
    const tiers = run.rooms.map((r) => r.tier ?? null);
    const requirement = run.boss?.requirement ?? bossRequirement(mode, run.date);
    return { status: "done", tiers, gs: run.totalGs, requirement, won: run.boss?.won ?? bossOutcome(run.totalGs, mode, run.date).won };
  }
  const room = run.currentRoom ?? 1;
  if (room === 1 && run.rooms[0]?.status === "pending") return { status: "fresh" };
  const tiers = run.rooms.slice(0, room - 1).map((r) => r.tier ?? null);
  return { status: "playing", room, tiers, gs: run.totalGs };
}

/** The mode shown first: the first one not finished today (Normal when both are). */
export const firstOpenMode = (modes: Record<GameMode, ModeDay>): GameMode => GAME_MODES.find((m) => modes[m].status !== "done") ?? GAME_MODES[0];

/** How many of the seven slots hold an item so far ("Botín de hoy n/7"). */
export const lootCount = (day: ModeDay) => (day.status === "fresh" ? 0 : day.tiers.filter((t) => t !== null).length);

/** The castle's flag for a mode's day: the realm's banner, or gold or black once it's finished. */
export type CastleFlag = "banner" | "won" | "lost";
export const flagOf = (day: ModeDay): CastleFlag => (day.status === "done" ? (day.won ? "won" : "lost") : "banner");

/** The seven rooms' tiers as the home draws them: resolved, the room being played, or not reached yet. */
export type SlotState = { kind: "tier"; tier: Tier | null } | { kind: "current" } | { kind: "pending" };

export function slotStates(day: ModeDay): SlotState[] {
  return Array.from({ length: GAME_CONFIG.rooms }, (_, i): SlotState => {
    if (day.status === "fresh") return { kind: "pending" };
    if (i < day.tiers.length) return { kind: "tier", tier: day.tiers[i] };
    if (day.status === "playing" && i === day.room - 1) return { kind: "current" };
    return { kind: "pending" };
  });
}

/** Both modes' days for `date`, from the browser's run cache. */
export const loadModeDays = (store: KeyValueStore, date: string): Record<GameMode, ModeDay> =>
  Object.fromEntries(GAME_MODES.map((m) => [m, modeDayOf(loadCachedRun(store, date, m), m)])) as Record<GameMode, ModeDay>;
