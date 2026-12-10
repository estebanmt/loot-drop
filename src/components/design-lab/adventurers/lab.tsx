"use client";

import { useId, useState } from "react";

import { FrameSprite, mirrorBox } from "@/components/scene/adventurer";
import { GEAR, GEAR_AT, type FramePose } from "@/components/scene/adventurer-frames";
import { Boss, BossRoom } from "@/components/scene/boss";
import { BOSS_DESIGN_IDS, DEFAULT_BOSS, type BossDesignId } from "@/components/scene/bosses";
import { FIGHTER_Y, gearPalette } from "@/components/scene/fighter";
import { RoomBackgroundSprite, SCENE } from "@/components/scene/room-background";
import { PixelSvg, Sprite, svgId } from "@/components/scene/sprite";
import { SLOTS, type Slot } from "@/lib/items/names";
import { TIERS, type Tier } from "@/lib/rarity/tiers";

import { LOOKS, lookPalette, type LabLoadout, type Look } from "./looks";

const POSES: readonly FramePose[] = ["idle", "walk", "reach", "strike", "crouch", "victory", "kneel", "fallen"];
const SLOT_NAMES: Record<Slot, string> = {
  weapon: "Weapon",
  offHand: "Shield",
  helm: "Helm",
  chestArmour: "Chest armour",
  gloves: "Gloves",
  boots: "Boots",
  trinket: "Trinket",
};
const TIER_NAMES: Record<Tier, string> = { common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary" };

const all = (tier: Tier | null): LabLoadout => Object.fromEntries(SLOTS.map((s) => [s, tier])) as LabLoadout;
const MIXED: LabLoadout = { weapon: "rare", offHand: "uncommon", helm: "epic", chestArmour: "rare", gloves: "legendary", boots: "uncommon", trinket: "epic" };
const PRESETS: { label: string; loadout: LabLoadout }[] = [
  { label: "Plain", loadout: all(null) },
  ...TIERS.map((t) => ({ label: `All ${TIER_NAMES[t].toLowerCase()}`, loadout: all(t) })),
  { label: "Mixed", loadout: MIXED },
  { label: "Body only (no sword or shield)", loadout: { ...all("legendary"), weapon: null, offHand: null } },
];
const randomLoadout = (): LabLoadout =>
  Object.fromEntries(SLOTS.map((s) => [s, Math.random() < 0.2 ? null : TIERS[Math.floor(Math.random() * TIERS.length)]])) as LabLoadout;

/** A look wearing a loadout, its 13 × 21 box's top-left at (x, y): body → shield → sword, as `Fighter` draws it. */
function LookFighter({ look, pose, x, y, loadout, facing = "right", animated = false }: {
  look: Look;
  pose: FramePose;
  x: number;
  y: number;
  loadout: LabLoadout;
  facing?: "left" | "right";
  animated?: boolean;
}) {
  const palette = lookPalette(look, loadout);
  const at = GEAR_AT[pose];
  return (
    <g transform={facing === "left" ? mirrorBox(x) : undefined}>
      {pose === "walk" && animated ? (
        <>
          <FrameSprite frame={look.frames.idle} palette={palette} x={x} y={y} className="scene-frame-a" />
          <FrameSprite frame={look.frames.walk} palette={palette} x={x} y={y} className="scene-frame-b" />
        </>
      ) : (
        <FrameSprite frame={look.frames[pose]} palette={palette} x={x} y={y} />
      )}
      {loadout.offHand && at.shield && <Sprite rows={GEAR.shield} palette={gearPalette(loadout.offHand)} x={x + at.shield[0]} y={y + at.shield[1]} />}
      {loadout.weapon && at.sword && (
        <Sprite rows={at.sword[2] === "up" ? GEAR.swordUp : GEAR.swordRight} palette={gearPalette(loadout.weapon)} x={x + at.sword[0]} y={y + at.sword[1]} />
      )}
    </g>
  );
}

/** One pose in a cell big enough for any pose with gear (40 × 36, box at 13, 13: the preview PNGs' layout). */
function PoseCell({ look, pose, loadout, pixel, facing, background }: {
  look: Look;
  pose: FramePose;
  loadout: LabLoadout;
  pixel: number;
  facing: "left" | "right";
  background: string;
}) {
  return (
    <PixelSvg width={40} height={36} pixel={pixel} label={`${look.name}, ${pose}`}>
      <rect width={40} height={36} fill={background} />
      <LookFighter look={look} pose={pose} x={13} y={13} loadout={loadout} facing={facing} animated={pose === "walk"} />
    </PixelSvg>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`rounded-md border-2 px-3 py-1.5 text-sm ${on ? "bg-foreground text-background" : "hover:bg-muted"}`}
    >
      {children}
    </button>
  );
}

const BACKGROUNDS = { Dungeon: "#2a2438", Floor: "#4a3b2a", Night: "#211b30", Light: "#e8e6ef" } as const;

/**
 * The adventurer looks lab: pick a look, dress it in any loadout and see every pose, the look in a room and in the
 * boss room, and every look side by side in the same gear.
 */
export function AdventurerLooksLab() {
  const [lookId, setLookId] = useState(LOOKS[1].id);
  const [loadout, setLoadout] = useState<LabLoadout>(all(null));
  const [pixel, setPixel] = useState(4);
  const [facing, setFacing] = useState<"left" | "right">("right");
  const [background, setBackground] = useState<keyof typeof BACKGROUNDS>("Dungeon");
  const [comparePose, setComparePose] = useState<FramePose>("idle");
  const [boss, setBoss] = useState<BossDesignId>(DEFAULT_BOSS);
  const [bossPose, setBossPose] = useState<FramePose>("strike");
  const ambient = svgId(useId(), "ambient");
  const look = LOOKS.find((l) => l.id === lookId) ?? LOOKS[0];
  const bg = BACKGROUNDS[background];
  const setSlot = (slot: Slot, tier: Tier | null) => setLoadout((l) => ({ ...l, [slot]: tier }));
  const sameLoadout = (a: LabLoadout, b: LabLoadout) => SLOTS.every((s) => a[s] === b[s]);

  return (
    <div className="space-y-6">
      {/* Looks */}
      <section aria-label="Looks" className="flex flex-wrap gap-2">
        {LOOKS.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={l.id === lookId}
            onClick={() => setLookId(l.id)}
            className={`flex w-[104px] flex-col items-center gap-1 rounded-md border-2 p-1.5 text-xs ${l.id === lookId ? "border-foreground bg-muted" : "border-border hover:bg-muted"}`}
            data-testid={`look-${l.id}`}
          >
            <PixelSvg width={19} height={24} pixel={4} label={l.name}>
              <rect width={19} height={24} fill={bg} />
              <LookFighter look={l} pose="idle" x={3} y={2} loadout={{ ...loadout, weapon: null, offHand: null }} facing={facing} />
            </PixelSvg>
            <span className="font-medium">{l.name}</span>
            <span className="text-muted-foreground">{l.id}</span>
          </button>
        ))}
      </section>

      {/* Loadout */}
      <section aria-label="Loadout" className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => (
            <Toggle key={p.label} on={sameLoadout(loadout, p.loadout)} onClick={() => setLoadout(p.loadout)}>
              {p.label}
            </Toggle>
          ))}
          <Toggle on={false} onClick={() => setLoadout(randomLoadout())}>
            🎲 Random
          </Toggle>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {SLOTS.map((slot) => (
            <label key={slot} className="flex items-center gap-1.5">
              {SLOT_NAMES[slot]}
              <select
                value={loadout[slot] ?? ""}
                onChange={(e) => setSlot(slot, (e.target.value || null) as Tier | null)}
                className="rounded border bg-background px-2 py-1"
              >
                <option value="">Empty</option>
                {TIERS.map((t) => (
                  <option key={t} value={t}>
                    {TIER_NAMES[t]}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <label className="flex items-center gap-1.5">
            Scale
            <select value={pixel} onChange={(e) => setPixel(Number(e.target.value))} className="rounded border bg-background px-2 py-1">
              {[2, 3, 4, 5, 6, 8].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            Background
            <select value={background} onChange={(e) => setBackground(e.target.value as keyof typeof BACKGROUNDS)} className="rounded border bg-background px-2 py-1">
              {Object.keys(BACKGROUNDS).map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={facing === "left"} onChange={(e) => setFacing(e.target.checked ? "left" : "right")} />
            Face left
          </label>
        </div>
      </section>

      {/* Poses of the chosen look */}
      <section aria-label="Poses" className="space-y-2">
        <h2 className="text-lg font-semibold">
          {look.name} <span className="text-sm font-normal text-muted-foreground">· {look.description}</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          {POSES.map((pose) => (
            <figure key={pose} className="space-y-1">
              <PoseCell look={look} pose={pose} loadout={loadout} pixel={pixel} facing={facing} background={bg} />
              <figcaption className="text-center text-xs text-muted-foreground">{pose === "walk" ? "walk (animated)" : pose}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* In the game's scenes */}
      <section aria-label="Scenes" className="space-y-2">
        <h2 className="text-lg font-semibold">In the dungeon</h2>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          Boss room pose
          {POSES.filter((p) => p !== "reach" && p !== "walk").map((p) => (
            <Toggle key={p} on={bossPose === p} onClick={() => setBossPose(p)}>
              {p}
            </Toggle>
          ))}
          <label className="ml-2 flex items-center gap-1.5">
            Boss
            <select value={boss} onChange={(e) => setBoss(e.target.value as BossDesignId)} className="rounded border bg-background px-2 py-1">
              {BOSS_DESIGN_IDS.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-3">
          <PixelSvg width={SCENE.width} height={SCENE.height} pixel={Math.min(pixel, 5)} label={`${look.name} walking in a room`}>
            <RoomBackgroundSprite />
            <LookFighter look={look} pose="walk" x={30} y={FIGHTER_Y} loadout={loadout} facing={facing} animated />
            <LookFighter look={look} pose="reach" x={66} y={FIGHTER_Y} loadout={loadout} facing={facing} />
          </PixelSvg>
          <PixelSvg width={SCENE.width} height={SCENE.height} pixel={Math.min(pixel, 5)} label={`${look.name} facing the boss`}>
            <BossRoom ambientId={ambient} />
            <Boss design={boss} />
            <LookFighter look={look} pose={bossPose} x={22} y={FIGHTER_Y} loadout={loadout} facing="right" />
          </PixelSvg>
        </div>
      </section>

      {/* Every look side by side */}
      <section aria-label="Compare" className="space-y-2">
        <h2 className="text-lg font-semibold">Every look in the same gear</h2>
        <div className="flex flex-wrap gap-2">
          {POSES.map((p) => (
            <Toggle key={p} on={comparePose === p} onClick={() => setComparePose(p)}>
              {p}
            </Toggle>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {LOOKS.map((l) => (
            <figure key={l.id} className="space-y-1">
              <PoseCell look={l} pose={comparePose} loadout={loadout} pixel={Math.min(pixel, 3)} facing={facing} background={bg} />
              <figcaption className="text-center text-xs text-muted-foreground">{l.name}</figcaption>
            </figure>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">At 1×, plain: the silhouettes alone should tell the looks apart.</p>
        <div className="flex flex-wrap items-end gap-3">
          {LOOKS.map((l) => (
            <PixelSvg key={l.id} width={15} height={22} pixel={1} label={`${l.name} at 1×`}>
              <rect width={15} height={22} fill={bg} />
              <LookFighter look={l} pose="idle" x={1} y={1} loadout={all(null)} />
            </PixelSvg>
          ))}
        </div>
      </section>
    </div>
  );
}
