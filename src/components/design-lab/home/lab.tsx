"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import type { LOOK_DATA } from "@/components/scene/look-data";
import { EXTRA_LOOKS, REGULAR_LOOK, type Look } from "@/components/scene/looks";
import type { GameMode } from "@/config/game";
import { dictionary } from "@/i18n";
import { LOCALES, type Locale } from "@/lib/site";

import { DesktopFrame, PHONES, PhoneFrame } from "../room-layout/frames";
import { COPY } from "./copy";
import { HOMES, type HomeId } from "./layouts";
import { homeSample, LOOK_IDS, SAMPLE_IDS, SAMPLE_LABELS, type LookId, type SampleId } from "./samples";
import { HomeActionsProvider, type HomeActions } from "./shared";

/** Design lab: the home screen and mode select (PLAN.md step 20, spec §2, §3, §9). */

type Device = "phone" | "desktop";

function Toggle<T extends string>({ value, options, onChange, testId }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; testId?: string }) {
  return (
    <div className="inline-flex overflow-hidden rounded-md border" data-testid={testId}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={`px-2.5 py-1 text-sm ${value === o.id ? "bg-foreground text-background" : "hover:bg-muted"}`}
          aria-pressed={value === o.id}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The look to draw: its art loads on demand, as the dev option's does (`useDevLook`). */
function useLabLook(id: LookId): Look {
  const [data, setData] = useState<typeof LOOK_DATA | null>(null);
  useEffect(() => {
    if (id !== "adventurer" && !data) void import("@/components/scene/look-data").then((m) => setData(m.LOOK_DATA));
  }, [id, data]);
  return id === "adventurer" ? REGULAR_LOOK : (data?.[id] ?? REGULAR_LOOK);
}

type Overlay = { kind: "stats" } | { kind: "play"; mode: GameMode } | null;

/**
 * One home with its buttons wired to the lab: a mode's button says where it would go, the stats button shows the
 * placeholder, "change" cycles the adventurer looks, the language switch changes the lab's language.
 */
function HomeStage({ children, locale, setLocale, cycleLook, fixed = false }: { children: ReactNode; locale: Locale; setLocale: (l: Locale) => void; cycleLook: (step?: 1 | -1) => void; fixed?: boolean }) {
  const [overlay, setOverlay] = useState<Overlay>(null);
  const actions: HomeActions = useMemo(
    () => ({ play: (mode) => setOverlay({ kind: "play", mode }), stats: () => setOverlay({ kind: "stats" }), changeLook: cycleLook, setLocale }),
    [cycleLook, setLocale],
  );
  useEffect(() => {
    if (overlay?.kind !== "play") return;
    const id = setTimeout(() => setOverlay(null), 1600);
    return () => clearTimeout(id);
  }, [overlay]);
  const dict = dictionary(locale);
  return (
    <HomeActionsProvider value={actions}>
      {children}
      {overlay?.kind === "stats" && (
        <div className={`${fixed ? "fixed" : "absolute"} inset-0 z-20 flex items-center justify-center bg-black/65 p-6`} onClick={() => setOverlay(null)} data-testid="home-stats-placeholder">
          <div role="dialog" aria-label={dict.home.stats} className="max-w-xs rounded-md border border-white/20 bg-[#14101f] p-4 text-sm text-white">
            <p className="font-pixel-art mb-2 text-xs">{dict.home.stats}</p>
            <p className="text-white/75">{COPY[locale].statsSoon}</p>
            <button type="button" className="mt-3 rounded-sm border border-white/30 px-2 py-1 text-xs" onClick={() => setOverlay(null)}>
              {dict.common.close}
            </button>
          </div>
        </div>
      )}
      {overlay?.kind === "play" && (
        <div className={`${fixed ? "fixed" : "absolute"} inset-x-0 bottom-3 z-20 flex justify-center`} data-testid="home-play-toast">
          <span className="rounded-md bg-black/85 px-3 py-1.5 text-xs text-white">lab: would open /play/{overlay.mode}</span>
        </div>
      )}
    </HomeActionsProvider>
  );
}

export interface LiveOptions {
  home: HomeId;
  sample: SampleId;
  locale: Locale;
  reduced: boolean;
  look: LookId;
}

export function HomeLab({ live }: { live: LiveOptions | null }) {
  const [sampleId, setSampleId] = useState<SampleId>(live?.sample ?? "fresh");
  const [locale, setLocale] = useState<Locale>(live?.locale ?? "es-CL");
  const [reduced, setReduced] = useState(live?.reduced ?? false);
  const [lookId, setLookId] = useState<LookId>(live?.look ?? "adventurer");
  const [device, setDevice] = useState<Device>("phone");
  const [phoneId, setPhoneId] = useState(PHONES[0].id);
  const [replay, setReplay] = useState(0);
  const s = useMemo(() => homeSample(sampleId), [sampleId]);
  const look = useLabLook(lookId);
  const phone = PHONES.find((p) => p.id === phoneId) ?? PHONES[0];
  const cycleLook = useMemo(() => (step: 1 | -1 = 1) => setLookId((id) => LOOK_IDS[(LOOK_IDS.indexOf(id) + step + LOOK_IDS.length) % LOOK_IDS.length]), []);

  if (live) {
    const home = HOMES.find((h) => h.id === live.home)!;
    return (
      <div className="fixed inset-0 z-50 overflow-x-hidden overflow-y-auto bg-[#0b0814]" data-testid="home-live">
        <HomeStage locale={locale} setLocale={setLocale} cycleLook={cycleLook} fixed>
          <home.Component s={s} locale={locale} reduced={reduced} look={look} />
        </HomeStage>
        <Link href="?" className="fixed right-2 bottom-2 z-50 rounded bg-black/70 px-2 py-0.5 text-[10px] text-white/80">
          exit lab view
        </Link>
      </div>
    );
  }

  const key = `${sampleId}-${locale}-${reduced}-${replay}`;
  const liveHref = (home: HomeId) => `?live=${home}&sample=${sampleId}&lang=${locale}${reduced ? "&reduced=1" : ""}${lookId !== "adventurer" ? `&look=${lookId}` : ""}`;

  return (
    <div className="space-y-5">
      <div className="sticky top-0 z-40 flex flex-wrap items-center gap-3 rounded-md border bg-background/95 p-3 text-sm backdrop-blur" data-testid="home-lab-controls">
        <Toggle<SampleId> value={sampleId} onChange={setSampleId} testId="home-lab-sample" options={SAMPLE_IDS.map((id) => ({ id, label: SAMPLE_LABELS[id] }))} />
        <Toggle<Locale> value={locale} onChange={setLocale} testId="home-lab-locale" options={LOCALES.map((l) => ({ id: l, label: l === "en" ? "English" : "Español" }))} />
        <Toggle<Device>
          value={device}
          onChange={setDevice}
          testId="home-lab-device"
          options={[
            { id: "phone", label: "Phones" },
            { id: "desktop", label: "Desktop" },
          ]}
        />
        {device === "phone" && (
          <select value={phoneId} onChange={(e) => setPhoneId(e.target.value)} className="rounded-md border bg-transparent px-2 py-1" data-testid="home-lab-phone">
            {PHONES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        )}
        <label className="flex items-center gap-1.5">
          Character
          <select value={lookId} onChange={(e) => setLookId(e.target.value as LookId)} className="rounded-md border bg-transparent px-2 py-1" data-testid="home-lab-look">
            <option value="adventurer">{REGULAR_LOOK.name} (regular)</option>
            {EXTRA_LOOKS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} data-testid="home-lab-reduced" /> Reduced motion
        </label>
        <button type="button" onClick={() => setReplay((n) => n + 1)} className="rounded-md border px-2.5 py-1 hover:bg-muted">
          ↻ Replay entrance
        </button>
        <span className="text-xs text-muted-foreground">
          Puzzle #{s.puzzleNumber} · boss {s.boss}
        </span>
      </div>

      <div className={device === "desktop" ? "space-y-10" : "flex flex-wrap gap-8"}>
        {HOMES.map(({ id, letter, title, Component, summary, good, bad }) => {
          const home = (
            <HomeStage locale={locale} setLocale={setLocale} cycleLook={cycleLook}>
              <div className="h-full overflow-x-hidden overflow-y-auto overscroll-contain" data-testid={`home-${id}-scroller`}>
                <Component key={key} s={s} locale={locale} reduced={reduced} look={look} />
              </div>
            </HomeStage>
          );
          return (
            <section key={id} className="space-y-2" data-testid={`home-${id}-section`}>
              <h2 className="font-semibold">
                {letter} · {title}
              </h2>
              {device === "desktop" ? <DesktopFrame>{home}</DesktopFrame> : <PhoneFrame phone={phone} keyboard={false}>{home}</PhoneFrame>}
              <div className={`space-y-1 text-xs ${device === "desktop" ? "max-w-4xl" : "max-w-[410px]"}`}>
                <p>{summary}</p>
                <div className="grid gap-x-4 sm:grid-cols-2">
                  <ul className="space-y-0.5 text-green-400">
                    {good.map((n) => (
                      <li key={n}>+ {n}</li>
                    ))}
                  </ul>
                  <ul className="space-y-0.5 text-amber-400">
                    {bad.map((n) => (
                      <li key={n}>− {n}</li>
                    ))}
                  </ul>
                </div>
                <Link href={liveHref(id)} className="underline underline-offset-4">
                  Open full page on this device
                </Link>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
