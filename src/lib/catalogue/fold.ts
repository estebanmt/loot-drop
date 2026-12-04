import type { IgdbGame } from "@/lib/igdb/types";

import { isVersion } from "./game-types";

/**
 * Direct "version → parent" edges among a set of IGDB games (D5).
 *
 * IGDB links versions in both directions, and not always consistently: a port may carry `parent_game`
 * (or `version_parent` for editions), or only be listed in its original's `ports` / `expanded_games`.
 * A version's own pointer wins over other games' arrays. Remakes and remasters are never versions here:
 * they are separate answers.
 */
export function versionEdges(games: Iterable<IgdbGame>): Map<number, number> {
  const all = [...games];
  const edges = new Map<number, number>();

  for (const game of all) {
    if (!isVersion(game)) continue;
    const parent = game.version_parent ?? game.parent_game;
    if (parent !== undefined && parent !== game.id) edges.set(game.id, parent);
  }

  const versionIds = new Set(all.filter(isVersion).map((g) => g.id));
  for (const original of all) {
    for (const versionId of [...(original.ports ?? []), ...(original.expanded_games ?? [])]) {
      if (versionId === original.id || edges.has(versionId)) continue;
      // Only fold games we know to be versions; an unknown id listed as a port is fetched with the versions.
      if (versionIds.has(versionId)) edges.set(versionId, original.id);
    }
  }

  return edges;
}

/**
 * The game a version folds into: follow version edges until the first non-version game. Returns that
 * game's id (which may be unknown, i.e. not fetched yet), or `undefined` for orphans (a version without a
 * parent) and cycles among versions.
 */
export function resolveRoot(
  versionId: number,
  edges: ReadonlyMap<number, number>,
  versionIds: ReadonlySet<number>,
): number | undefined {
  const seen = new Set([versionId]);
  let current = versionId;
  for (;;) {
    const parent = edges.get(current);
    if (parent === undefined) return undefined; // a version with no parent: nothing to fold into
    if (!versionIds.has(parent)) return parent;
    if (seen.has(parent)) return undefined; // cycle of versions (bad data)
    seen.add(parent);
    current = parent;
  }
}

/** Versions grouped by the game they fold into, plus versions whose root wasn't fetched. */
export function groupVersionsByRoot(versions: readonly IgdbGame[], knownGames: Iterable<IgdbGame>) {
  const edges = versionEdges([...knownGames, ...versions]);
  const versionIds = new Set(versions.map((v) => v.id));
  const byRoot = new Map<number, IgdbGame[]>();
  for (const version of versions) {
    const root = resolveRoot(version.id, edges, versionIds);
    if (root === undefined) continue;
    const list = byRoot.get(root);
    if (list) list.push(version);
    else byRoot.set(root, [version]);
  }
  return byRoot;
}
