import "../load-env";

import { parseArgs } from "node:util";

import { GAME_MODES, modeConfig, type GameMode } from "../../src/config/game";
import { checkSpecExamples } from "../../src/lib/categories/inspect";
import { loadSnapshot, todayUtc } from "../../src/lib/categories/load";
import { FACET_KINDS, type FacetKind } from "../../src/lib/categories/membership";
import { sampleCategories } from "../../src/lib/categories/sample";
import { buildCategories, type Category } from "../../src/lib/categories/templates";
import { assignTiers, tierCounts, TIERS } from "../../src/lib/rarity/tiers";
import { TIER_EMOJI } from "../../src/lib/share/share-text";

// Previews the category engine on the real catalogue (PLAN.md step 6).
//
//   npm run categories:preview -- --mode normal --sample 30
//   npm run categories:preview -- --mode hardcore --sample 30 --seed 7
//   npm run categories:preview -- --mode hardcore --kind franchise     # only categories using a facet kind
//   npm run categories:preview -- --summary                            # counts and the spec's examples only

const { values: args } = parseArgs({
  options: {
    mode: { type: "string" },
    sample: { type: "string", default: "30" },
    seed: { type: "string", default: "1" },
    kind: { type: "string" },
    "as-of": { type: "string" },
    summary: { type: "boolean", default: false },
  },
});
if (args.mode && !GAME_MODES.includes(args.mode as GameMode)) throw new Error(`--mode must be one of ${GAME_MODES.join(", ")}`);
if (args.kind && !FACET_KINDS.includes(args.kind as FacetKind)) throw new Error(`--kind must be one of ${FACET_KINDS.join(", ")}`);
const modes = args.mode ? [args.mode as GameMode] : GAME_MODES;
const asOf = args["as-of"] ?? todayUtc();

async function main() {
  const started = Date.now();
  const snapshot = await loadSnapshot(asOf);
  const loadedMs = Date.now() - started;
  const catalogue = buildCategories(snapshot, asOf);
  const { values, ctx, categories } = catalogue;
  const builtMs = Date.now() - started - loadedMs;
  const games = snapshot.games;

  console.log(
    `\n${games.length} games released by ${asOf} · ${values.length} facet values with 15+ games · ` +
      `loaded in ${(loadedMs / 1000).toFixed(1)} s, categories built in ${(builtMs / 1000).toFixed(1)} s`,
  );
  console.log(
    `Normal floor ${ctx.floor.toFixed(4)} (${ctx.normalPool.count()} games), top quartile from ` +
      `${ctx.topQuartileFrom.toFixed(4)} (${ctx.topQuartile.count()} games)`,
  );
  console.log(`Facet values: ${[...countBy(values, (v) => v.kind)].map(([k, n]) => `${k} ${n}`).join(", ")}`);

  for (const mode of modes) {
    const list = categories[mode];
    console.log(`\n── ${mode}: ${list.length} valid categories ──`);
    const byTemplate = [...countBy(list, (c) => c.templateId)].sort((a, b) => b[1] - a[1]);
    console.log(byTemplate.map(([t, n]) => `${t} ${n}`).join(" · "));
  }

  console.log("\n── The spec's examples (§6.1) ──");
  for (const check of checkSpecExamples(catalogue)) {
    const { example, validIn } = check;
    const found = validIn ? categories[validIn].find((c) => c.key === example.key) : undefined;
    const sizes =
      check.total === null
        ? "a facet value is missing (fewer than 15 games, or another slug)"
        : `${check.total} games, ${check.eligible} floor-eligible, ${check.topQuartile} top quartile`;
    const status = !found
      ? `✖ not valid: ${sizes}`
      : validIn === example.mode
        ? `✔ ${validIn}: “${found.names["es-CL"]}” / “${found.names.en}” (${sizes})`
        : `↷ valid in ${validIn}, not ${example.mode} (${sizes})`;
    console.log(`${example.en.padEnd(42)} ${status}`);
  }

  if (args.summary) return;

  for (const mode of modes) {
    let list = categories[mode];
    if (args.kind) list = list.filter((c) => c.values.some((v) => v.kind === args.kind));
    const picks = sampleCategories(list, mode, Number(args.sample), Number(args.seed));
    console.log(`\n══ ${mode}: ${picks.length} sampled of ${list.length}${args.kind ? ` using ${args.kind}` : ""} ══`);
    const shares = modeConfig(mode).tierShares;
    for (const c of picks) {
      const { entries } = assignTiers(
        [...c.members].map((i) => ({ id: i, popularity: games[i].popularity })),
        shares,
      );
      const counts = tierCounts(entries);
      const label = (i: number) => `${games[i].name} (${games[i].releaseYear})`;
      console.log(`\n${c.names["es-CL"]}\n${c.names.en}`);
      console.log(`  ${c.key}  ·  ${statsText(c)}`);
      console.log(`  ${TIERS.map((t) => `${TIER_EMOJI[t]} ${counts[t]}`).join("  ")}`);
      console.log(`  top: ${entries.slice(0, 3).map((e) => label(e.id)).join(", ")}`);
      console.log(`  bottom: ${entries.slice(-3).map((e) => label(e.id)).join(", ")}`);
    }
  }
}

const statsText = (c: Category) =>
  `${c.stats.total} games, ${c.stats.eligible} floor-eligible, ${c.stats.topQuartile} top quartile`;

function countBy<T>(items: readonly T[], key: (item: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return counts;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
