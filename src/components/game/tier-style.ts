import type { Tier } from "@/lib/rarity/tiers";

/** Plain tier colours (spec §4) until the art style is chosen (step 10). */
export const TIER_TEXT: Record<Tier, string> = {
  common: "text-zinc-300",
  uncommon: "text-green-400",
  rare: "text-blue-400",
  epic: "text-purple-400",
  legendary: "text-orange-400",
};

export const TIER_BORDER: Record<Tier, string> = {
  common: "border-zinc-400",
  uncommon: "border-green-500",
  rare: "border-blue-500",
  epic: "border-purple-500",
  legendary: "border-orange-500",
};
