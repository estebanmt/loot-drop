import { AdminShell } from "@/components/admin/admin-shell";
import { GAME_CONFIG, GAME_MODES } from "@/config/game";
import { adminToday, tuningSummaries } from "@/lib/admin/service";
import { requireAdminPage } from "@/lib/admin/session";
import type { DaySummary } from "@/lib/admin/tuning";
import { puzzleNumber } from "@/lib/puzzles/day";
import { bossRequirement } from "@/lib/scoring/boss";

const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
const num = (v: number | null) => (v === null ? "—" : Math.round(v).toString());

/**
 * Tuning (PLAN.md step 23): per mode and day, finished runs, the boss win rate and how the Gear Score spread
 * against the requirement, plus each room's answer rate. Step 25 tunes the requirements (spec §4: 30–40 % wins).
 */
export default async function AdminTuningPage() {
  await requireAdminPage();
  const today = adminToday();
  const days = await tuningSummaries(today);
  return (
    <AdminShell active="tuning">
      <p className="text-xs text-zinc-400">
        Runs from launch ({GAME_CONFIG.day.launchDate}) on, the last {GAME_CONFIG.admin.tuningDays} days and any later dev dates. Target win rate
        30–40 % (spec §4).
      </p>
      {GAME_MODES.map((mode) => {
        const ofMode = days.filter((d) => d.mode === mode);
        const finished = ofMode.reduce((n, d) => n + d.finished, 0);
        const wins = ofMode.reduce((n, d) => n + d.wins, 0);
        return (
          <section key={mode} className="space-y-3">
            <h2 className="text-lg font-semibold">
              <span className="capitalize">{mode}</span>{" "}
              <span className="text-sm font-normal text-zinc-400">
                · {finished} finished runs, {pct(finished ? wins / finished : null)} won · boss needs {bossRequirement(mode, today)} Aura today
              </span>
            </h2>
            {ofMode.length === 0 && <p className="text-zinc-400">No runs yet.</p>}
            <div className="grid gap-3 md:grid-cols-2">
              {ofMode.map((d) => (
                <DayPanel key={d.date} day={d} today={today} />
              ))}
            </div>
          </section>
        );
      })}
    </AdminShell>
  );
}

function DayPanel({ day, today }: { day: DaySummary; today: string }) {
  return (
    <article className="space-y-2 rounded-lg border border-zinc-700 p-3">
      <h3 className="font-medium">
        {day.date} · #{puzzleNumber(day.date)}
        {day.date === today && <span className="text-zinc-400"> · today</span>}
        {day.date > today && <span className="text-zinc-400"> · dev</span>}
      </h3>
      <dl className="grid grid-cols-4 gap-1 text-center tabular-nums">
        {[
          ["Started", day.started],
          ["Finished", day.finished],
          ["Won", pct(day.winRate)],
          ["Median Aura", num(day.medianGs)],
        ].map(([label, value]) => (
          <div key={label} className="rounded bg-zinc-900 py-1">
            <dt className="text-xs text-zinc-400">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {day.finished > 0 ? <GsHistogram day={day} /> : <p className="text-xs text-zinc-400">No finished runs yet.</p>}
      <p className="text-xs text-zinc-400 tabular-nums">
        Answered per room: {day.roomRates.map((r, i) => `${i + 1}: ${pct(r)}`).join(" · ")}
      </p>
    </article>
  );
}

/**
 * GS of the day's finished runs in buckets: one bar per bucket (count on top, hover for the range), the buckets at
 * or above the requirement drawn in the win colour, and a marker at the requirement.
 */
function GsHistogram({ day }: { day: DaySummary }) {
  const max = Math.max(1, ...day.buckets.map((b) => b.count));
  const span = day.buckets.at(-1)!.to;
  return (
    <figure className="space-y-1">
      <figcaption className="text-xs text-zinc-400">
        Aura of finished runs (mean {num(day.meanGs)}), boss at {day.requirement}
      </figcaption>
      <div className="relative">
        <div className="flex h-24 items-end gap-0.5 border-b border-zinc-600">
          {day.buckets.map((b) => (
            <div key={b.from} className="flex h-full flex-1 flex-col justify-end" title={`${b.from}–${b.to - 1} Aura: ${b.count} run${b.count === 1 ? "" : "s"}`}>
              {b.count > 0 && <span className="text-center text-[10px] text-zinc-300 tabular-nums">{b.count}</span>}
              <div
                className={`rounded-t ${b.from >= day.requirement ? "bg-amber-400" : "bg-sky-500"}`}
                style={{ height: `${(b.count / max) * 80}%`, minHeight: b.count ? 2 : 0 }}
              />
            </div>
          ))}
        </div>
        <div
          className="pointer-events-none absolute inset-y-0 border-l border-dashed border-zinc-300"
          style={{ left: `${(day.requirement / span) * 100}%` }}
          aria-hidden
        />
      </div>
      <div className="flex justify-between text-[10px] text-zinc-500 tabular-nums">
        <span>0</span>
        <span>{span}</span>
      </div>
    </figure>
  );
}
