import { bossOfPuzzle, type BossDesignId } from "@/components/scene/bosses";
import { EXTRA_LOOK_IDS, type ExtraLookId } from "@/components/scene/looks";
import { GAME_CONFIG, modeConfig, type GameMode } from "@/config/game";
import { puzzleNumber } from "@/lib/puzzles/day";
import type { Tier } from "@/lib/rarity/tiers";
import { bossOutcome } from "@/lib/scoring/boss";
import { totalGs } from "@/lib/scoring/gs";

/**
 * Sample days for the home-screen lab (PLAN.md step 20): what the home knows about each mode today, as step 21
 * will read it from the browser's run cache (`loadCachedRun`): not started, in progress (rooms resolved so far and
 * the room being played) or finished (the seven tiers, GS and the boss's outcome). GS and outcomes come from the
 * game's own scoring, so a sample can't disagree with the rules.
 */

export type ModeDay =
  | { status: "fresh" }
  | { status: "playing"; /** The room being played (1–7). */ room: number; /** Rooms resolved so far (null: empty slot). */ tiers: (Tier | null)[]; gs: number }
  | { status: "done"; tiers: (Tier | null)[]; gs: number; requirement: number; won: boolean };

export const SAMPLE_IDS = ["fresh", "one-done", "both-done", "playing"] as const;
export type SampleId = (typeof SAMPLE_IDS)[number];
export const isSampleId = (v: unknown): v is SampleId => SAMPLE_IDS.includes(v as SampleId);

export const SAMPLE_LABELS: Record<SampleId, string> = {
  fresh: "Fresh day",
  "one-done": "Normal won",
  "both-done": "Both done (win + loss)",
  playing: "Normal in progress",
};

export interface HomeSample {
  id: SampleId;
  date: string;
  puzzleNumber: number;
  /** Today's boss (DECISIONS L5): the same in both modes. */
  boss: BossDesignId;
  modes: Record<GameMode, ModeDay>;
}

/** The lab's day: today in the plan's calendar (puzzle #10 for a 2026-12-01 launch). */
export const SAMPLE_DATE = "2026-12-10";

function done(mode: GameMode, tiers: (Tier | null)[]): ModeDay {
  if (tiers.length !== GAME_CONFIG.rooms) throw new Error(`A finished run has ${GAME_CONFIG.rooms} rooms`);
  const gs = totalGs(tiers);
  const requirement = modeConfig(mode).bossRequirement;
  return { status: "done", tiers, gs, requirement, won: bossOutcome(gs, mode).won };
}

function playing(tiers: (Tier | null)[]): ModeDay {
  return { status: "playing", room: tiers.length + 1, tiers, gs: totalGs(tiers) };
}

/** Normal's win: 215 GS against 150. Hardcore's loss: 150 against 250. Normal in progress: room 4, three resolved. */
const NORMAL_WIN: (Tier | null)[] = ["uncommon", "common", "legendary", null, "common", "rare", "uncommon"];
const HARDCORE_LOSS: (Tier | null)[] = ["uncommon", null, "rare", null, "common", "epic", null];
const NORMAL_PLAYING: (Tier | null)[] = ["uncommon", "rare", null];

export function homeSample(id: SampleId, date: string = SAMPLE_DATE): HomeSample {
  const number = puzzleNumber(date);
  const modes: Record<GameMode, ModeDay> =
    id === "fresh"
      ? { normal: { status: "fresh" }, hardcore: { status: "fresh" } }
      : id === "one-done"
        ? { normal: done("normal", NORMAL_WIN), hardcore: { status: "fresh" } }
        : id === "both-done"
          ? { normal: done("normal", NORMAL_WIN), hardcore: done("hardcore", HARDCORE_LOSS) }
          : { normal: playing(NORMAL_PLAYING), hardcore: { status: "fresh" } };
  return { id, date, puzzleNumber: number, boss: bossOfPuzzle(number), modes };
}

/** The seven rooms' tiers as the home draws them: resolved, the current room, or not reached yet. */
export type SlotState = { kind: "tier"; tier: Tier | null } | { kind: "current" } | { kind: "pending" };

export function slotStates(day: ModeDay): SlotState[] {
  return Array.from({ length: GAME_CONFIG.rooms }, (_, i): SlotState => {
    if (day.status === "fresh") return { kind: "pending" };
    if (i < day.tiers.length) return { kind: "tier", tier: day.tiers[i] };
    if (day.status === "playing" && i === day.room - 1) return { kind: "current" };
    return { kind: "pending" };
  });
}

/** The adventurer a home draws: the regular one or one of step 28's looks (`?look=` in the lab's full-page view). */
export type LookId = "adventurer" | ExtraLookId;
export const LOOK_IDS: readonly LookId[] = ["adventurer", ...EXTRA_LOOK_IDS];
export const isLookId = (v: unknown): v is LookId => LOOK_IDS.includes(v as LookId);
