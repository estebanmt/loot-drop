import type { Metadata } from "next";
import Link from "next/link";

import { catalogueTotals, gameDetail, platformCounts, searchCatalogue } from "@/lib/catalogue/inspect";
import { requireDevTools } from "@/lib/dev/guard";

export const metadata: Metadata = {
  title: "Catálogo (dev) · Loot Drop",
  robots: { index: false, follow: false },
};

const coverUrl = (imageId: string) => `https://images.igdb.com/igdb/image/upload/t_cover_small/${imageId}.jpg`;

/** Dev-only view of Loot Drop's own IGDB catalogue (PLAN.md step 3). 404 outside `npm run dev`. */
export default async function CatalogueDevPage(props: PageProps<"/dev/catalogue">) {
  requireDevTools();
  const params = await props.searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const selectedId = Number(params.id) || undefined;

  const [{ totals, lastRun }, platforms, results] = await Promise.all([
    catalogueTotals(),
    platformCounts(),
    query.length >= 2 ? searchCatalogue(query) : Promise.resolve([]),
  ]);
  const detailId = selectedId ?? results[0]?.id;
  const detail = detailId ? await gameDetail(detailId) : undefined;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 p-6 text-sm">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Catálogo IGDB (dev)</h1>
        <p className="text-muted-foreground">
          Loot Drop&apos;s own catalogue in the <code>loot_drop</code> schema. Only available under{" "}
          <code>npm run dev</code>.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Games" value={totals.games} />
        <Stat label="Complete tier" value={totals.complete} />
        <Stat label="Light tier" value={totals.light} />
        <Stat label="With “Played”" value={totals.with_played} />
        <Stat label="Remakes / remasters" value={`${totals.remakes} / ${totals.remasters}`} />
        <Stat label="Expansions" value={totals.expansions} />
        <Stat label="Aliases" value={totals.aliases} />
        <Stat label="…from folded versions" value={totals.version_aliases} />
      </section>

      {lastRun && (
        <section className="rounded-lg border p-4">
          <h2 className="mb-2 font-medium">Last sync</h2>
          <p>
            #{lastRun.id} · {lastRun.kind} · <strong>{lastRun.status}</strong> · started{" "}
            {new Date(lastRun.started_at).toLocaleString("es-CL")}
          </p>
          {lastRun.error && <pre className="mt-2 whitespace-pre-wrap text-destructive">{lastRun.error}</pre>}
          {lastRun.stats && (
            <pre className="mt-2 max-h-48 overflow-auto rounded bg-muted p-2 text-xs">
              {JSON.stringify(lastRun.stats, null, 2)}
            </pre>
          )}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-medium">Search a game</h2>
        <form className="flex gap-2">
          <input
            name="q"
            defaultValue={query}
            placeholder="Final Fantasy VII, FF7, Zelda…"
            className="w-full max-w-md rounded-md border bg-background px-3 py-2"
          />
          <button className="rounded-md bg-primary px-4 py-2 text-primary-foreground">Search</button>
        </form>
        {query.length >= 2 && results.length === 0 && <p className="text-muted-foreground">No matches.</p>}
        {results.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {results.map((r) => (
              <li key={r.id}>
                <Link
                  href={`?q=${encodeURIComponent(query)}&id=${r.id}`}
                  className={`block rounded-md border px-2 py-1 ${r.id === detailId ? "border-foreground" : ""}`}
                >
                  {r.name} <span className="text-muted-foreground">({r.release_year}, {r.game_type}, {r.tier})</span>
                  {r.matched && <span className="text-muted-foreground"> · alias “{r.matched}”</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
        {detail && <GameDetail detail={detail} />}
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Games per platform (top {platforms.length})</h2>
        <table className="w-full max-w-2xl">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1">Platform</th>
              <th>Gen</th>
              <th className="text-right">Own release</th>
              <th className="text-right">Incl. folded versions</th>
            </tr>
          </thead>
          <tbody>
            {platforms.map((p) => (
              <tr key={p.slug} className="border-t">
                <td className="py-1">
                  {p.name} <span className="text-muted-foreground">({p.slug})</span>
                </td>
                <td>{p.generation ?? "—"}</td>
                <td className="text-right tabular-nums">{p.own}</td>
                <td className="text-right tabular-nums">{p.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function GameDetail({ detail }: { detail: NonNullable<Awaited<ReturnType<typeof gameDetail>>> }) {
  const g = detail.game as Record<string, string | number | null>;
  const facet = (label: string, values: string[]) =>
    values.length > 0 && (
      <div>
        <dt className="text-muted-foreground">{label}</dt>
        <dd>{values.join(", ")}</dd>
      </div>
    );

  return (
    <article className="flex gap-4 rounded-lg border p-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- dev page, IGDB CDN */}
      <img src={coverUrl(String(g.cover_image_id))} alt="" className="h-32 w-24 rounded object-cover" />
      <div className="space-y-3">
        <div>
          <h3 className="text-lg font-semibold">{g.name}</h3>
          <p className="text-muted-foreground">
            IGDB {g.id} · {g.game_type} · {g.tier} tier · released {String(g.first_release_date)} · rating count{" "}
            {g.total_rating_count} · played {g.played ?? "—"}
            {g.parent_name && <> · original: {g.parent_name}</>}
          </p>
        </div>
        <dl className="grid gap-2 sm:grid-cols-2">
          {facet(
            "Platforms",
            detail.platforms.map((p) => (p.via_version ? `${p.name} (via version)` : p.name)),
          )}
          {facet(
            "Companies",
            detail.companies.map((c) => {
              const roles = [c.developer && "dev", c.publisher && "pub", c.porting && "port"].filter(Boolean).join("/");
              return `${c.name} (${roles}${c.via_version ? ", via version" : ""})`;
            }),
          )}
          {facet("Genres", detail.genres)}
          {facet("Themes", detail.themes)}
          {facet("Game modes", detail.gameModes)}
          {facet("Perspectives", detail.perspectives)}
          {facet("Franchises", detail.franchises)}
          {facet("Engines", detail.engines)}
          {facet("Keywords", detail.keywords)}
          {facet(
            "Remakes / remasters / expansions",
            detail.remakes.map((r) => `${r.name} (${r.game_type})`),
          )}
          {facet(
            "Aliases",
            detail.aliases.map((a) => `${a.name} [${a.source}]`),
          )}
        </dl>
      </div>
    </article>
  );
}
