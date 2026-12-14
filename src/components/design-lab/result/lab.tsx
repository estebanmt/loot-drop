"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { GAME_MODES, type GameMode } from "@/config/game";
import { bossRequirement } from "@/lib/scoring/boss";
import { LOCALES, type Locale } from "@/lib/site";

import { DesktopFrame, PHONES, PhoneFrame } from "../room-layout/frames";
import { LAYOUTS, type LayoutId } from "./layouts";
import { sample, SAMPLE_DATE, sampleId, type Outcome, type SampleId } from "./samples";

/** Design lab: the result screen and character sheet (PLAN.md step 18, spec §8). */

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

export interface LiveOptions {
  layout: LayoutId;
  sample: SampleId;
  locale: Locale;
  reduced: boolean;
}

export function ResultLab({ live }: { live: LiveOptions | null }) {
  const [outcome, setOutcome] = useState<Outcome>("win");
  const [mode, setMode] = useState<GameMode>("normal");
  const [locale, setLocale] = useState<Locale>("es-CL");
  const [reduced, setReduced] = useState(false);
  const [device, setDevice] = useState<Device>("phone");
  const [phoneId, setPhoneId] = useState(PHONES[0].id);
  const [replay, setReplay] = useState(0);
  const id = sampleId(mode, outcome);
  const r = useMemo(() => sample(live?.sample ?? id), [live?.sample, id]);
  const phone = PHONES.find((p) => p.id === phoneId) ?? PHONES[0];

  if (live) {
    const layout = LAYOUTS.find((l) => l.id === live.layout)!;
    return (
      <div className="relative flex-1 bg-[#14101f]" data-testid="result-live">
        <layout.Component r={r} locale={live.locale} reduced={live.reduced} />
        <Link href="?" className="fixed right-2 bottom-2 z-50 rounded bg-black/70 px-2 py-0.5 text-[10px] text-white/80">
          exit lab view
        </Link>
      </div>
    );
  }

  const key = `${id}-${locale}-${reduced}-${replay}`;
  const liveHref = (layout: LayoutId) => `?live=${layout}&sample=${id}&lang=${locale}${reduced ? "&reduced=1" : ""}`;

  return (
    <div className="space-y-5">
      <div className="sticky top-0 z-40 flex flex-wrap items-center gap-3 rounded-md border bg-background/95 p-3 text-sm backdrop-blur" data-testid="result-lab-controls">
        <Toggle<Outcome>
          value={outcome}
          onChange={setOutcome}
          testId="result-lab-outcome"
          options={[
            { id: "win", label: "Win" },
            { id: "loss", label: "Loss" },
          ]}
        />
        <Toggle<GameMode>
          value={mode}
          onChange={setMode}
          testId="result-lab-mode"
          options={GAME_MODES.map((m) => ({ id: m, label: `${m === "normal" ? "Normal" : "Hardcore"} (boss ${bossRequirement(m, SAMPLE_DATE)})` }))}
        />
        <Toggle<Locale> value={locale} onChange={setLocale} options={LOCALES.map((l) => ({ id: l, label: l === "en" ? "English" : "Español" }))} />
        <Toggle<Device>
          value={device}
          onChange={setDevice}
          options={[
            { id: "phone", label: "Phones" },
            { id: "desktop", label: "Desktop" },
          ]}
        />
        {device === "phone" && (
          <select value={phoneId} onChange={(e) => setPhoneId(e.target.value)} className="rounded-md border bg-transparent px-2 py-1" data-testid="result-lab-phone">
            {PHONES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        )}
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} data-testid="result-lab-reduced" /> Reduced motion (fades only)
        </label>
        <button type="button" onClick={() => setReplay((n) => n + 1)} className="rounded-md border px-2.5 py-1 hover:bg-muted">
          ↻ Replay entrance
        </button>
        <span className="text-xs text-muted-foreground">
          Sample: GS {r.gs} vs {r.requirement} · {r.won ? "win" : "loss"} by {Math.abs(r.margin)}
        </span>
      </div>

      <div className={device === "desktop" ? "space-y-10" : "flex flex-wrap gap-8"}>
        {LAYOUTS.map(({ id: layoutId, letter, title, Component, summary, good, bad }) => (
          <section key={layoutId} className="space-y-2" data-testid={`result-layout-${layoutId}-section`}>
            <h2 className="font-semibold">
              {letter} · {title}
            </h2>
            {device === "desktop" ? (
              <DesktopFrame>
                <div className="h-full overflow-y-auto">
                  <Component key={key} r={r} locale={locale} reduced={reduced} />
                </div>
              </DesktopFrame>
            ) : (
              <PhoneFrame phone={phone} keyboard={false}>
                <div className="h-full overflow-y-auto overscroll-contain">
                  <Component key={key} r={r} locale={locale} reduced={reduced} />
                </div>
              </PhoneFrame>
            )}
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
              <Link href={liveHref(layoutId)} className="underline underline-offset-4">
                Open full page on this device
              </Link>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
