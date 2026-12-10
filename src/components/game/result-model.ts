import { loadoutFromRooms, type Loadout } from "@/components/scene/boss-fight";
import { bossOfPuzzle, type BossDesignId } from "@/components/scene/bosses";
import type { RunResult } from "@/lib/runs/result";

/**
 * What the result screen draws from (DECISIONS L6): the server's result plus what follows from it, the day's boss
 * (L5), the loadout the adventurer wears (L4) and the boss check. The result lab builds the same from its samples.
 */
export interface ResultModel extends RunResult {
  design: BossDesignId;
  gs: number;
  requirement: number;
  won: boolean;
  /** GS above (positive) or below (negative) the requirement. */
  margin: number;
  loadout: Loadout;
}

export function resultModel(result: RunResult): ResultModel {
  return {
    ...result,
    design: bossOfPuzzle(result.puzzleNumber),
    gs: result.totalGs,
    requirement: result.boss.requirement,
    won: result.boss.won,
    margin: result.boss.margin,
    loadout: loadoutFromRooms(result.rooms),
  };
}
