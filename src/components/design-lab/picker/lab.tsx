"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { HomeScreen } from "@/components/home/home-screen";
import { LOOK_IDS, type Look, type LookId } from "@/components/scene/looks";
import { preloadLooks } from "@/components/scene/use-look";
import { dictionary } from "@/i18n";
import { LOCALES, type Locale } from "@/lib/site";

import { homeSample } from "../home/samples";
import { DesktopFrame, PHONES, PhoneFrame } from "../room-layout/frames";
import type { OptionId } from "./options";
import { PortraitStrip } from "./roster";

/** Design lab: where step 28's character picker lives (PLAN.md step 28). */


const OPTIONS: { id: OptionId; title: string; summary: string; good: string[]; bad: string[] }[] = [
  {
    id: "a",
    title: "A · Arrows only, with a name plate",
    summary:
      "L7 exactly as built: ◀ ▶ and the tap turn through the looks, and the choice is now kept. New: the look's name on a small plate over the adventurer's head for 2.5 s after each change (Jersey 10 at the sign's size, inside the scene). The one-line descriptions reach screen readers only (the arrows' names).",
    good: ["Nothing added to the layout: L7 untouched, still fits 375 × 553", "The fastest way to try looks: one tap each, seen in the scene itself", "No extra code beyond the plate"],
    bad: ["All ten are never seen together: you find a look by cycling up to 9 taps", "The descriptions are never shown", "The plate covers a bit of the sky for a moment"],
  },
  {
    id: "b",
    title: "B · Arrows + a roster sheet (chosen, DECISIONS L9: the game's home)",
    summary:
      "A, plus a button in the header (the chosen look's head; \"Personaje\" beside it on desktop, icon only on phones, the same 40 px as Estadísticas) that opens a sheet with all ten: portrait, name and line in a grid (2 columns on phones, 5 on desktop), the chosen one framed in gold. Choosing one changes the scene behind at once; \"Listo\", Escape or the backdrop close it. A radio group: the arrow keys move and choose, the current choice is announced.",
    good: ["All ten side by side, with names and descriptions", "L7's scene and panel unchanged; one button in the header", "The sheet's art loads only when it's opened"],
    bad: ["One more button in the header (on phones, three in a row)", "On phones the sheet scrolls (5 rows)"],
  },
  {
    id: "c",
    title: "C · Portrait strip under the scene",
    summary:
      "A row of the ten heads between the scene and the tagline (it scrolls sideways on phones), the chosen one framed in gold, with its name and line under the row. The arrows and the tap still work.",
    good: ["Every look always in view, one tap away", "The name and line are always visible"],
    bad: ["About 70 px taller: at 375 × 553 the mode button drops below the fold (L7 asked for it to fit)", "Busy: the picker competes with the mode tabs for attention", "The nine looks' art loads with the home, not on demand"],
  },
];

const SAMPLE = homeSample("fresh");

/** One home with option `id`'s picker, holding its own choice (nothing saved). B is the game's own home. */
function PickerHome({ id, locale, reduced }: { id: OptionId; locale: Locale; reduced: boolean }) {
  const dict = dictionary(locale);
  const [lookId, setLookId] = useState<LookId>("adventurer");
  const [art, setArt] = useState<Record<LookId, Look> | null>(null);
  useEffect(() => {
    void preloadLooks().then(setArt);
  }, []);
  if (!art) return null;
  return (
    <HomeScreen
      puzzleNumber={SAMPLE.puzzleNumber}
      modes={SAMPLE.modes}
      locale={locale}
      dict={dict}
      reduced={reduced}
      lookId={lookId}
      look={art[lookId]}
      playHref={(mode) => `/play/${mode}`}
      onPlay={(_, e) => e.preventDefault()}
      onStats={() => {}}
      onLocale={() => {}}
      onLook={setLookId}
      roster={id === "b"}
      belowScene={id === "c" ? () => <PortraitStrip value={lookId} onChange={setLookId} art={art} dict={dict} /> : undefined}
    />
  );
}

export interface LiveOptions {
  option: OptionId;
  locale: Locale;
  reduced: boolean;
}

export function PickerLab({ live }: { live: LiveOptions | null }) {
  const [locale, setLocale] = useState<Locale>(live?.locale ?? "es-CL");
  const [reduced, setReduced] = useState(live?.reduced ?? false);
  const [device, setDevice] = useState<"phone" | "desktop">("phone");
  const [phoneId, setPhoneId] = useState("se");
  const phone = PHONES.find((p) => p.id === phoneId) ?? PHONES[0];

  if (live) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col overflow-x-hidden overflow-y-auto bg-[#0b0814]" data-testid="picker-live">
        <PickerHome id={live.option} locale={live.locale} reduced={live.reduced} />
        <Link href="?" className="fixed right-2 bottom-2 z-50 rounded bg-black/70 px-2 py-0.5 text-[10px] text-white/80">
          exit lab view
        </Link>
      </div>
    );
  }

  const liveHref = (id: OptionId) => `?live=${id}&lang=${locale}${reduced ? "&reduced=1" : ""}`;
  return (
    <div className="space-y-5">
      <div className="sticky top-0 z-40 flex flex-wrap items-center gap-3 rounded-md border bg-background/95 p-3 text-sm backdrop-blur">
        <select value={locale} onChange={(e) => setLocale(e.target.value as Locale)} className="rounded-md border bg-transparent px-2 py-1">
          {LOCALES.map((l) => (
            <option key={l} value={l}>
              {l === "en" ? "English" : "Español"}
            </option>
          ))}
        </select>
        <select value={device} onChange={(e) => setDevice(e.target.value as "phone" | "desktop")} className="rounded-md border bg-transparent px-2 py-1">
          <option value="phone">Phones</option>
          <option value="desktop">Desktop</option>
        </select>
        {device === "phone" && (
          <select value={phoneId} onChange={(e) => setPhoneId(e.target.value)} className="rounded-md border bg-transparent px-2 py-1">
            {PHONES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        )}
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} /> Reduced motion
        </label>
        <span className="text-xs text-muted-foreground">B was chosen and is the game&rsquo;s home. The sheet opens over the whole lab page; use a live view to see it at a real screen size.</span>
      </div>

      <div className={device === "desktop" ? "space-y-10" : "flex flex-wrap gap-8"}>
        {OPTIONS.map((o) => {
          const home = (
            <div className="flex h-full flex-col overflow-x-hidden overflow-y-auto overscroll-contain bg-[#0b0814]">
              <PickerHome key={`${locale}-${reduced}`} id={o.id} locale={locale} reduced={reduced} />
            </div>
          );
          return (
            <section key={o.id} className="space-y-2" data-testid={`picker-${o.id}-section`}>
              <h2 className="font-semibold">{o.title}</h2>
              {device === "desktop" ? <DesktopFrame>{home}</DesktopFrame> : <PhoneFrame phone={phone} keyboard={false}>{home}</PhoneFrame>}
              <div className={`space-y-1 text-xs ${device === "desktop" ? "max-w-4xl" : "max-w-[410px]"}`}>
                <p>{o.summary}</p>
                <div className="grid gap-x-4 sm:grid-cols-2">
                  <ul className="space-y-0.5 text-green-400">
                    {o.good.map((n) => (
                      <li key={n}>+ {n}</li>
                    ))}
                  </ul>
                  <ul className="space-y-0.5 text-amber-400">
                    {o.bad.map((n) => (
                      <li key={n}>− {n}</li>
                    ))}
                  </ul>
                </div>
                <Link href={liveHref(o.id)} className="underline underline-offset-4">
                  Open full page on this device
                </Link>
              </div>
            </section>
          );
        })}
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">Names and lines (src/i18n, character.looks)</h2>
        <table className="text-xs">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="pr-4">id</th>
              <th className="pr-4">Español</th>
              <th>English</th>
            </tr>
          </thead>
          <tbody>
            {LOOK_IDS.map((id) => (
              <tr key={id} className="align-top">
                <td className="pr-4 font-mono">{id}</td>
                <td className="pr-4">
                  <strong>{dictionary("es-CL").character.looks[id].name}</strong> · {dictionary("es-CL").character.looks[id].line}
                </td>
                <td>
                  <strong>{dictionary("en").character.looks[id].name}</strong> · {dictionary("en").character.looks[id].line}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
