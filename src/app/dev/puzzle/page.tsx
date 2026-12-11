import type { Metadata } from "next";
import Link from "next/link";

import { GAME_MODES, type GameMode } from "@/config/game";
import { requireDevTools } from "@/lib/dev/guard";
import { addDays, isIsoDate, puzzleDateAt, puzzleNumber } from "@/lib/puzzles/day";
import { scoreRun } from "@/lib/puzzles/generator";
import { gameNames, listPuzzles, topGamesOfRooms, type PuzzleRoomRow, type PuzzleWithRooms } from "@/lib/puzzles/queries";
import { tierForPopularity, TIERS, type Tier } from "@/lib/rarity/tiers";
import { TIER_EMOJI } from "@/lib/share/share-text";

export const metadata: Metadata = {
  title: "Puzzle (dev) · Loot Drop",
  robots: { index: false, follow: false },
};

const E2E_DATE = "2000-01-01";
const TOP_GAMES = 5;

/**
 * Dev-only view of a day's puzzles (PLAN.md steps 7 and 22): per mode, the chosen puzzle (approved or locked) next to
 * the generator's candidates, best first. 404 outside `npm run dev`.
 */
export default async function PuzzleDevPage(props: PageProps<"/dev/puzzle">) {
  requireDevTools();
  const params = await props.searchParams;
  const today = puzzleDateAt(new Date());
  const date = typeof params.date === "string" && isIsoDate(params.date) ? params.date : today;
  const puzzles = await listPuzzles(date);

  // The most popular valid games of each room: from the snapshot for locked rooms, from today's popularity for
  // candidates (they have no snapshot yet).
  const topIds = puzzles.flatMap((p) => p.rooms.flatMap((r) => topGames(r).map((g) => g.id)));
  const [names, candidateTop] = await Promise.all([
    gameNames([...new Set(topIds)]),
    topGamesOfRooms(puzzles.filter((p) => p.status === "candidate").map((p) => p.id)),
  ]);

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 p-6 text-sm">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">
          Puzzle #{puzzleNumber(date)} · {date} (dev)
        </h1>
        <p className="text-muted-foreground">
          Rooms, valid-set sizes and tier cutoffs. Create a locked sample with <code>npm run seed:sample -- --date {date}</code>,
          candidates with <code>npm run puzzles:generate -- --from {date} --days 1</code>. Only available under{" "}
          <code>npm run dev</code>.
        </p>
        <nav className="flex flex-wrap gap-2 pt-2">
          <DateLink date={addDays(date, -1)}>← {addDays(date, -1)}</DateLink>
          <DateLink date={today}>today ({today})</DateLink>
          <DateLink date={E2E_DATE}>E2E date ({E2E_DATE})</DateLink>
          <DateLink date={addDays(date, 1)}>{addDays(date, 1)} →</DateLink>
        </nav>
      </header>

      {puzzles.length === 0 && <p className="text-muted-foreground">No puzzles on {date}.</p>}
      {GAME_MODES.map((mode) => {
        const ofMode = puzzles.filter((p) => p.mode === mode);
        if (!ofMode.length) return null;
        const chosen = ofMode.filter((p) => p.status !== "candidate");
        const candidates = ofMode
          .filter((p) => p.status === "candidate")
          .sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity) || a.id - b.id);
        return (
          <section key={mode} className="space-y-3">
            <h2 className="text-xl font-semibold capitalize">{mode}</h2>
            <div className="grid gap-4 xl:grid-cols-2">
              <div className="space-y-3">
                <h3 className="font-medium text-muted-foreground">Chosen</h3>
                {chosen.length ? (
                  chosen.map((p) => <PuzzlePanel key={p.id} puzzle={p} names={names} />)
                ) : (
                  <p className="text-muted-foreground">None yet: the cron auto-approves the top candidate (step 24).</p>
                )}
              </div>
              <div className="space-y-3">
                <h3 className="font-medium text-muted-foreground">Candidates ({candidates.length}), best first</h3>
                {candidates.length ? (
                  candidates.map((p, rank) => (
                    <CandidatePanel key={p.id} puzzle={p} rank={rank} mode={mode} topGames={candidateTop} />
                  ))
                ) : (
                  <p className="text-muted-foreground">None.</p>
                )}
              </div>
            </div>
          </section>
        );
      })}
    </main>
  );
}

function DateLink({ date, children }: { date: string; children: React.ReactNode }) {
  return (
    <Link href={`?date=${date}`} className="rounded-md border px-2 py-1 text-muted-foreground">
      {children}
    </Link>
  );
}

/** A room's valid games with their snapshotted popularity, most popular first (empty before locking). */
function topGames(room: PuzzleRoomRow, count = TOP_GAMES) {
  if (!room.popularity) return [];
  return room.validGameIds
    .map((id, i) => ({ id, popularity: room.popularity![i] }))
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, count);
}

function tierCountsOf(room: PuzzleRoomRow): Record<Tier, number> | undefined {
  if (!room.popularity || !room.cutoffs) return undefined;
  const counts = Object.fromEntries(TIERS.map((t) => [t, 0])) as Record<Tier, number>;
  for (const p of room.popularity) counts[tierForPopularity(p, room.cutoffs)]++;
  return counts;
}

function PuzzlePanel({
  puzzle,
  names,
}: {
  puzzle: PuzzleWithRooms;
  names: Map<number, { name: string; releaseYear: number }>;
}) {
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <h4 className="font-medium">
        {puzzle.mode} · puzzle {puzzle.id} · <strong>{puzzle.status}</strong> · {puzzle.source}
        <span className="font-normal text-muted-foreground">
          {puzzle.lockedAt && ` · locked ${puzzle.lockedAt.toLocaleString("es-CL")}`}
        </span>
      </h4>
      <table className="w-full">
        <thead className="text-left text-muted-foreground">
          <tr>
            <th className="py-1">Room</th>
            <th>Category</th>
            <th className="text-right">Games</th>
            <th className="text-right">Floor-eligible</th>
            <th className="text-right">Ease</th>
            <th className="pl-4">Tiers (cutoffs)</th>
          </tr>
        </thead>
        <tbody>
          {puzzle.rooms.map((r) => {
            const counts = tierCountsOf(r);
            return (
              <tr key={r.room} className="border-t align-top">
                <td className="py-1 tabular-nums">{r.room}</td>
                <td>
                  <div>{r.nameEsCl}</div>
                  <div className="text-xs text-muted-foreground">
                    {r.nameEn} · {r.categoryKey}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {topGames(r)
                      .map((g) => names.get(g.id)?.name ?? `#${g.id}`)
                      .join(", ")}
                  </div>
                </td>
                <td className="text-right tabular-nums">{r.totalGames}</td>
                <td className="text-right tabular-nums">{r.eligibleGames}</td>
                <td className="text-right tabular-nums">{r.ease.toFixed(1)}</td>
                <td className="pl-4">
                  {counts ? (
                    TIERS.map((t) => (
                      <div key={t} className="tabular-nums">
                        {TIER_EMOJI[t]} {counts[t]}
                        {t !== "legendary" && <span className="text-muted-foreground"> ≥ {r.cutoffs![t].toFixed(3)}</span>}
                      </div>
                    ))
                  ) : (
                    <span className="text-muted-foreground">not locked</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

const pct = (value: number) => `${Math.round(value * 100)}%`;

/** A generator candidate: its score (and the parts, recomputed with today's config), then its rooms in order. */
function CandidatePanel({
  puzzle,
  rank,
  mode,
  topGames,
}: {
  puzzle: PuzzleWithRooms;
  rank: number;
  mode: GameMode;
  topGames: Map<string, string[]>;
}) {
  const parts = scoreRun(puzzle.rooms, mode);
  return (
    <details open={rank === 0} className="rounded-lg border p-4">
      <summary className="cursor-pointer font-medium">
        #{rank + 1} · score {puzzle.score?.toFixed(1) ?? "—"}
        <span className="font-normal text-muted-foreground">
          {" "}
          · familiarity {pct(parts.familiarity)}, coverage {pct(parts.coverage)}, variety {pct(parts.variety)}, pool fit{" "}
          {pct(parts.poolFit)} · puzzle {puzzle.id} · {puzzle.source}
        </span>
      </summary>
      <table className="mt-3 w-full">
        <thead className="text-left text-muted-foreground">
          <tr>
            <th className="py-1">Room</th>
            <th>Category</th>
            <th className="text-right" title="Valid games in the whole catalogue">
              Games
            </th>
            <th className="text-right" title="Floor-eligible (well-known) valid games">
              Known
            </th>
            <th className="text-right" title="Valid games in Normal's top popularity quartile">
              Top Q
            </th>
            <th className="text-right">Ease</th>
          </tr>
        </thead>
        <tbody>
          {puzzle.rooms.map((r) => (
            <tr key={r.room} className="border-t align-top">
              <td className="py-1 tabular-nums">{r.room}</td>
              <td>
                <div>{r.nameEsCl}</div>
                <div className="text-xs text-muted-foreground">
                  {r.nameEn} · {r.categoryKey}
                </div>
                <div className="text-xs text-muted-foreground">{topGames.get(`${puzzle.id}:${r.room}`)?.join(", ")}</div>
              </td>
              <td className="text-right tabular-nums">{r.totalGames}</td>
              <td className="text-right tabular-nums">{r.eligibleGames}</td>
              <td className="text-right tabular-nums">{r.topQuartileGames}</td>
              <td className="text-right tabular-nums">{r.ease.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
