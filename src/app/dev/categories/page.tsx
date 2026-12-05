import type { Metadata } from "next";
import Link from "next/link";

import { GAME_MODES, modeConfig, type GameMode } from "@/config/game";
import { cachedCategories, checkSpecExamples } from "@/lib/categories/inspect";
import { FACET_KINDS, type FacetKind } from "@/lib/categories/membership";
import type { Category } from "@/lib/categories/templates";
import { requireDevTools } from "@/lib/dev/guard";
import { assignTiers, tierCounts, TIERS } from "@/lib/rarity/tiers";
import { TIER_EMOJI } from "@/lib/share/share-text";
import { LOCALES, type Locale } from "@/lib/site";

export const metadata: Metadata = {
  title: "Categorías (dev) · Loot Drop",
  robots: { index: false, follow: false },
};

const PAGE_SIZE = 200;

/** Dev-only view of the category engine (PLAN.md step 6). 404 outside `npm run dev`. */
export default async function CategoriesDevPage(props: PageProps<"/dev/categories">) {
  requireDevTools();
  const params = await props.searchParams;
  const pick = (name: string) => (typeof params[name] === "string" ? (params[name] as string) : undefined);
  const mode: GameMode = GAME_MODES.includes(pick("mode") as GameMode) ? (pick("mode") as GameMode) : "normal";
  const lang: Locale = LOCALES.includes(pick("lang") as Locale) ? (pick("lang") as Locale) : "es-CL";
  const kind = FACET_KINDS.includes(pick("kind") as FacetKind) ? (pick("kind") as FacetKind) : undefined;
  const query = pick("q")?.trim().toLowerCase() ?? "";
  const page = Math.max(0, Number(pick("page")) || 0);
  const selected = pick("key");

  const { asOf, snapshot, catalogue } = await cachedCategories();
  const all = catalogue.categories[mode];
  const filtered = all.filter(
    (c) =>
      (!kind || c.values.some((v) => v.kind === kind)) &&
      (!query || c.names[lang].toLowerCase().includes(query) || c.key.includes(query)),
  );
  const shown = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const detail = selected ? all.find((c) => c.key === selected) : undefined;
  const kindCounts = new Map<FacetKind, number>();
  for (const c of all) for (const k of new Set(c.values.map((v) => v.kind))) kindCounts.set(k, (kindCounts.get(k) ?? 0) + 1);

  const href = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams();
    const merged = { mode, lang, kind, q: query || undefined, page: page ? String(page) : undefined, key: selected, ...changes };
    for (const [k, v] of Object.entries(merged)) if (v) next.set(k, v);
    return `?${next}`;
  };

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 p-6 text-sm">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Categorías (dev)</h1>
        <p className="text-muted-foreground">
          Every valid category of the catalogue as of {asOf} ({snapshot.games.length} games released,{" "}
          {catalogue.values.length} facet values with 15+ games). Normal floor {catalogue.ctx.floor.toFixed(4)} (
          {catalogue.ctx.normalPool.count()} games), top quartile from {catalogue.ctx.topQuartileFrom.toFixed(4)} (
          {catalogue.ctx.topQuartile.count()} games). Only available under <code>npm run dev</code>.
        </p>
      </header>

      <nav className="flex flex-wrap items-center gap-2">
        {GAME_MODES.map((m) => (
          <Chip key={m} href={href({ mode: m, page: undefined, key: undefined })} active={m === mode}>
            {m} · {catalogue.categories[m].length}
          </Chip>
        ))}
        <span className="mx-2 text-muted-foreground">|</span>
        {LOCALES.map((l) => (
          <Chip key={l} href={href({ lang: l })} active={l === lang}>
            {l}
          </Chip>
        ))}
      </nav>

      <nav className="flex flex-wrap gap-1.5">
        <Chip href={href({ kind: undefined, page: undefined })} active={!kind}>
          all facets
        </Chip>
        {FACET_KINDS.filter((k) => kindCounts.has(k)).map((k) => (
          <Chip key={k} href={href({ kind: k, page: undefined })} active={k === kind}>
            {k} · {kindCounts.get(k)}
          </Chip>
        ))}
      </nav>

      <SpecExamples checks={checkSpecExamples(catalogue)} lang={lang} catalogue={catalogue} />

      {detail && <CategoryDetail category={detail} games={snapshot.games} lang={lang} closeHref={href({ key: undefined })} />}

      <section className="space-y-2">
        <form className="flex gap-2">
          <input type="hidden" name="mode" value={mode} />
          <input type="hidden" name="lang" value={lang} />
          {kind && <input type="hidden" name="kind" value={kind} />}
          <input
            name="q"
            defaultValue={query}
            placeholder="Filter by name or key (saturn, desarrollados por…)"
            className="w-full max-w-md rounded-md border bg-background px-3 py-2"
          />
          <button className="rounded-md bg-primary px-4 py-2 text-primary-foreground">Filter</button>
        </form>
        <p className="text-muted-foreground">
          {filtered.length} categories
          {filtered.length > PAGE_SIZE && ` · showing ${page * PAGE_SIZE + 1}–${page * PAGE_SIZE + shown.length}`}
        </p>
        <table className="w-full">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1">Name</th>
              <th>Template</th>
              <th className="text-right">Games</th>
              <th className="text-right">Floor-eligible</th>
              <th className="text-right">Top quartile</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => (
              <tr key={c.key} className="border-t align-top">
                <td className="py-1">
                  <Link href={href({ key: c.key })} className="underline-offset-2 hover:underline">
                    {c.names[lang]}
                  </Link>
                  <div className="text-xs text-muted-foreground">{c.names[lang === "en" ? "es-CL" : "en"]}</div>
                </td>
                <td className="text-muted-foreground">{c.templateId}</td>
                <td className="text-right tabular-nums">{c.stats.total}</td>
                <td className="text-right tabular-nums">{c.stats.eligible}</td>
                <td className="text-right tabular-nums">{c.stats.topQuartile}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex gap-2">
          {page > 0 && <Chip href={href({ page: String(page - 1) })}>← previous</Chip>}
          {(page + 1) * PAGE_SIZE < filtered.length && <Chip href={href({ page: String(page + 1) })}>next →</Chip>}
        </div>
      </section>
    </main>
  );
}

function Chip({ href, active = false, children }: { href: string; active?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`rounded-md border px-2 py-1 ${active ? "border-foreground bg-muted font-medium" : "text-muted-foreground"}`}
    >
      {children}
    </Link>
  );
}

type Catalogue = Awaited<ReturnType<typeof cachedCategories>>["catalogue"];

function SpecExamples({
  checks,
  lang,
  catalogue,
}: {
  checks: ReturnType<typeof checkSpecExamples>;
  lang: Locale;
  catalogue: Catalogue;
}) {
  return (
    <section className="rounded-lg border p-4">
      <h2 className="mb-2 font-medium">The spec&apos;s examples (§6.1)</h2>
      <ul className="space-y-1">
        {checks.map(({ example, validIn, total, eligible, topQuartile }) => {
          const found = validIn ? catalogue.categories[validIn].find((c) => c.key === example.key) : undefined;
          const mark = !validIn ? "✖" : validIn === example.mode ? "✔" : "↷";
          return (
            <li key={example.key}>
              {mark} {found ? found.names[lang] : example.en}{" "}
              <span className="text-muted-foreground">
                · meant for {example.mode}
                {validIn ? `, valid in ${validIn}` : ", not valid"} ·{" "}
                {total === null ? "facet value missing" : `${total} games, ${eligible} floor-eligible, ${topQuartile} top quartile`}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CategoryDetail({
  category,
  games,
  lang,
  closeHref,
}: {
  category: Category;
  games: { name: string; releaseYear: number; popularity: number }[];
  lang: Locale;
  closeHref: string;
}) {
  const { entries, cutoffs } = assignTiers(
    [...category.members].map((i) => ({ id: i, popularity: games[i].popularity })),
    modeConfig(category.mode).tierShares,
  );
  const counts = tierCounts(entries);
  return (
    <section className="space-y-2 rounded-lg border p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-medium">{category.names[lang]}</h2>
          <p className="text-muted-foreground">
            {category.key} · {category.templateId} · {category.stats.total} games, {category.stats.eligible} floor-eligible,{" "}
            {category.stats.topQuartile} top quartile
          </p>
        </div>
        <Link href={closeHref} className="text-muted-foreground">
          close ✕
        </Link>
      </div>
      <p>
        {TIERS.map((t) => (
          <span key={t} className="mr-3">
            {TIER_EMOJI[t]} {counts[t]}
            {t !== "legendary" && <span className="text-muted-foreground"> (≥ {cutoffs[t].toFixed(3)})</span>}
          </span>
        ))}
      </p>
      <ol className="max-h-96 columns-1 overflow-auto sm:columns-2">
        {entries.map((e) => (
          <li key={e.id} className="break-inside-avoid">
            {TIER_EMOJI[e.tier]} {games[e.id].name}{" "}
            <span className="text-muted-foreground">
              ({games[e.id].releaseYear}) {e.popularity.toFixed(3)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
