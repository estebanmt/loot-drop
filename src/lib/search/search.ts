import { sql } from "drizzle-orm";

import { GAME_CONFIG, GAME_MODES, modeConfig, type GameMode } from "@/config/game";
import { getDb } from "@/db";
import { qualified as q } from "@/db/schema";

/** One autocomplete result. No release year (D10), except to tell apart two results with the same name (D19). */
export interface SearchResult {
  id: number;
  name: string;
  badge?: "remake" | "remaster";
  year?: number;
  coverUrl?: string;
}

export type SearchRequest =
  | { ok: true; query: string; mode: GameMode; exactOnly: boolean; covers: boolean }
  | { ok: true; query: string; mode: GameMode; empty: true }
  | { ok: false; error: string };

const MAX_QUERY_LENGTH = 100;

/**
 * Reads `q` and `mode` (D10): Normal searches from 2 characters; Hardcore from 4, but shorter queries still
 * find **exact** name or alias matches from 2 characters ("FF7", "KH2"). Queries shorter than that give no
 * results rather than an error, since the input sends one per keystroke.
 */
export function parseSearch(rawQuery: string | null, rawMode: string | null): SearchRequest {
  if (!GAME_MODES.includes(rawMode as GameMode)) return { ok: false, error: `mode must be one of ${GAME_MODES.join(", ")}` };
  const mode = rawMode as GameMode;
  const query = (rawQuery ?? "").trim().replace(/\s+/g, " ");
  if (query.length > MAX_QUERY_LENGTH) return { ok: false, error: `q must be at most ${MAX_QUERY_LENGTH} characters` };
  const { autocompleteMinChars, autocompleteCovers } = modeConfig(mode);
  if (query.length < Math.min(GAME_CONFIG.autocomplete.exactAliasMinChars, autocompleteMinChars)) {
    return { ok: true, query, mode, empty: true };
  }
  return { ok: true, query, mode, exactOnly: query.length < autocompleteMinChars, covers: autocompleteCovers };
}

export interface SearchRow {
  id: number;
  name: string;
  gameType: string;
  releaseYear: number;
  coverImageId: string;
}

export const coverUrl = (imageId: string) => `https://images.igdb.com/igdb/image/upload/t_cover_small/${imageId}.jpg`;

/** Turns rows into results: a badge for remakes and remasters, the year only where two names collide (D19). */
export function shapeResults(rows: readonly SearchRow[], covers: boolean): SearchResult[] {
  const nameCounts = new Map<string, number>();
  for (const r of rows) nameCounts.set(r.name.toLowerCase(), (nameCounts.get(r.name.toLowerCase()) ?? 0) + 1);
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    ...(r.gameType === "remake" || r.gameType === "remaster" ? { badge: r.gameType } : {}),
    ...((nameCounts.get(r.name.toLowerCase()) ?? 0) > 1 ? { year: r.releaseYear } : {}),
    ...(covers ? { coverUrl: coverUrl(r.coverImageId) } : {}),
  }));
}

const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Fuzzy autocomplete over the whole catalogue: game names and aliases (alternative names, localizations
 * and folded versions' names, so "FF7" and "BotW" work), using pg_trgm (installed in `public` by game-grid).
 * Adapted from game-grid. Each game appears once, with its best-matching name; ranked by match score
 * (word similarity rounded to one decimal, +1 for an exact match), then popularity. Unreleased games are left
 * out: they are never valid answers (D17).
 */
export async function searchGames(query: string, { exactOnly, limit }: { exactOnly: boolean; limit: number }) {
  const contains = `%${escapeLike(query)}%`;
  const match = (column: ReturnType<typeof sql.raw>) =>
    exactOnly ? sql`lower(${column}) = lower(${query})` : sql`(${column} ilike ${contains} or ${query} <% ${column})`;
  const rows = (await getDb().execute(sql`
    with matches as (
      select g.id as game_id, g.name as matched from ${q("games")} g where ${match(sql.raw("g.name"))}
      union all
      select a.game_id, a.name from ${q("game_aliases")} a where ${match(sql.raw("a.name"))}
    ),
    best as (
      select distinct on (game_id) game_id,
        round(word_similarity(${query}, matched)::numeric, 1)
          + case when lower(matched) = lower(${query}) then 1 else 0 end as score
      from matches
      order by game_id, score desc
    )
    select g.id, g.name, g.game_type as "gameType", g.release_year as "releaseYear",
      g.cover_image_id as "coverImageId"
    from best b
    join ${q("games")} g on g.id = b.game_id
    left join ${q("game_popularity")} p on p.game_id = g.id
    where g.first_release_date <= current_date
    order by b.score desc, p.blended desc nulls last, g.id
    limit ${limit}
  `)) as unknown as SearchRow[];
  return rows;
}
