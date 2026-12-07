"use client";

import Link from "next/link";
import { useState } from "react";

import { modeConfig } from "@/config/game";
import { useViewportBox } from "@/lib/viewport/use-viewport-box";

import { DesktopFrame, LiveRoot, PHONES, PhoneFrame } from "./frames";
import { useLoopingTimer, type CategoryFont, type LabState } from "./hud";
import { LAYOUTS, type LayoutId } from "./layouts";

/** Design lab: room layout and HUD (PLAN.md step 12, spec §10.1–10.2). */

const CATEGORIES = [
  "Juegos de Nintendo 64",
  "Metroidvanias lanzados en los 2010",
  "Juegos cooperativos de disparos lanzados entre 2005 y 2009",
  "JRPGs released on the Sega Saturn",
  "Visual novels published by Entergram",
];

type Device = "phone" | "keyboard" | "desktop";

function Toggle<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex overflow-hidden rounded-md border">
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

function useLabState(category: string, room: number, suggestions: boolean, font: CategoryFont, running: boolean): LabState {
  const timerSeconds = modeConfig("normal").roomTimerSeconds;
  const secondsLeft = useLoopingTimer(timerSeconds, running);
  return { category, room, timerSeconds, secondsLeft, suggestions, font };
}

export function RoomLayoutLab({ live }: { live: LayoutId | null }) {
  const [device, setDevice] = useState<Device>("keyboard");
  const [phoneId, setPhoneId] = useState(PHONES[0].id);
  const [category, setCategory] = useState(CATEGORIES[2]);
  const [font, setFont] = useState<CategoryFont>("pixel");
  const [suggestions, setSuggestions] = useState(true);
  const [room, setRoom] = useState(4);
  const [running, setRunning] = useState(true);
  const s = useLabState(category, room, suggestions, font, running);
  const phone = PHONES.find((p) => p.id === phoneId) ?? PHONES[0];

  if (live) return <LiveLayout id={live} s={s} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm">
        <Toggle<Device>
          value={device}
          onChange={setDevice}
          options={[
            { id: "phone", label: "Phone" },
            { id: "keyboard", label: "Phone + keyboard" },
            { id: "desktop", label: "Desktop" },
          ]}
        />
        {device !== "desktop" && (
          <select value={phoneId} onChange={(e) => setPhoneId(e.target.value)} className="rounded-md border bg-transparent px-2 py-1">
            {PHONES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        )}
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="max-w-64 rounded-md border bg-transparent px-2 py-1">
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <Toggle<CategoryFont>
          value={font}
          onChange={setFont}
          options={[
            { id: "pixel", label: "Pixel font" },
            { id: "plain", label: "Plain font" },
          ]}
        />
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={suggestions} onChange={(e) => setSuggestions(e.target.checked)} /> Suggestions open
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={running} onChange={(e) => setRunning(e.target.checked)} /> Timer running
        </label>
        <label className="flex items-center gap-1.5">
          Room
          <select value={room} onChange={(e) => setRoom(Number(e.target.value))} className="rounded-md border bg-transparent px-1 py-0.5">
            {[1, 2, 3, 4, 5, 6, 7].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      </div>

      <div className={device === "desktop" ? "space-y-8" : "flex flex-wrap gap-8"}>
        {LAYOUTS.map(({ id, title, Component, notes }) => (
          <section key={id} className="space-y-2" data-testid={`layout-${id}`}>
            <h2 className="font-semibold">{title}</h2>
            {device === "desktop" ? (
              <DesktopFrame>
                <Component s={s} />
              </DesktopFrame>
            ) : (
              <PhoneFrame phone={phone} keyboard={device === "keyboard"}>
                <Component s={s} />
              </PhoneFrame>
            )}
            <div className="grid max-w-[410px] gap-x-4 text-xs sm:grid-cols-2">
              <ul className="space-y-0.5 text-green-400">
                {notes.good.map((n) => (
                  <li key={n}>+ {n}</li>
                ))}
              </ul>
              <ul className="space-y-0.5 text-amber-400">
                {notes.bad.map((n) => (
                  <li key={n}>− {n}</li>
                ))}
              </ul>
            </div>
            <Link href={`?live=${id}`} className="text-xs underline underline-offset-4">
              Open full screen on this device (tap the input for the real keyboard)
            </Link>
          </section>
        ))}
      </div>
    </div>
  );
}

function LiveLayout({ id, s }: { id: LayoutId; s: LabState }) {
  const box = useViewportBox();
  const layout = LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];
  return (
    <LiveRoot top={box.offsetTop} height={box.height}>
      <layout.Component s={s} />
      <Link href="?" className="absolute top-1 left-1/2 z-30 -translate-x-1/2 rounded bg-black/70 px-2 py-0.5 text-[10px] text-white/80">
        exit · {box.width}×{box.height}
        {box.keyboard ? ` · kb ${box.keyboard}` : ""}
      </Link>
    </LiveRoot>
  );
}
