"use client";

import { useState } from "react";

import { TIERS, type Tier } from "@/lib/rarity/tiers";

import { CssItems, CssScene } from "./css-only";
import { HandDrawnItems, HandDrawnScene } from "./hand-drawn";
import { PixelItems, PixelScene } from "./pixel";
import { TIER_COLORS, type ArtProps } from "./shared";
import { VectorItems, VectorScene } from "./vector";

const OPTIONS = [
  {
    id: "pixel",
    title: "1 · Pixel art drawn in code",
    Scene: PixelScene,
    Items: PixelItems,
    notes: [
      "Sprites are text grids rendered as crisp SVG squares: tiny to ship, easy to add frames and new items.",
      "Reads instantly as \"dungeon game\"; tier colours pop against the dark bricks.",
      "Animation is frame-based (2-frame walk), so it feels retro rather than smooth.",
    ],
  },
  {
    id: "vector",
    title: "2 · Flat vector SVG",
    Scene: VectorScene,
    Items: VectorItems,
    notes: [
      "Clean shapes and soft shadows; smooth limb and lid animation with plain CSS.",
      "Most legible on small phones and easiest to extend (new items are a few paths).",
      "Friendly, modern look; less \"retro game\" flavour.",
    ],
  },
  {
    id: "css",
    title: "3 · CSS-only shapes",
    Scene: CssScene,
    Items: CssItems,
    notes: [
      "No SVG or images at all: gradients, pseudo-elements and clip-paths, sized in container units.",
      "Very light, but every new item or pose is fiddly CSS; detail is limited.",
      "Good for the HUD; hardest of the four for a recognisable character.",
    ],
  },
  {
    id: "hand",
    title: "4 · Hand-drawn look",
    Scene: HandDrawnScene,
    Items: HandDrawnItems,
    notes: [
      "Ink outlines that \"boil\" (the wobble filter re-seeds a few times a second) on a paper background.",
      "The most distinctive and storybook-like; watercolour halos suit the item reveal.",
      "Filters cost more to render on low-end phones; light background differs from the dark default UI.",
    ],
  },
] as const;

const BANNERS = [
  "Juegos de Nintendo 64",
  "Metroidvanias lanzados en los 2010",
  "JRPGs released on the Sega Saturn",
  "Juegos cooperativos de disparos lanzados entre 2005 y 2009",
];

export function ArtStyleLab() {
  const [walking, setWalking] = useState(true);
  const [chestOpen, setChestOpen] = useState(true);
  const [glow, setGlow] = useState(true);
  const [tier, setTier] = useState<Tier>("legendary");
  const [banner, setBanner] = useState(BANNERS[1]);
  const [phone, setPhone] = useState(false);
  const props: ArtProps = { walking, chestOpen, glow, tier, banner };

  const toggle = (label: string, on: boolean, set: (v: boolean) => void) => (
    <button
      type="button"
      onClick={() => set(!on)}
      aria-pressed={on}
      className={`rounded-md border px-3 py-1.5 text-sm ${on ? "bg-foreground text-background" : ""}`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-10 space-y-3 border-b bg-background/95 py-3 backdrop-blur">
        <div className="flex flex-wrap gap-2">
          {toggle("Walk", walking, setWalking)}
          {toggle("Open chest", chestOpen, setChestOpen)}
          {toggle("Tier glow", glow, setGlow)}
          {toggle("Phone width", phone, setPhone)}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Item tier</span>
          {TIERS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTier(t);
                setChestOpen(true);
              }}
              aria-pressed={t === tier}
              className={`rounded-md border px-2.5 py-1 text-sm capitalize ${t === tier ? "ring-2 ring-offset-1 ring-offset-background" : ""}`}
              style={{ color: TIER_COLORS[t].base, borderColor: TIER_COLORS[t].base }}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Banner</span>
          <select value={banner} onChange={(e) => setBanner(e.target.value)} className="rounded-md border bg-background px-2 py-1 text-sm">
            {BANNERS.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </div>
      </div>

      <div className={phone ? "grid justify-center gap-6 sm:grid-cols-2" : "grid gap-6 lg:grid-cols-2"}>
        {OPTIONS.map(({ id, title, Scene, Items, notes }) => (
          <section key={id} className="space-y-2" style={phone ? { width: 360, maxWidth: "100%" } : undefined} data-testid={`art-${id}`}>
            <h2 className="font-semibold">{title}</h2>
            <div className="overflow-hidden rounded-lg border">
              <Scene {...props} />
              <Items glow={glow} />
            </div>
            <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
              {notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
