import Link from "next/link";

import { approveAction, discardAction, unapproveAction } from "@/app/admin/actions";
import { ActionButton } from "@/components/admin/action-form";
import { AdminShell } from "@/components/admin/admin-shell";
import { RenameForm } from "@/components/admin/rename-form";
import { RegenerationBanner } from "@/components/admin/regeneration-banner";
import { RerollPanel } from "@/components/admin/reroll-panel";
import { GAME_CONFIG, GAME_MODES, type GameMode } from "@/config/game";
import { regenerationJobs } from "@/lib/admin/regeneration-queue";
import { cooldownClashes, refusal, type AdminPuzzle } from "@/lib/admin/rules";
import { adminDay, adminToday, puzzleSummaries, type AdminDayPuzzle } from "@/lib/admin/service";
import { requireAdminPage } from "@/lib/admin/session";
import { addDays, isIsoDate, puzzleNumber } from "@/lib/puzzles/day";
import { scoreRun } from "@/lib/puzzles/generator";
import { cooldownReachDays, neighboursFor, topCandidate, type ExistingPuzzle } from "@/lib/puzzles/upcoming";
import { TIERS } from "@/lib/rarity/tiers";
import { TIER_EMOJI } from "@/lib/share/share-text";

/**
 * The actions run on this route, and the later days' regeneration they queue runs after their response (`after`,
 * several seconds a day, possibly behind another one): it gets the route's whole duration.
 */
export const maxDuration = 300;

const pct = (v: number) => `${Math.round(v * 100)}%`;
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });

/**
 * The puzzles of today and the next days (PLAN.md step 23, spec §6.4), one mode and day at a time: the chosen
 * puzzle and the candidates, best first, with approve, send back, discard, reroll and rename.
 */
export default async function AdminPuzzlesPage(props: PageProps<"/admin">) {
  await requireAdminPage();
  const params = await props.searchParams;
  const today = adminToday();
  const last = addDays(today, GAME_CONFIG.admin.daysAhead);
  const mode: GameMode = GAME_MODES.includes(params.mode as GameMode) ? (params.mode as GameMode) : "normal";
  const asked = typeof params.date === "string" && isIsoDate(params.date) ? params.date : addDays(today, 1);
  const date = asked < today ? today : asked > last ? last : asked;
  const dates = Array.from({ length: GAME_CONFIG.admin.daysAhead + 1 }, (_, i) => addDays(today, i));

  const reach = cooldownReachDays(mode);
  const [nearby, day] = await Promise.all([puzzleSummaries(addDays(today, -reach), addDays(last, reach)), adminDay(date, mode)]);
  const neighbours = neighboursFor(date, mode, nearby, new Map());
  const chosen = day.filter((p) => p.status !== "candidate");
  const candidates = day
    .filter((p) => p.status === "candidate")
    .sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity) || a.id - b.id);
  const top = topCandidate(day);
  const locked = chosen.find((p) => p.status === "locked");
  const href = (d: string, m: GameMode = mode) => `/admin?mode=${m}&date=${d}`;

  return (
    <AdminShell active="puzzles">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Mode">
        {GAME_MODES.map((m) => (
          <Link
            key={m}
            href={href(date, m)}
            aria-current={m === mode ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 capitalize ${m === mode ? "bg-zinc-100 text-zinc-950" : "border border-zinc-700 text-zinc-300"}`}
          >
            {m}
          </Link>
        ))}
      </div>

      <ol className="grid grid-cols-4 gap-2 sm:grid-cols-8" aria-label="Days">
        {dates.map((d) => (
          <li key={d}>
            <DayChip date={d} today={today} selected={d === date} href={href(d)} puzzles={nearby.filter((p) => p.date === d && p.mode === mode)} />
          </li>
        ))}
      </ol>
      <p className="text-xs text-zinc-400">
        A 🔒 day already has a locked puzzle, so its candidates can&apos;t be approved. On “can discard” days, open the day
        and use Discard sample first; “played” and “live” days stay as they are.
      </p>
      <RegenerationBanner jobs={regenerationJobs()} />

      <section className="space-y-3">
        <h1 className="text-lg font-semibold">
          {weekday(date)} {date} · #{puzzleNumber(date)} · <span className="capitalize">{mode}</span>
          {date === today && <span className="font-normal text-zinc-400"> · today, being played</span>}
        </h1>
        {neighbours.length > 0 && (
          <p className="text-xs text-zinc-400">
            Cooldown compares against {neighbours.map((n) => n.date.slice(5)).join(", ")} (chosen puzzles, and earlier days&apos; top
            candidates).
          </p>
        )}

        <h2 className="font-medium text-zinc-300">Chosen</h2>
        {chosen.length ? (
          chosen.map((p) => <PuzzleCard key={p.id} puzzle={p} today={today} neighbours={neighbours} isTop={false} />)
        ) : (
          <p className="text-zinc-400">None yet: approve a candidate, or the cron auto-approves the top one (step 24).</p>
        )}

        <h2 className="pt-2 font-medium text-zinc-300">Candidates ({candidates.length}), best first</h2>
        {locked && (
          <p className="text-xs text-zinc-400">
            The day is locked (puzzle {locked.id}), so no candidate can be approved
            {refusal("discard", locked, today) === null ? ": discard the sample above to choose one." : "."}
          </p>
        )}
        {candidates.length === 0 && <p className="text-zinc-400">None. Run npm run puzzles:generate.</p>}
        {candidates.map((p, rank) => (
          <PuzzleCard
            key={p.id}
            puzzle={p}
            today={today}
            neighbours={neighbours}
            rank={rank}
            isTop={p.id === top?.id}
            dayLocked={Boolean(locked)}
          />
        ))}
      </section>
    </AdminShell>
  );
}

function DayChip({ date, today, selected, href, puzzles }: { date: string; today: string; selected: boolean; href: string; puzzles: ExistingPuzzle[] }) {
  const chosen = puzzles.find((p) => p.status !== "candidate");
  const candidates = puzzles.filter((p) => p.status === "candidate").length;
  const state = chosen
    ? chosen.status === "locked"
      ? date === today
        ? "🔒 live"
        : refusal("discard", chosen, today) === null
          ? "🔒 can discard"
          : chosen.hasRuns
            ? "🔒 played"
            : "🔒 locked"
      : "✓ approved"
    : candidates
      ? `${candidates} cand.`
      : "⚠ none";
  return (
    <Link
      href={href}
      aria-current={selected ? "date" : undefined}
      data-testid={`day-${date}`}
      className={`block rounded-md border px-2 py-1.5 text-center leading-tight ${selected ? "border-amber-400 bg-zinc-800" : "border-zinc-700 hover:bg-zinc-900"}`}
    >
      <span className="block text-xs text-zinc-400">{date === today ? "today" : weekday(date)}</span>
      <span className="block font-medium tabular-nums">{date.slice(5)}</span>
      <span className="block text-xs text-zinc-300">{state}</span>
    </Link>
  );
}

const STATUS_STYLE = {
  candidate: "bg-zinc-700 text-zinc-100",
  approved: "bg-emerald-500 text-zinc-950",
  locked: "bg-sky-400 text-zinc-950",
} as const;

function PuzzleCard({
  puzzle,
  today,
  neighbours,
  rank,
  isTop,
  dayLocked = false,
}: {
  puzzle: AdminDayPuzzle;
  today: string;
  neighbours: ReturnType<typeof neighboursFor>;
  rank?: number;
  isTop: boolean;
  dayLocked?: boolean;
}) {
  const parts = scoreRun(puzzle.rooms, puzzle.mode);
  const clashes = cooldownClashes(
    puzzle.rooms.map((r) => r.categoryKey),
    puzzle.date,
    puzzle.mode,
    neighbours,
  );
  const allowed = (action: Parameters<typeof refusal>[0]) => refusal(action, puzzle as AdminPuzzle, today) === null;
  const canReroll = allowed("reroll");
  const canRename = allowed("rename");
  return (
    <details open={rank === undefined || rank === 0} className="rounded-lg border border-zinc-700 p-3" data-testid={`puzzle-${puzzle.id}`}>
      <summary className="cursor-pointer space-x-2">
        {rank !== undefined && <span className="font-medium">#{rank + 1}</span>}
        <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[puzzle.status]}`}>{puzzle.status}</span>
        <span>score {puzzle.score?.toFixed(1) ?? "—"}</span>
        <span className="text-xs text-zinc-400">
          puzzle {puzzle.id} · {puzzle.source}
          {isTop && " · top candidate"}
          {puzzle.hasRuns && " · has runs"}
        </span>
      </summary>

      <div className="mt-2 space-y-3">
        <p className="text-xs text-zinc-400">
          Familiarity {pct(parts.familiarity)} · coverage {pct(parts.coverage)} · variety {pct(parts.variety)} · pool fit {pct(parts.poolFit)}
          {puzzle.approvedAt && ` · approved ${puzzle.approvedAt.toISOString().slice(0, 16).replace("T", " ")} UTC`}
          {puzzle.lockedAt && ` · locked ${puzzle.lockedAt.toISOString().slice(0, 16).replace("T", " ")} UTC`}
        </p>

        <div className="flex flex-wrap gap-2">
          {allowed("approve") && !dayLocked && (
            <ActionButton
              action={approveAction}
              fields={{ puzzleId: puzzle.id }}
              tone="primary"
              pendingLabel={isTop ? "Approving…" : "Approving, regenerating later days…"}
              testId={`approve-${puzzle.id}`}
            >
              Approve{isTop ? "" : " (regenerates later days)"}
            </ActionButton>
          )}
          {allowed("unapprove") && (
            <ActionButton action={unapproveAction} fields={{ puzzleId: puzzle.id }} pendingLabel="Sending back…" testId={`unapprove-${puzzle.id}`}>
              Back to candidates
            </ActionButton>
          )}
          {allowed("discard") && (
            <ActionButton
              action={discardAction}
              fields={{ puzzleId: puzzle.id }}
              tone="danger"
              pendingLabel="Discarding…"
              confirm={`Delete sample puzzle ${puzzle.id} (${puzzle.date}, ${puzzle.mode})? It has no runs; the day's candidates stay.`}
            >
              Discard sample
            </ActionButton>
          )}
        </div>

        <ol className="space-y-2">
          {puzzle.rooms.map((r, i) => (
            <li key={r.room} className="space-y-1.5 rounded-md bg-zinc-900/60 p-2.5">
              <div className="flex gap-2">
                <span className="w-5 shrink-0 font-semibold tabular-nums text-zinc-400">{r.room}</span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-medium break-words">{r.nameEsCl}</div>
                  <div className="text-xs break-words text-zinc-400">
                    {r.nameEn} · <code className="break-all">{r.categoryKey}</code>
                  </div>
                  <div className="text-xs text-zinc-400 tabular-nums">
                    {r.totalGames} games · {r.eligibleGames} known · top Q {r.topQuartileGames} · ease {r.ease.toFixed(1)}
                    {r.accepted > 0 && ` · +${r.accepted} from reports`}
                  </div>
                  {r.tierCounts && (
                    <div className="text-xs text-zinc-400 tabular-nums">{TIERS.map((t) => `${TIER_EMOJI[t]} ${r.tierCounts![t]}`).join("  ")}</div>
                  )}
                  <div className="text-xs text-zinc-300">{r.topGames.join(", ")}</div>
                  {clashes[i].length > 0 && (
                    <div className="text-xs text-amber-300">⚠ Cooldown clash with {clashes[i].join(", ")}</div>
                  )}
                </div>
              </div>
              {(canReroll || canRename) && (
                <div className="flex flex-wrap items-start gap-2 pl-7">
                  {canRename && <RenameForm puzzleId={puzzle.id} room={r.room} nameEsCl={r.nameEsCl} nameEn={r.nameEn} />}
                  {canReroll && <RerollPanel puzzleId={puzzle.id} room={r.room} />}
                </div>
              )}
            </li>
          ))}
        </ol>
      </div>
    </details>
  );
}

