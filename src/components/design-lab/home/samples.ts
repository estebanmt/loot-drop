import { bossOfPuzzle, type BossDesignId } from "@/components/scene/bosses";
import { GAME_CONFIG, type GameMode } from "@/config/game";
import type { ModeDay } from "@/lib/plays/mode-day";
import { puzzleNumber } from "@/lib/puzzles/day";
import type { Tier } from "@/lib/rarity/tiers";
import { bossOutcome, bossRequirement } from "@/lib/scoring/boss";
import { totalGs } from "@/lib/scoring/gs";

export { isLookId, LOOK_IDS, type LookId } from "@/components/scene/looks";

/**
 * Sample days for the home-screen lab (PLAN.md step 20): what the home knows about each mode today, in the shape the
 * game reads from the browser's run cache (`ModeDay`, `src/lib/plays/mode-day.ts`): not started, in progress (rooms
 * resolved so far and the room being played) or finished (the seven tiers, GS and the boss's outcome). GS and
 * outcomes come from the game's own scoring, so a sample can't disagree with the rules.
 */

export { slotStates, type ModeDay, type SlotState } from "@/lib/plays/mode-day";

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

/** The lab's day: today in the plan's calendar when the lab was built (puzzle #10 counting from `SAMPLE_LAUNCH`). */
export const SAMPLE_DATE = "2026-12-10";
/** The lab numbers its sample day from the plan's first placeholder launch, so it stays #10 whatever `launchDate` is (step 27). */
export const SAMPLE_LAUNCH = "2026-12-01";

function done(mode: GameMode, tiers: (Tier | null)[], date: string): ModeDay {
  if (tiers.length !== GAME_CONFIG.rooms) throw new Error(`A finished run has ${GAME_CONFIG.rooms} rooms`);
  const gs = totalGs(tiers);
  const requirement = bossRequirement(mode, date);
  return { status: "done", tiers, gs, requirement, won: bossOutcome(gs, mode, date).won };
}

function playing(tiers: (Tier | null)[]): ModeDay {
  return { status: "playing", room: tiers.length + 1, tiers, gs: totalGs(tiers) };
}

/** On the sample day (D73): Normal's win, 215 GS against 150; Hardcore's loss, 150 against 250. Normal in progress: room 4, three resolved. */
const NORMAL_WIN: (Tier | null)[] = ["uncommon", "common", "legendary", null, "common", "rare", "uncommon"];
const HARDCORE_LOSS: (Tier | null)[] = ["uncommon", null, "rare", null, "common", "epic", null];
const NORMAL_PLAYING: (Tier | null)[] = ["uncommon", "rare", null];

export function homeSample(id: SampleId, date: string = SAMPLE_DATE): HomeSample {
  const number = puzzleNumber(date, SAMPLE_LAUNCH);
  const modes: Record<GameMode, ModeDay> =
    id === "fresh"
      ? { normal: { status: "fresh" }, hardcore: { status: "fresh" } }
      : id === "one-done"
        ? { normal: done("normal", NORMAL_WIN, date), hardcore: { status: "fresh" } }
        : id === "both-done"
          ? { normal: done("normal", NORMAL_WIN, date), hardcore: done("hardcore", HARDCORE_LOSS, date) }
          : { normal: playing(NORMAL_PLAYING), hardcore: { status: "fresh" } };
  return { id, date, puzzleNumber: number, boss: bossOfPuzzle(number), modes };
}
