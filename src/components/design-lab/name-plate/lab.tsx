"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { HomeScreen } from "@/components/home/home-screen";
import { PlateArt } from "@/components/home/name-plate";
import { HOME_SCENE } from "@/components/home/scene-style";
import { LOOK_IDS, type Look, type LookId } from "@/components/scene/looks";
import { preloadLooks } from "@/components/scene/use-look";
import { dictionary } from "@/i18n";
import { LOCALES, type Locale } from "@/lib/site";

import { homeSample } from "../home/samples";
import { DesktopFrame, PHONES, PhoneFrame } from "../room-layout/frames";
import type { PlateOption } from "./options";

/** Design lab: the character's name plate (step 28, after L9). */

const OPTIONS: { id: PlateOption; title: string; summary: string; good: string[]; bad: string[] }[] = [
  {
    id: "plank",
    title: "1 · Wooden plank",
    summary:
      "The sign's wood: dark frame with stepped corners, the same browns, a light top row and a dark bottom row, a nail at each end; cream text with the sign's brown shadow. Drops three scene pixels and bounces one.",
    good: ["Reads as part of the scene at once: the same material as the sign", "Neutral: works for every character, present or future"],
    bad: ["Two wooden boards in the scene: a bit repetitive", "Says nothing about the character beyond its name"],
  },
  {
    id: "ribbon",
    title: "2 · Cloth ribbon in the character's colour",
    summary:
      "A banner in the character's tunic colour (from its palette, so a new character gets one automatically), a lighter top row and a darker bottom row, dark outline, forked tails behind each end. The text is cream or dark, whichever reads better on that colour. Drops three scene pixels and bounces one.",
    good: ["Each character gets its own colour: the change is felt before the name is read", "Banners suit an RPG; nothing else in the scene looks like it"],
    bad: ["Some colours sit close to the scene's (the Rogue's dark crimson, the Dwarf's navy on the night sky)", "Dark text on the yellow ones, cream on the rest: less uniform"],
  },
  {
    id: "scroll",
    title: "3 · Parchment scroll (chosen, DECISIONS L10: the game's plate)",
    summary:
      "Pale paper between two rolls that stand a pixel taller; dark brown text, no shadow. It appears rolled up in the middle and unrolls outwards a scene pixel at a time (340 ms); it leaves by fading and rising like the others.",
    good: ["The unroll is its own animation, and a natural one", "The brightest of the three: the name stands out on the night scene"],
    bad: ["The widest (the rolls take 8 scene pixels)", "A light patch over a dark scene draws more attention than the sign"],
  },
  {
    id: "flat",
    title: "Today · the flat box (for comparison)",
    summary: "The first version: a dark box with a thin cream border, not on the scene's grid. It already has the new motion.",
    good: [],
    bad: ["Looks like a browser tooltip; its border is a third of a scene pixel"],
  },
];

const SAMPLE = homeSample("fresh");

/** One home with plate style `id`, holding its own choice (nothing saved), and buttons that change it. */
function PlateHome({ id, locale, reduced, controls }: { id: PlateOption; locale: Locale; reduced: boolean; controls: boolean }) {
  const dict = dictionary(locale);
  const root = useRef<HTMLDivElement>(null);
  const [lookId, setLookId] = useState<LookId>("adventurer");
  const [art, setArt] = useState<Record<LookId, Look> | null>(null);
  useEffect(() => {
    void preloadLooks().then(setArt);
  }, []);
  // The home's own arrow, so each change goes through the home (and shows the plate) as a player's would.
  const next = () => root.current?.querySelector<HTMLElement>('[data-testid="home-look-next"]')?.click();
  const burst = () => {
    for (let i = 0; i < 5; i++) setTimeout(next, i * 180);
  };
  if (!art) return null;
  return (
    <>
      <div ref={root} className="contents">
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
          plate={id}
        />
      </div>
      {controls && (
        <div className="flex gap-2 px-3 pb-3 text-xs">
          <button type="button" onClick={next} className="rounded border border-white/30 px-2 py-1 text-white/80">
            Next character
          </button>
          <button type="button" onClick={burst} className="rounded border border-white/30 px-2 py-1 text-white/80">
            Tap through fast (5 changes)
          </button>
        </div>
      )}
    </>
  );
}

/** Every character's plate in one style, at a phone's and a desktop's scene pixel, on the scene's sky. */
function Gallery({ id, locale, art }: { id: Exclude<PlateOption, "flat">; locale: Locale; art: Record<LookId, Look> }) {
  const dict = dictionary(locale);
  return (
    <div className="space-y-3">
      {[3, 6].map((p) => (
        <div key={p} className="flex flex-wrap items-end gap-3 rounded p-3" style={{ background: HOME_SCENE.sky[2] }}>
          {LOOK_IDS.map((look) => (
            <PlateArt key={look} style={id} p={p} name={dict.character.looks[look].name} look={art[look]} />
          ))}
          <span className="text-[10px] text-white/60">scene pixel {p} px</span>
        </div>
      ))}
    </div>
  );
}

export interface LiveOptions {
  option: PlateOption;
  locale: Locale;
  reduced: boolean;
}

export function NamePlateLab({ live }: { live: LiveOptions | null }) {
  const [locale, setLocale] = useState<Locale>(live?.locale ?? "es-CL");
  const [reduced, setReduced] = useState(live?.reduced ?? false);
  const [device, setDevice] = useState<"phone" | "desktop">("phone");
  const [phoneId, setPhoneId] = useState("se");
  const [art, setArt] = useState<Record<LookId, Look> | null>(null);
  useEffect(() => {
    void preloadLooks().then(setArt);
  }, []);
  const phone = PHONES.find((p) => p.id === phoneId) ?? PHONES[0];

  if (live) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col overflow-x-hidden overflow-y-auto bg-[#0b0814]" data-testid="plate-live">
        <PlateHome id={live.option} locale={live.locale} reduced={live.reduced} controls={false} />
        <Link href="?" className="fixed right-2 bottom-2 z-50 rounded bg-black/70 px-2 py-0.5 text-[10px] text-white/80">
          exit lab view
        </Link>
      </div>
    );
  }

  const liveHref = (id: PlateOption) => `?live=${id}&lang=${locale}${reduced ? "&reduced=1" : ""}`;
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
        <span className="text-xs text-muted-foreground">
          Each change shows the plate for 2.5 s; a change while it shows swaps the name and restarts the 2.5 s (try &ldquo;Tap through fast&rdquo;).
        </span>
      </div>

      <div className={device === "desktop" ? "space-y-10" : "flex flex-wrap gap-8"}>
        {OPTIONS.map((o) => {
          const home = (
            <div className="flex h-full flex-col overflow-x-hidden overflow-y-auto overscroll-contain bg-[#0b0814]">
              <PlateHome key={`${locale}-${reduced}`} id={o.id} locale={locale} reduced={reduced} controls />
            </div>
          );
          return (
            <section key={o.id} className="space-y-2" data-testid={`plate-${o.id}-section`}>
              <h2 className="font-semibold">{o.title}</h2>
              {device === "desktop" ? (
                <DesktopFrame>{home}</DesktopFrame>
              ) : (
                <PhoneFrame phone={phone} keyboard={false}>
                  {home}
                </PhoneFrame>
              )}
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

      {art && (
        <section className="space-y-4">
          <h2 className="font-semibold">Every character&rsquo;s plate</h2>
          {(["plank", "ribbon", "scroll"] as const).map((id) => (
            <div key={id} className="space-y-1" data-testid={`plate-gallery-${id}`}>
              <h3 className="text-sm">{OPTIONS.find((o) => o.id === id)?.title}</h3>
              <Gallery id={id} locale={locale} art={art} />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
