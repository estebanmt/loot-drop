import { GAME_CONFIG } from "@/config/game";
import { SLOTS, slotLabel, tierLabel } from "@/lib/items/names";
import { TIERS, type Tier } from "@/lib/rarity/tiers";

import { Adventurer, ADVENTURER_SIZE, AdventurerSprite } from "@/components/scene/adventurer";
import { Banner, BannerSprite } from "@/components/scene/banner";
import { BossPortrait } from "@/components/scene/boss";
import { Chest, ChestSprite } from "@/components/scene/chest";
import { TIER_COLORS } from "@/components/scene/colors";
import { Door, DoorSprite } from "@/components/scene/door";
import { ItemIcon, ItemSprite } from "@/components/scene/item-icon";
import { FLOOR_Y, RoomBackground, RoomBackgroundSprite, SCENE } from "@/components/scene/room-background";
import { DOOR, SCENE_X } from "@/components/scene/room-layout";
import { GlowFilter, PixelSvg } from "@/components/scene/sprite";

/** The pixel-art kit (PLAN.md step 11, DECISIONS L1): every asset, every tier and slot, and a scale check. */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Labelled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <figure className="flex flex-col items-center gap-1">
      {children}
      <figcaption className="text-xs text-muted-foreground">{label}</figcaption>
    </figure>
  );
}

/** A composed room, the way step 13 will assemble it. */
function SampleScene({ id, tier, chest, pose, banner, door }: {
  id: string;
  tier: Tier | null;
  chest: "open" | "closed";
  pose: "idle" | "walk" | "reach";
  banner: string;
  door: boolean;
}) {
  const glow = `${id}-glow`;
  const chestX = 48;
  const chestY = FLOOR_Y - 10;
  return (
    <PixelSvg
      width={SCENE.width}
      height={SCENE.height}
      pixel={4}
      label={`${banner}: ${tier ? tierLabel(tier, "en") : "closed chest"}`}
      className="h-auto w-full max-w-[448px]"
      defs={
        <>
          {tier && <GlowFilter id={glow} color={TIER_COLORS[tier].base} strength={tier === "legendary" ? 1.6 : 1.1} />}
          {tier && <GlowFilter id={`${glow}-chest`} color={TIER_COLORS[tier].base} strength={1.4} />}
        </>
      }
    >
      <RoomBackgroundSprite ambient={tier ? TIER_COLORS[tier].base : undefined} ambientId={`${id}-ambient`} />
      <BannerSprite text={banner} x={16} y={2} />
      <DoorSprite open={door} x={DOOR.x} y={DOOR.y} />
      <ChestSprite state={chest} tier={tier} x={chestX} y={chestY} glowId={chest === "open" && tier ? `${glow}-chest` : undefined} />
      {chest === "open" && tier && (
        <g className="scene-float">
          <ItemSprite slot="trinket" tier={tier} x={chestX + 3} y={chestY - 14} glowId={glow} />
        </g>
      )}
      <AdventurerSprite pose={pose} x={pose === "reach" ? SCENE_X.chest : SCENE_X.idle} y={FLOOR_Y - ADVENTURER_SIZE.height} />
    </PixelSvg>
  );
}

export function KitGallery() {
  return (
    <div className="space-y-10">
      <Section title="Composed rooms">
        <div className="grid gap-4 md:grid-cols-3">
          <SampleScene id="kit-a" tier={null} chest="closed" pose="idle" banner="Juegos de Nintendo 64" door={false} />
          <SampleScene id="kit-b" tier="rare" chest="open" pose="reach" banner="Metroidvanias lanzados en los 2010" door={false} />
          <SampleScene
            id="kit-c"
            tier="legendary"
            chest="open"
            pose="walk"
            banner="Juegos cooperativos de disparos lanzados entre 2005 y 2009"
            door
          />
        </div>
      </Section>

      <Section title="Adventurer: idle, walk, open chest (facing right and left)">
        <div className="flex flex-wrap items-end gap-6">
          <Labelled label="idle">
            <Adventurer pose="idle" pixel={6} label="Adventurer, idle" />
          </Labelled>
          <Labelled label="walk">
            <Adventurer pose="walk" pixel={6} label="Adventurer, walking" />
          </Labelled>
          <Labelled label="open chest">
            <Adventurer pose="reach" pixel={6} label="Adventurer, opening a chest" />
          </Labelled>
          <Labelled label="walk, left">
            <Adventurer pose="walk" facing="left" pixel={6} label="Adventurer, walking left" />
          </Labelled>
        </div>
      </Section>

      <Section title="Chests: closed, open before the tier is known, open per tier">
        <div className="flex flex-wrap items-end gap-4">
          <Labelled label="closed">
            <Chest state="closed" pixel={4} label="Closed chest" />
          </Labelled>
          <Labelled label="open">
            <Chest state="open" pixel={4} label="Open chest" />
          </Labelled>
          {TIERS.map((t) => (
            <Labelled key={t} label={t}>
              <Chest state="open" tier={t} pixel={4} label={`Open chest, ${t}`} />
            </Labelled>
          ))}
        </div>
      </Section>

      <Section title={`Items: ${GAME_CONFIG.rooms} slots × empty + 5 tiers (with glow)`}>
        <div className="overflow-x-auto">
          <table className="border-separate border-spacing-2 text-xs">
            <thead>
              <tr>
                <th />
                <th className="font-normal text-muted-foreground">empty</th>
                {TIERS.map((t) => (
                  <th key={t} className="font-normal" style={{ color: TIER_COLORS[t].base }}>
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SLOTS.map((slot) => (
                <tr key={slot}>
                  <td className="pr-2 text-muted-foreground">
                    {slotLabel(slot, "en")} / {slotLabel(slot, "es-CL")}
                  </td>
                  <td className="rounded bg-[#211b30] p-1">
                    <ItemIcon slot={slot} tier={null} pixel={4} label={`Empty ${slot} slot`} glow />
                  </td>
                  {TIERS.map((t) => (
                    <td key={t} className="rounded bg-[#211b30] p-1">
                      <ItemIcon slot={slot} tier={t} pixel={4} glow label={`${tierLabel(t, "en")} ${slotLabel(slot, "en")}`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Room kit: empty room (with a legendary light), door closed and open, banners">
        <div className="flex flex-wrap items-end gap-4">
          <RoomBackground pixel={3} label="Empty room" />
          <RoomBackground pixel={3} ambient={TIER_COLORS.legendary.base} label="Empty room with legendary light" />
          <Labelled label="door">
            <Door pixel={4} label="Closed door" />
          </Labelled>
          <Labelled label="open door">
            <Door open pixel={4} label="Open door" />
          </Labelled>
        </div>
        <div className="space-y-2">
          <Banner text="Juegos de Nintendo 64" pixel={4} />
          <Banner text="JRPGs released on the Sega Saturn" pixel={4} />
          <Banner text="Juegos cooperativos de disparos lanzados entre 2005 y 2009" pixel={4} />
        </div>
      </Section>

      <Section title="Boss placeholder (until step 16)">
        <BossPortrait pixel={6} label="Boss" />
      </Section>

      <Section title="Scale check: 1× to 8× (each sprite pixel is a whole number of screen pixels)">
        <div className="flex flex-wrap items-end gap-3 rounded bg-[#211b30] p-3">
          {[1, 2, 3, 4, 6, 8].map((p) => (
            <Labelled key={p} label={`${p}×`}>
              <ItemIcon slot="weapon" tier="epic" pixel={p} label={`Epic weapon at ${p}×`} />
            </Labelled>
          ))}
          {[2, 4].map((p) => (
            <Labelled key={`a${p}`} label={`adventurer ${p}×`}>
              <Adventurer pixel={p} label={`Adventurer at ${p}×`} />
            </Labelled>
          ))}
        </div>
      </Section>
    </div>
  );
}
