import "../load-env";

import { parseArgs } from "node:util";

import { GAME_MODES, modeConfig, type GameMode } from "../../src/config/game";
import { DB_SCHEMA } from "../../src/db/constants";
import { createCatalogueClient } from "../../src/lib/catalogue/store";
import { tierLabel } from "../../src/lib/items/names";
import { assignTiers, cumulativeBounds, tierCounts, TIERS } from "../../src/lib/rarity/tiers";
import { TIER_EMOJI } from "../../src/lib/share/share-text";
import { gsForTier } from "../../src/lib/scoring/gs";

// Sanity check of the rarity rules on a real category: every game on one platform (PLAN.md step 5).
//
//   npm run rarity:report -- --platform n64 --mode normal
//   npm run rarity:report -- --platform saturn --mode hardcore --examples 8
//   npm run rarity:report -- --platform n64 --all-links    # include links without a release date
//
// By default only platform links with a release date count: some IGDB games list a platform they were
// never released on (step 4's library check), and those links have no date.

const { values: args } = parseArgs({
  options: {
    platform: { type: "string" },
    mode: { type: "string", default: "normal" },
    examples: { type: "string", default: "5" },
    "all-links": { type: "boolean", default: false },
  },
});
if (!args.platform) throw new Error("--platform <IGDB slug> is required, e.g. --platform n64");
if (!GAME_MODES.includes(args.mode as GameMode)) throw new Error(`--mode must be one of ${GAME_MODES.join(", ")}`);
const mode = args.mode as GameMode;
const examples = Number(args.examples);

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL (or DATABASE_URL_UNPOOLED) is not set");
  const sql = createCatalogueClient(url);
  const t = (name: string) => sql(`${DB_SCHEMA}.${name}`);

  try {
    const [platform] = await sql<{ id: number; name: string }[]>`
      select id, name from ${t("platforms")} where slug = ${args.platform!}`;
    if (!platform) throw new Error(`No platform with slug "${args.platform}"`);

    const games = await sql<{ id: number; name: string; releaseYear: number; popularity: number | null }[]>`
      select g.id, g.name, g.release_year, gp2.blended as popularity
      from ${t("game_platforms")} gp
      join ${t("games")} g on g.id = gp.game_id
      left join ${t("game_popularity")} gp2 on gp2.game_id = g.id
      where gp.platform_id = ${platform.id} ${args["all-links"] ? sql`` : sql`and gp.first_release_date is not null`}`;
    if (!games.length) throw new Error(`No catalogue games on ${platform.name}`);
    const missing = games.filter((g) => g.popularity === null).length;
    if (missing) console.warn(`⚠ ${missing} games have no popularity yet (run npm run popularity:prior); counted as 0`);

    const shares = modeConfig(mode).tierShares;
    const { entries, cutoffs } = assignTiers(
      games.map((g) => ({ id: g.id, popularity: g.popularity ?? 0 })),
      shares,
    );
    const byId = new Map(games.map((g) => [g.id, g]));
    const counts = tierCounts(entries);
    const bounds = cumulativeBounds(shares);

    console.log(
      `\n${platform.name} · ${mode} · ${games.length} games` +
        `${args["all-links"] ? " (all platform links)" : " (platform links with a release date)"}\n`,
    );
    TIERS.forEach((tier, i) => {
      const inTier = entries.filter((e) => e.tier === tier);
      const pct = ((100 * counts[tier]) / entries.length).toFixed(1);
      const cutoff = tier === "legendary" ? "below" : `≥ ${cutoffs[tier].toFixed(4)}`;
      console.log(
        `${TIER_EMOJI[tier]} ${tierLabel(tier, "en").padEnd(9)} ${String(counts[tier]).padStart(5)} games (${pct.padStart(5)}%)` +
          `  share up to ${bounds[i]}%  popularity ${cutoff}  ${gsForTier(tier)} GS`,
      );
      const picks = inTier.length <= examples ? inTier : [...inTier.slice(0, examples - 2), ...inTier.slice(-2)];
      for (const e of picks) {
        const g = byId.get(e.id)!;
        console.log(`     ${e.popularity.toFixed(4)}  ${g.name} (${g.releaseYear})`);
      }
      if (inTier.length > picks.length) console.log(`     … ${inTier.length - picks.length} more`);
    });
    console.log("");
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
