"use client";

import { useRunCharacter } from "@/lib/character/run-character";
import type { Look } from "./looks";
import { useEffect, useState, type ReactNode } from "react";

import { GAME_CONFIG } from "@/config/game";
import { TIERS } from "@/lib/rarity/tiers";

import { Boss, bossBox, type BossLook } from "./boss";
import { healthAt, type BossFightPlan, type Loadout } from "./boss-fight";
import type { BossDesignId } from "./bosses";
import { TIER_COLORS } from "./colors";
import { ADVENTURER_SIZE } from "./adventurer";
import { Fighter, FIGHTER_Y, swordTip, type FighterPose } from "./fighter";
import { ITEM_SIZE, ItemSprite } from "./item-icon";
import { SCENE } from "./room-background";
import { GlowFilter } from "./sprite";

/**
 * The strike exchange drawn at time `t` (PLAN.md step 17, DECISIONS L4), in whole scene pixels: the adventurer
 * steps up and strikes once per item (the item rises over the adventurer, its damage rises off the boss, the
 * health bar drains), then the boss crumbles, or lunges once and the adventurer falls. A pure function of the
 * plan and `t`, shared by the game and the boss lab.
 */

const B = GAME_CONFIG.boss;
export const STAND_X = 22;
/** At rest in the strike pose, the sword's tip stops this many pixels before the boss's box (it lunges 3 px further). */
export const TIP_GAP = 8;
/** Where the adventurer's box stands to strike a boss whose box starts at `bossX`. */
export const strikeX = (bossX: number) => bossX - TIP_GAP - swordTip("strike", 0)[0];
/** How far the boss lunges at the adventurer when it wins: its box's left edge reaches his sword's crossguard. */
const BOSS_LUNGE = 16;
/** How far the boss's blow knocks the adventurer back before he falls. */
export const KNOCKBACK = 16;
const BOSS_RED = { base: "#ff3b3b", light: "#ffb0b0", dark: "#8f1f2f" };
const NO_LOOT = "#a1a1aa";

const prog = (t: number, a: number, b: number) => (b <= a ? (t >= b ? 1 : 0) : Math.max(0, Math.min(1, (t - a) / (b - a))));
const easeOut = (p: number) => 1 - (1 - p) ** 2;
const easeIn = (p: number) => p * p;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
/** The best tier worn: the colour of the adventurer's aura. */
const bestTier = (loadout: Loadout) => [...TIERS].reverse().find((tier) => Object.values(loadout).includes(tier)) ?? null;
const bobAt = (t: number, every = 420) => (Math.floor(t / every) % 2 ? -1 : 0);

function Flash({ opacity, color = "#ffffff" }: { opacity: number; color?: string }) {
  if (opacity <= 0.01) return null;
  return <rect x={-SCENE.width} y={-SCENE.height} width={SCENE.width * 3} height={SCENE.height * 3} fill={color} opacity={opacity} />;
}

/** Text at scene coordinates in the pixel font, outlined so it reads on any background. */
function PixelText({ x, y, children, color, size = 4, opacity = 1, testId }: { x: number; y: number; children: ReactNode; color: string; size?: number; opacity?: number; testId?: string }) {
  if (opacity <= 0.01) return null;
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      className="font-pixel-art"
      fontSize={size}
      fill={color}
      stroke="#07050b"
      strokeWidth={size / 4}
      paintOrder="stroke"
      opacity={opacity}
      data-testid={testId}
    >
      {children}
    </text>
  );
}

export interface FightShake {
  dx: number;
  dy: number;
}

const shakeAt = (t: number, from: number, ms: number, amplitude: number): FightShake | null => {
  if (t < from || t > from + ms) return null;
  const k = Math.floor((t - from) / 40);
  const a = Math.round(amplitude * (1 - (t - from) / ms));
  return { dx: k % 2 ? a : -a, dy: k % 3 === 0 ? a : 0 };
};

/** The fight at time `t`: the boss, the adventurer, the strikes' items and numbers, the health bar and flashes. */
export function bossFightFrame({ plan, t, design, loadout, uid, character }: { plan: BossFightPlan; t: number; design: BossDesignId; loadout: Loadout; uid: string; character?: Look }): {
  svg: ReactNode;
  shake: FightShake | null;
} {
  const box = bossBox(design);
  const near = strikeX(box.x);
  const best = bestTier(loadout);
  const auraColor = best ? TIER_COLORS[best].base : NO_LOOT;
  const hp = healthAt(plan, t);
  const barW = Math.max(20, box.width);
  const barX = Math.round(box.x + box.width / 2 - barW / 2);
  const barY = box.y - 6;

  let pose: FighterPose = "idle";
  let advX = STAND_X;
  let look: BossLook = "idle";
  let crumble = 0;
  let bossX = box.x;
  let bossBob = bobAt(t);
  let pop: ReactNode = null;
  let numbers: ReactNode = null;
  let flash: ReactNode = null;
  let shake: FightShake | null = null;

  if (plan.reduced) {
    // Fades only: the standoff, then the outcome.
    const out = prog(t, plan.hitAt, plan.hitAt + 150);
    const ending = plan.won ? (
      <Fighter pose="victory" x={STAND_X} loadout={loadout} look={character} filter={`url(#${uid}-aura)`} />
    ) : (
      <>
        <Boss design={design} look="laugh" />
        <Fighter pose="fallen" x={STAND_X - 4} loadout={loadout} look={character} />
      </>
    );
    return {
      svg: (
        <>
          <defs>
            <GlowFilter id={`${uid}-aura`} color={auraColor} strength={0.8} />
          </defs>
          <g opacity={1 - out}>
            <Boss design={design} />
            <Fighter pose="idle" x={STAND_X} loadout={loadout} look={character} filter={`url(#${uid}-aura)`} />
          </g>
          <g opacity={out}>{ending}</g>
          <HealthBar x={barX} y={barY} width={barW} left={out < 0.5 ? plan.health : plan.strikes.at(-1)!.left} health={plan.health} opacity={plan.won ? 1 - out : 1} />
        </>
      ),
      shake: null,
    };
  }

  const current = [...plan.strikes].reverse().find((s) => t >= s.at && t < s.at + B.strikeEveryMs);
  const lastStrikeEnd = plan.strikes.at(-1)!.at + B.strikeEveryMs;
  if (t < B.approachMs) {
    pose = "walk";
    advX = lerp(STAND_X, near, easeOut(prog(t, 0, B.approachMs)));
  } else {
    advX = near;
    if (current && t - current.at < B.strikeLungeMs) {
      pose = "strike";
      advX += Math.round(3 * Math.sin((Math.PI * (t - current.at)) / B.strikeLungeMs));
    }
  }
  const landed = plan.strikes.filter((s) => t >= s.at + B.strikeImpactMs);
  const lastLanded = landed.at(-1);
  if (lastLanded && lastLanded.damage > 0 && t - (lastLanded.at + B.strikeImpactMs) < B.hitFlashMs) look = "hit";

  if (plan.won && t >= plan.hitAt) {
    crumble = prog(t, plan.hitAt + B.hitFlashMs, plan.hitAt + B.hitFlashMs + B.crumbleMs);
    look = t - plan.hitAt < B.hitFlashMs ? "hit" : "idle";
    if (t >= plan.hitAt + 200) pose = "victory";
    flash = <Flash opacity={0.4 * (1 - prog(t, plan.hitAt, plan.hitAt + 200))} />;
    shake = shakeAt(t, plan.hitAt, 200, 2);
  }
  if (!plan.won && plan.counterAt !== null && t >= lastStrikeEnd) {
    pose = "idle";
    advX = near;
    if (t >= plan.counterAt) {
      const lunge = t < plan.hitAt ? easeIn(prog(t, plan.counterAt, plan.hitAt)) : 1 - easeOut(prog(t, plan.hitAt, plan.hitAt + 250));
      bossX = box.x - Math.round(BOSS_LUNGE * lunge);
    }
    if (t >= plan.hitAt) {
      const since = t - plan.hitAt;
      advX = near - Math.round(KNOCKBACK * easeOut(prog(t, plan.hitAt, plan.hitAt + 220)));
      pose = since > 200 ? "fallen" : "idle";
      look = since > 300 ? "laugh" : "idle";
      bossBob = since > 300 ? bobAt(t, 120) : 0;
      flash = <Flash opacity={0.3 * (1 - prog(t, plan.hitAt, plan.hitAt + 220))} color={BOSS_RED.base} />;
      shake = shakeAt(t, plan.hitAt, 240, 2);
    }
  }

  if (current && t < (plan.won ? plan.hitAt : Infinity)) {
    pop = (
      <g opacity={1 - prog(t, current.at + 120, current.at + B.strikeEveryMs)} filter={current.tier ? `url(#${uid}-item)` : undefined}>
        <ItemSprite slot={current.slot} tier={current.tier} x={Math.round(advX) + Math.round((ADVENTURER_SIZE.width - ITEM_SIZE) / 2)} y={FIGHTER_Y - ITEM_SIZE - 3 - Math.round(3 * easeOut(prog(t, current.at, current.at + 150)))} animated={false} />
      </g>
    );
  }
  numbers = landed
    .filter((s) => t < s.at + B.strikeImpactMs + 420)
    .map((s) => {
      const q = prog(t, s.at + B.strikeImpactMs, s.at + B.strikeImpactMs + 420);
      return (
        <PixelText
          key={s.slot}
          x={box.x + box.width / 2}
          y={box.y + Math.round(box.height / 2) - Math.round(8 * easeOut(q))}
          color={s.tier ? TIER_COLORS[s.tier].light : NO_LOOT}
          opacity={1 - prog(t, s.at + B.strikeImpactMs + 250, s.at + B.strikeImpactMs + 420)}
          testId="boss-damage"
        >
          {s.damage ? `-${s.damage}` : "0"}
        </PixelText>
      );
    });

  return {
    svg: (
      <>
        <defs>
          <GlowFilter id={`${uid}-aura`} color={auraColor} strength={0.8} />
          {current?.tier && <GlowFilter id={`${uid}-item`} color={TIER_COLORS[current.tier].base} strength={1.2} />}
        </defs>
        <Boss design={design} x={bossX} look={look} crumble={crumble} bob={bossBob} />
        <Fighter pose={pose} x={advX} loadout={loadout} look={character} filter={!plan.won && t >= plan.hitAt ? undefined : `url(#${uid}-aura)`} animated={pose === "walk"} />
        {pop}
        <HealthBar x={barX} y={barY} width={barW} left={crumble > 0 ? 0 : hp} health={plan.health} opacity={1 - crumble} />
        {numbers}
        {flash}
      </>
    ),
    shake,
  };
}

function HealthBar({ x, y, width, left, health, opacity }: { x: number; y: number; width: number; left: number; health: number; opacity: number }) {
  if (opacity <= 0.01) return null;
  return (
    <g opacity={opacity} data-testid="boss-health" data-left={Math.round(left)}>
      <rect x={x - 1} y={y} width={width + 2} height={4} fill="#0b0812" />
      <rect x={x} y={y + 1} width={Math.round((width * Math.max(0, left)) / health)} height={2} fill={BOSS_RED.base} />
      <PixelText x={x + width / 2} y={y - 1} size={3} color={BOSS_RED.light}>
        {Math.round(left)}
      </PixelText>
    </g>
  );
}

/** The fight playing in real time from when it mounts (requestAnimationFrame), until `plan.total`. */
export function BossFightLayer({ plan, design, loadout, uid }: { plan: BossFightPlan; design: BossDesignId; loadout: Loadout; uid: string }) {
  const [t, setT] = useState(0);
  const character = useRunCharacter();
  useEffect(() => {
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const elapsed = now - start;
      setT(Math.min(plan.total, elapsed));
      if (elapsed < plan.total) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [plan]);
  const { svg, shake } = bossFightFrame({ plan, t, design, loadout, uid, character });
  return (
    <g transform={shake ? `translate(${shake.dx} ${shake.dy})` : undefined} data-testid="boss-fight" data-won={plan.won} data-ms={plan.total} data-boss={design} data-look={character.id}>
      {svg}
    </g>
  );
}
