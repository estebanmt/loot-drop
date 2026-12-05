import { modeConfig, type GameMode } from "@/config/game";

export interface BossOutcome {
  won: boolean;
  gs: number;
  requirement: number;
  /** GS above (positive) or below (negative) the requirement. */
  margin: number;
}

/** The boss check after room 7 (spec §2, §3): GS at or above the mode's requirement defeats the boss. */
export function bossOutcome(gs: number, mode: GameMode): BossOutcome {
  const requirement = modeConfig(mode).bossRequirement;
  return { won: gs >= requirement, gs, requirement, margin: gs - requirement };
}
