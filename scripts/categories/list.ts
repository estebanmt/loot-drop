import "../load-env";

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";

import { CATEGORY_CURATION } from "../../src/config/category-curation";
import { GAME_MODES, type GameMode } from "../../src/config/game";
import { loadSnapshot } from "../../src/lib/categories/load";
import { buildCategories, generateCategories, type Category } from "../../src/lib/categories/templates";
import { puzzleDateAt } from "../../src/lib/puzzles/day";

// Writes every valid category of a mode as an editable checklist (one line per category, grouped by template),
// for reviewing which categories the daily puzzles may use.
//
//   npm run categories:list                              # Normal → docs/categories/normal.md
//   npm run categories:list -- --mode hardcore
//   npm run categories:list -- --force                   # overwrite an existing (possibly edited) list
//
// Each line ends with the category's key in backticks, so an edited list can be read back.

const { values: args } = parseArgs({
  options: {
    mode: { type: "string", default: "normal" },
    out: { type: "string" },
    "as-of": { type: "string" },
    force: { type: "boolean", default: false },
  },
});
if (!GAME_MODES.includes(args.mode as GameMode)) throw new Error(`--mode must be one of ${GAME_MODES.join(", ")}`);
const mode = args.mode as GameMode;
const out = args.out ?? `docs/categories/${mode}.md`;
const asOf = args["as-of"] ?? puzzleDateAt(new Date());

/** Group order and descriptions; templates not listed here come last under their id. */
const GROUPS: [templateId: string, title: string][] = [
  ["platform", "Platform: games released on a console or computer"],
  ["platformYear", "Platform and year: games released on a platform in one year (the year of that platform's release)"],
  ["exclusive", "Exclusives: games released only on one platform"],
  ["platformCount", "Number of platforms"],
  ["developer", "Developer"],
  ["publisher", "Publisher"],
  ["franchise", "Franchise"],
  ["collection", "Series (IGDB collection)"],
  ["genre", "Genre"],
  ["genre+decade", "Genre and decade"],
  ["theme", "Theme"],
  ["theme+decade", "Theme and decade"],
  ["keyword", "Keyword (curated IGDB keywords)"],
  ["gameMode", "Game mode"],
  ["perspective", "Player perspective"],
  ["engine", "Game engine"],
  ["year", "Release year"],
  ["range", "Range of years"],
  ["gameType", "Game type"],
  ["titleWord", "Words in the title"],
  ["score", "Critic score"],
  ["ageRating", "Age rating"],
];

async function main() {
  if (existsSync(out) && !args.force) {
    throw new Error(`${out} exists (it may hold your edits); rerun with --force to overwrite it`);
  }
  const snapshot = await loadSnapshot(asOf);
  const { values, ctx, categories } = buildCategories(snapshot, asOf);
  const list = categories[mode];
  // What the curation (src/config/category-curation.ts, D39) leaves out, and keys of it that no longer exist.
  const curation = CATEGORY_CURATION[mode];
  const uncurated = generateCategories(values, mode, ctx, { excludedTemplates: [], excludedKeys: [] });
  const existing = new Set(uncurated.map((c) => c.key));
  const stale = curation.excludedKeys.filter((k) => !existing.has(k));
  const games = snapshot.games;

  const top = (c: Category, n: number) =>
    [...c.members]
      .sort((a, b) => games[b].popularity - games[a].popularity || a - b)
      .slice(0, n)
      .map((i) => games[i].name);

  const byTemplate = new Map<string, Category[]>();
  for (const c of list) byTemplate.set(c.templateId, [...(byTemplate.get(c.templateId) ?? []), c]);
  const known = new Set(GROUPS.map(([id]) => id));
  const groups = [
    ...GROUPS.filter(([id]) => byTemplate.has(id)),
    ...[...byTemplate.keys()].filter((id) => !known.has(id)).sort().map((id): [string, string] => [id, id]),
  ];

  const size =
    mode === "normal"
      ? (c: Category) => `${c.stats.eligible} well-known of ${c.stats.total}`
      : (c: Category) => `${c.stats.total} games, ${c.stats.eligible} well-known`;

  const lines: string[] = [
    `# ${mode === "normal" ? "Normal" : "Hardcore"} categories (${list.length})`,
    "",
    `Every category the ${mode} puzzles can use today, from \`npm run categories:list\` (games released by ${asOf}).`,
    `${uncurated.length - list.length} more are left out by \`src/config/category-curation.ts\` (D39)` +
      (curation.excludedTemplates.length ? `, including every category of: ${curation.excludedTemplates.join(", ")}` : "") +
      ".",
    "",
    "**How to review:**",
    "- `[x]` keeps a category, `[ ]` drops it. Everything starts kept.",
    "- Fix a name in place: the Spanish name comes first, then the English one, separated by ` | `.",
    "- To drop or keep a whole group, write it next to the group's heading, e.g. `## Platform and year … — DROP ALL`.",
    "- Add a note on the line below an item, indented, starting with `>`.",
    "- Don't change the key in backticks at the end of each line: it's how the list is read back.",
    "",
    mode === "normal"
      ? "Each line: names · how many answers are well-known (Normal's pool) of all valid answers · its three best-known games · key."
      : "Each line: names · valid answers and how many are well-known · its three best-known games · key.",
    "",
  ];
  for (const [id, title] of groups) {
    const items = byTemplate.get(id)!.sort((a, b) => a.key.localeCompare(b.key));
    lines.push(`## ${title} (${items.length})`, "");
    for (const c of items) {
      lines.push(`- [x] ${c.names["es-CL"]} | ${c.names.en} · ${size(c)} · ${top(c, 3).join(", ")} · \`${c.key}\``);
    }
    lines.push("");
  }

  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, lines.join("\n"), "utf8");
  console.log(`${list.length} ${mode} categories in ${groups.length} groups → ${out} (${uncurated.length - list.length} left out by the curation)`);
  if (stale.length) console.warn(`⚠ ${stale.length} curated keys no longer exist: ${stale.join(", ")}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
