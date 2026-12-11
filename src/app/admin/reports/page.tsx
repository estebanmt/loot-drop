import { approveReportAction, rejectReportAction } from "@/app/admin/actions";
import { ActionButton } from "@/components/admin/action-form";
import { AdminShell } from "@/components/admin/admin-shell";
import { pendingReports, resolvedReports } from "@/lib/admin/service";
import { requireAdminPage } from "@/lib/admin/session";
import { puzzleNumber } from "@/lib/puzzles/day";
import { TIER_EMOJI } from "@/lib/share/share-text";

const when = (d: Date | null) => (d ? `${d.toISOString().slice(0, 16).replace("T", " ")} UTC` : "—");

/**
 * Pending answer reports (spec §7, D46), one entry per game and room however many players sent it. Approving makes
 * the game valid in that room from the next answer on, with the tier the room's stored cutoffs give it (D13);
 * finished runs keep their result.
 */
export default async function AdminReportsPage() {
  await requireAdminPage();
  const [pending, resolved] = await Promise.all([pendingReports(), resolvedReports()]);
  return (
    <AdminShell active="reports">
      <section className="space-y-3">
        <h1 className="text-lg font-semibold">Pending reports ({pending.length})</h1>
        <p className="text-xs text-zinc-400">
          Approving adds the game to the room for every later answer (runs in progress included), at the tier its popularity reaches on the room&apos;s
          stored cutoffs. Finished runs keep their result. Reports from before launch (the browser tests&apos; date) aren&apos;t listed.
        </p>
        {pending.length === 0 && <p className="text-zinc-400">Nothing to review.</p>}
        <ul className="space-y-3">
          {pending.map((r) => (
            <li key={`${r.puzzleId}:${r.room}:${r.gameId}`} className="space-y-2 rounded-lg border border-zinc-700 p-3" data-testid="report">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="text-base font-medium">{r.gameName}</div>
                <div className="text-xs text-zinc-400">
                  {r.reports} report{r.reports === 1 ? "" : "s"} · {when(r.firstAt)}
                  {r.reports > 1 && ` … ${when(r.lastAt)}`}
                </div>
              </div>
              <div className="text-xs text-zinc-400">
                Released {r.firstReleaseDate || "?"} · game {r.gameId}
              </div>
              <div>
                <span className="capitalize">{r.mode}</span> {r.date} (#{puzzleNumber(r.date)}) · room {r.room}: <strong>{r.nameEsCl}</strong>
                <div className="text-xs break-words text-zinc-400">
                  {r.nameEn} · <code className="break-all">{r.categoryKey}</code> · {r.validGames} valid games
                </div>
                <div className="text-xs text-zinc-300">e.g. {r.topGames.join(", ")}</div>
              </div>
              <p className="text-sm">
                {r.decision.action === "accept" && (
                  <>
                    Approving makes it valid as {TIER_EMOJI[r.decision.tier]} <strong className="capitalize">{r.decision.tier}</strong>.
                  </>
                )}
                {r.decision.action === "already_valid" && "Already valid in this room (another report was approved): approving only closes the reports."}
                {r.decision.action === "refused" && <span className="text-amber-300">Can&apos;t be approved: {r.decision.reason}</span>}
              </p>
              <div className="flex flex-wrap gap-2">
                {r.decision.action !== "refused" && (
                  <ActionButton
                    action={approveReportAction}
                    fields={{ puzzleId: r.puzzleId, room: r.room, gameId: r.gameId }}
                    tone="primary"
                    pendingLabel="Approving…"
                    testId="approve-report"
                  >
                    Approve
                  </ActionButton>
                )}
                <ActionButton
                  action={rejectReportAction}
                  fields={{ puzzleId: r.puzzleId, room: r.room, gameId: r.gameId }}
                  tone="danger"
                  pendingLabel="Rejecting…"
                  testId="reject-report"
                >
                  Reject
                </ActionButton>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium text-zinc-300">Recently resolved</h2>
        {resolved.length === 0 ? (
          <p className="text-zinc-400">None yet.</p>
        ) : (
          <ul className="space-y-1 text-xs text-zinc-300">
            {resolved.map((r) => (
              <li key={r.id}>
                <span className={r.status === "approved" ? "text-emerald-400" : "text-red-400"}>{r.status}</span> · {r.gameName ?? "?"} ·{" "}
                <span className="capitalize">{r.mode}</span> {r.date} room {r.room} · {when(r.resolvedAt)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminShell>
  );
}
