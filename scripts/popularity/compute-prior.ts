import "../load-env";

import { parseArgs } from "node:util";

import { GAME_CONFIG } from "../../src/config/game";
import { DB_SCHEMA } from "../../src/db/constants";
import { diffRows, sameFields } from "../../src/lib/catalogue/diff";
import { createCatalogueClient, writeRows } from "../../src/lib/catalogue/store";
import { blendValue } from "../../src/lib/popularity/blend";
import { computePriors, percentileValue } from "../../src/lib/popularity/prior";

// Fills loot_drop.game_popularity.prior from the catalogue (D7) and writes only the rows that changed.
// Run after every catalogue sync (the weekly GitHub Action does).
//
//   npm run popularity:prior
//   npm run popularity:prior -- --dry-run

const { values: args } = parseArgs({ options: { "dry-run": { type: "boolean", default: false } } });
const dryRun = args["dry-run"];
const log = (message: string) => console.log(`[popularity] ${message}`);

interface PopularityRow {
  gameId: number;
  prior: number;
  observedCount: number;
  observedShare: number;
  blended: number;
}
const FIELDS = ["gameId", "prior", "observedCount", "observedShare", "blended"] as const;

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL (or DATABASE_URL_UNPOOLED) is not set");
  const sql = createCatalogueClient(url);
  const t = (name: string) => sql(`${DB_SCHEMA}.${name}`);

  try {
    const games = await sql<{ id: number; name: string; played: number | null; totalRatingCount: number }[]>`
      select id, name, played, total_rating_count from ${t("games")}`;
    if (!games.length) throw new Error("The catalogue is empty: run npm run catalogue:sync first");
    const priors = computePriors(games);

    const existing = await sql<PopularityRow[]>`select ${sql(FIELDS)} from ${t("game_popularity")}`;
    const byGame = new Map(existing.map((r) => [r.gameId, r]));
    // The blend (step 24) keeps each game's observed values from the last nightly run and re-blends them with the
    // new prior; a game nobody has answered gets blended = prior (its weight n / (n + 200) is 0).
    const answered = existing.filter((r) => r.observedCount > 0).length;
    const desired: PopularityRow[] = games.map((g) => {
      const old = byGame.get(g.id);
      const prior = priors.get(g.id)!;
      const observedCount = old?.observedCount ?? 0;
      const observedShare = old?.observedShare ?? 0;
      return { gameId: g.id, prior, observedCount, observedShare, blended: blendValue(prior, observedShare, observedCount) };
    });
    if (answered) log(`${answered} games have player data: re-blended with the new prior (the nightly job recounts them)`);

    const diff = diffRows(existing, desired, (r) => String(r.gameId), sameFields(FIELDS));
    log(
      `${games.length} games, ${games.filter((g) => g.played !== null).length} with "Played"; ` +
        `${dryRun ? "would write" : "writing"} +${diff.insert.length} ~${diff.update.length} -${diff.remove.length}`,
    );

    const values = [...priors.values()];
    const floor = percentileValue(values, GAME_CONFIG.popularity.normalFloorPercentile);
    const fmt = (v: number) => v.toFixed(4);
    log(
      `prior: min ${fmt(Math.min(...values))}, median ${fmt(percentileValue(values, 50))}, ` +
        `p${GAME_CONFIG.popularity.normalFloorPercentile} ${fmt(floor)} (Normal floor: ` +
        `${values.filter((v) => v >= floor).length} games), p90 ${fmt(percentileValue(values, 90))}, max ${fmt(Math.max(...values))}`,
    );
    const top = [...games].sort((a, b) => priors.get(b.id)! - priors.get(a.id)!).slice(0, 10);
    log(`top 10: ${top.map((g) => `${g.name} (${fmt(priors.get(g.id)!)})`).join(", ")}`);

    if (!dryRun) {
      await sql.begin((tx) => writeRows(tx as unknown as typeof sql, "game_popularity", diff, FIELDS, ["gameId"]));
      log("written");
    }
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
