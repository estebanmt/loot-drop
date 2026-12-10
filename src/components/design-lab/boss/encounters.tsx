import type { ReactNode } from "react";

import { ADVENTURER_SIZE } from "@/components/scene/adventurer";
import { TIER_COLORS } from "@/components/scene/colors";
import { Boss, bossBox, BossRoom, type BossLook } from "@/components/scene/boss";
import { bossFightPlan } from "@/components/scene/boss-fight";
import { bossFightFrame } from "@/components/scene/boss-fight-frame";
import type { BossDesignId } from "@/components/scene/bosses";
import { Fighter, swordTip, type FighterPose } from "@/components/scene/fighter";
import { GAME_CONFIG } from "@/config/game";
import { FLOOR_Y, SCENE } from "@/components/scene/room-background";
import { GlowFilter } from "@/components/scene/sprite";
import { SLOTS } from "@/lib/items/names";


import { easeIn, easeOut, keyframes, lerp, noise, prog, type Fight } from "./fight";
import { CHARGE, CLASH, clashFrames, DUEL, REDUCED_PLAN, type EncounterId } from "./plans";

/**
 * Each encounter drawn as a pure function of time (PLAN.md step 16): the lab's clock (or its scrubber) gives `t`
 * and the frame follows, in whole scene pixels. `svg` is the room; `html` holds numbers placed at scene positions.
 */

export interface FrameContext {
  f: Fight;
  t: number;
  uid: string;
  reduced: boolean;
  design: BossDesignId;
}

export interface Frame {
  svg: ReactNode;
  /** Text placed at scene coordinates: [x, y, content, anchor]. */
  notes: Note[];
  shake?: [number, number];
}

export interface Note {
  x: number;
  y: number;
  text: ReactNode;
  color?: string;
  opacity?: number;
  /** Which point of the text sits at (x, y). */
  anchor?: "center" | "bottom";
  small?: boolean;
}

const ADV_Y = FLOOR_Y - ADVENTURER_SIZE.height;
const SILHOUETTE = "#07050b";
const STAND_X = 22;
/** Where the duel's dash ends: past the boss, with the fallen pose's sword still inside the room. */
const DUEL_END_X = 85;
const BOSS_RED = { base: "#ff3b3b", light: "#ffb0b0", dark: "#8f1f2f" };
const NO_LOOT = { base: "#a1a1aa", light: "#e4e4e7", dark: "#52525b", gem: "#d4d4d8" };

const power = (f: Fight) => (f.best ? TIER_COLORS[f.best] : NO_LOOT);
const bob = (t: number, every = 420) => (Math.floor(t / every) % 2 ? -1 : 0);
const flashRect = (opacity: number, color = "#ffffff") =>
  opacity > 0.01 && <rect x={-SCENE.width} y={-SCENE.height} width={SCENE.width * 3} height={SCENE.height * 3} fill={color} opacity={opacity} />;
const shakeAt = (t: number, from: number, ms: number, amplitude: number): [number, number] | undefined => {
  if (t < from || t > from + ms) return undefined;
  const k = Math.floor((t - from) / 40);
  const a = Math.round(amplitude * (1 - (t - from) / ms));
  return [k % 2 ? a : -a, k % 3 === 0 ? a : 0];
};

/** The aura filter around the adventurer (its strongest loot's colour). */
function auraDefs(uid: string, color: string, strength: number) {
  return <GlowFilter id={`${uid}-aura`} color={color} strength={strength} />;
}

/** How the room ends, shared by every encounter after its hit. */
function aftermath(f: Fight, t: number, hitAt: number, advX: number) {
  const since = t - hitAt;
  const boss: { look: BossLook; crumble: number; bob: number } = f.won
    ? { look: since < 100 ? "hit" : "idle", crumble: prog(t, hitAt + 100, hitAt + 700), bob: 0 }
    : { look: since > 300 ? "laugh" : "idle", crumble: 0, bob: since > 300 ? bob(t, 120) : bob(t) };
  const pose: FighterPose = f.won ? (since > 200 ? "victory" : "idle") : since > 200 ? "fallen" : "idle";
  const knock = f.won ? 0 : Math.round(-10 * easeOut(prog(t, hitAt, hitAt + 200)));
  return { boss, pose, advX: advX + knock };
}

// ── A · Power clash ─────────────────────────────────────────────────────────────────────────────────────────

function clash({ f, t, uid, design }: FrameContext): Frame {
  const box = bossBox(design);
  const c = power(f);
  const counted = Math.max(0, Math.min(SLOTS.length, Math.floor((t - CLASH.countFrom) / CLASH.perItem) + 1));
  const countedGs = SLOTS.slice(0, counted).reduce((sum, s) => sum + (f.loadout[s] ? GAME_CONFIG.gearScore[f.loadout[s]] : 0), 0);
  const counting = t >= CLASH.countFrom && t < CLASH.fireAt;
  const lit = counting ? f.loadout[SLOTS[Math.min(counted, SLOTS.length) - 1]] : null;
  const firing = t >= CLASH.fireAt;
  const after = t >= CLASH.hitAt;

  const end = aftermath(f, t, CLASH.hitAt, STAND_X);
  const pose: FighterPose = after ? end.pose : firing ? "strike" : "idle";
  const advX = after ? end.advX : STAND_X;
  const [tipX, beamY] = swordTip("strike", STAND_X);
  const bossX = box.x + 2;
  const mid = (tipX + bossX) / 2;
  const half = (bossX - tipX) / 2;
  const p = keyframes(t, clashFrames(f));
  const meet = Math.round(mid + p * half);
  const grow = easeOut(prog(t, CLASH.fireAt, CLASH.fireAt + 120));
  const beamsFade = 1 - prog(t, CLASH.hitAt + 150, CLASH.hitAt + 450);
  const leftEnd = Math.round(lerp(tipX, after && f.won ? bossX : meet, after && f.won ? 1 : grow));
  const rightEnd = Math.round(lerp(bossX, after && !f.won ? tipX : meet, after && !f.won ? 1 : grow));
  const auraStrength = counting ? 0.6 + (counted / SLOTS.length) * 0.9 : firing && !after ? 1.4 : 0.6;
  const auraColor = counting && lit ? TIER_COLORS[lit].base : c.base;

  const barX = 8;
  const barW = SCENE.width - 16;
  const split = Math.round(barX + barW / 2 + (firing ? p : 0) * (barW / 2));
  const flicker = Math.floor(t / 50) % 2;

  return {
    svg: (
      <>
        <defs>{auraDefs(uid, auraColor, auraStrength)}</defs>
        <BossRoom ambientId={`${uid}-amb`} />
        <Boss design={design} look={after ? end.boss.look : firing && flicker && p < -0.2 ? "hit" : "idle"} crumble={after ? end.boss.crumble : 0} bob={after ? end.boss.bob : bob(t)} />
        <Fighter pose={pose} x={advX} loadout={f.loadout} filter={!after || f.won ? `url(#${uid}-aura)` : undefined} />
        {firing && beamsFade > 0 && (
          <g opacity={beamsFade}>
            <rect x={tipX} y={beamY - 1} width={Math.max(0, leftEnd - tipX)} height={3} fill={c.base} />
            <rect x={tipX} y={beamY} width={Math.max(0, leftEnd - tipX)} height={1} fill={c.light} />
            <rect x={rightEnd} y={beamY - 1} width={Math.max(0, bossX - rightEnd)} height={3} fill={BOSS_RED.dark} />
            <rect x={rightEnd} y={beamY} width={Math.max(0, bossX - rightEnd)} height={1} fill={BOSS_RED.base} />
            {!after && grow >= 1 && <Burst x={meet} y={beamY} t={t} color={c.light} />}
          </g>
        )}
        {/* The tug of war: the split follows the clash point. */}
        <rect x={barX - 1} y={2} width={barW + 2} height={5} fill="#0b0812" />
        <rect x={barX} y={3} width={split - barX} height={3} fill={c.base} />
        <rect x={split} y={3} width={barX + barW - split} height={3} fill={BOSS_RED.dark} />
        <rect x={split} y={2} width={1} height={5} fill="#ffffff" />
        {after && flashRect(0.55 * (1 - prog(t, CLASH.hitAt, CLASH.hitAt + 260)))}
      </>
    ),
    notes: [
      { x: barX + 1, y: 13, text: `GS ${countedGs}`, color: c.light, anchor: "bottom", small: true },
      { x: barX + barW - 10, y: 13, text: `${f.requirement}`, color: BOSS_RED.light, anchor: "bottom", small: true },
    ],
    shake: after ? shakeAt(t, CLASH.hitAt, 260, 1 + Math.abs(f.edge)) : undefined,
  };
}

function Burst({ x, y, t, color }: { x: number; y: number; t: number; color: string }) {
  const k = Math.floor(t / 60) % 3;
  const arm = 2 + k;
  return (
    <g>
      <rect x={x - arm} y={y} width={arm * 2 + 1} height={1} fill="#ffffff" />
      <rect x={x} y={y - arm} width={1} height={arm * 2 + 1} fill="#ffffff" />
      <rect x={x - 1} y={y - 1} width={3} height={3} fill={color} />
      {Array.from({ length: 6 }, (_, i) => {
        const q = ((t / 400 + noise(i)) % 1) as number;
        const a = noise(i, 3) * Math.PI * 2;
        return <rect key={i} x={Math.round(x + Math.cos(a) * 8 * q)} y={Math.round(y + Math.sin(a) * 6 * q)} width={1} height={1} fill={i % 2 ? color : "#ffb0b0"} opacity={1 - q} />;
      })}
    </g>
  );
}

// ── B · Strike exchange ─────────────────────────────────────────────────────────────────────────────────────

function strikes({ f, t, uid, design, reduced }: FrameContext): Frame {
  // The game's own fight (DECISIONS L4): the same plan and drawing as the boss room after room 7.
  const plan = bossFightPlan({ loadout: f.loadout, health: f.requirement, won: f.won, reduced });
  const { svg, shake } = bossFightFrame({ plan, t, design, loadout: f.loadout, uid });
  return {
    svg: (
      <>
        <BossRoom ambientId={`${uid}-amb`} />
        {svg}
      </>
    ),
    notes: [],
    shake: shake ? [shake.dx, shake.dy] : undefined,
  };
}

// ── C · Single charge ───────────────────────────────────────────────────────────────────────────────────────

function charge({ f, t, uid, design }: FrameContext): Frame {
  const box = bossBox(design);
  const c = power(f);
  const gaugeX = 6;
  const gaugeW = 50;
  const gaugeMax = f.requirement * 2;
  const fill = Math.round(Math.min(1, f.gs / gaugeMax) * gaugeW * easeOut(prog(t, CHARGE.gaugeFrom, CHARGE.gaugeTo)));
  const mark = gaugeX + gaugeW / 2;
  const passed = gaugeX + fill >= mark;
  // The dash ends with the sword's tip at the boss's box.
  const front = box.x - swordTip("strike", 0)[0];

  let advX = STAND_X;
  let advY = ADV_Y;
  let pose: FighterPose = "crouch";
  if (t >= CHARGE.dashAt) {
    advX = lerp(STAND_X, front, easeIn(prog(t, CHARGE.dashAt, CHARGE.hitAt)));
    pose = "strike";
  }
  let look: BossLook = "idle";
  let crumble = 0;
  let bossX = box.x;
  let bossBob = bob(t);
  const frozen = t >= CHARGE.hitAt && t < CHARGE.freezeEnd;
  if (frozen) look = "hit";
  if (t >= CHARGE.freezeEnd) {
    if (f.won) {
      bossX = box.x + Math.round(4 * easeOut(prog(t, CHARGE.freezeEnd, CHARGE.freezeEnd + 200)));
      crumble = prog(t, CHARGE.freezeEnd, CHARGE.settleEnd);
      advX = front - Math.round(4 * easeOut(prog(t, CHARGE.freezeEnd, CHARGE.freezeEnd + 250)));
      pose = t >= CHARGE.freezeEnd + 350 ? "victory" : "idle";
    } else {
      const q = prog(t, CHARGE.freezeEnd, CHARGE.freezeEnd + 500);
      advX = lerp(front, STAND_X + 4, easeOut(q));
      advY = ADV_Y - Math.round(6 * Math.sin(Math.PI * q));
      pose = q >= 0.8 ? "fallen" : "idle";
      if (q >= 1) advY = ADV_Y;
      look = t > CHARGE.freezeEnd + 400 ? "laugh" : "idle";
      bossBob = look === "laugh" ? bob(t, 120) : bob(t);
    }
  }
  const dashing = t >= CHARGE.dashAt && t < CHARGE.hitAt;
  const ghosts = dashing
    ? [1, 2, 3].map((k) => (
        <Fighter
          key={k}
          pose="strike"
          x={lerp(STAND_X, front, easeIn(prog(t - k * 35, CHARGE.dashAt, CHARGE.hitAt)))}
          loadout={f.loadout}
          shadow={c.base}
          opacity={0.5 - k * 0.13}
        />
      ))
    : null;
  const aura = t < CHARGE.dashAt ? 0.5 + prog(t, CHARGE.gaugeFrom, CHARGE.gaugeTo) * 1.2 : 1.6;

  return {
    svg: (
      <>
        <defs>{auraDefs(uid, c.base, aura)}</defs>
        <BossRoom ambientId={`${uid}-amb`} />
        <Boss design={design} x={bossX} look={look} crumble={crumble} bob={bossBob} />
        {ghosts}
        <Fighter pose={pose} x={advX} y={advY} loadout={f.loadout} filter={!f.won && t >= CHARGE.freezeEnd ? undefined : `url(#${uid}-aura)`} />
        {frozen && <ImpactStar x={swordTip("strike", front)[0]} y={swordTip("strike", front)[1]} t={t - CHARGE.hitAt} won={f.won} color={c.light} />}
        {/* The gauge, with the boss's mark half way. */}
        <rect x={gaugeX - 1} y={4} width={gaugeW + 2} height={6} fill="#0b0812" />
        <rect x={gaugeX} y={5} width={fill} height={4} fill={c.base} />
        <rect x={gaugeX} y={5} width={fill} height={1} fill={c.light} />
        <rect x={mark} y={2} width={1} height={10} fill={passed && Math.floor(t / 80) % 2 ? "#e0b04a" : "#ffffff"} />
        {frozen && flashRect(0.7 * (1 - prog(t, CHARGE.hitAt, CHARGE.freezeEnd)))}
      </>
    ),
    notes: [
      { x: mark, y: 19, text: `${f.requirement}`, color: BOSS_RED.light, anchor: "bottom", small: true },
      { x: gaugeX + gaugeW + 4, y: 11, text: `GS ${Math.round(f.gs * easeOut(prog(t, CHARGE.gaugeFrom, CHARGE.gaugeTo)))}`, color: c.light, anchor: "bottom", small: true },
    ],
    shake: frozen || t < CHARGE.freezeEnd + 200 ? shakeAt(t, CHARGE.hitAt, 450, 1 + 2 * Math.abs(f.edge)) : undefined,
  };
}

function ImpactStar({ x, y, t, won, color }: { x: number; y: number; t: number; won: boolean; color: string }) {
  const r = 3 + Math.floor(t / 50);
  return (
    <g>
      <rect x={x - r} y={y} width={r * 2 + 1} height={1} fill="#ffffff" />
      <rect x={x} y={y - r} width={1} height={r * 2 + 1} fill="#ffffff" />
      <rect x={x - 1} y={y - 1} width={3} height={3} fill={won ? color : BOSS_RED.base} />
    </g>
  );
}

// ── D · Silhouette duel ─────────────────────────────────────────────────────────────────────────────────────

function duel({ f, t, uid, design }: FrameContext): Frame {
  const box = bossBox(design);
  const c = power(f);
  const dark = t < DUEL.hitAt ? easeOut(prog(t, 0, DUEL.darkEnd)) : 1 - prog(t, DUEL.hitAt, DUEL.colourEnd);
  const q = easeIn(prog(t, DUEL.dashAt, DUEL.dashEnd));
  const crossed = t >= DUEL.dashEnd;
  const advX = lerp(STAND_X, DUEL_END_X, q);
  const bossX = lerp(box.x, 6, q);
  const near = f.closeness > 0.3;

  let advPose: FighterPose = t >= DUEL.dashAt ? "strike" : "idle";
  let bossY = box.y;
  let split = 0;
  let look: BossLook = "idle";
  let bossBob = t < DUEL.dashAt ? bob(t) : 0;
  if (crossed && near && t >= DUEL.kneelAt) {
    if (f.won) advPose = "kneel";
    else bossY += 2;
  }
  if (t >= DUEL.hitAt) {
    if (f.won) {
      split = prog(t, DUEL.hitAt, DUEL.hitAt + 700);
      advPose = t >= DUEL.hitAt + 450 ? "victory" : near ? "kneel" : "idle";
    } else {
      advPose = "fallen";
      bossY = box.y;
      look = t > DUEL.hitAt + 300 ? "laugh" : "idle";
      bossBob = look === "laugh" ? bob(t, 120) : 0;
    }
  }
  const glint = t >= DUEL.glintAt && t < DUEL.glintAt + 180;
  const [gx, gy] = swordTip("idle", STAND_X);
  const slashY = swordTip("strike", 0)[1];
  const slash = 1 - prog(t, DUEL.dashEnd - 20, DUEL.dashEnd + 260);

  const figures = (shadow?: string) => (
    <>
      <Boss design={design} x={bossX} y={bossY} look={shadow ? "idle" : look} split={split} splitId={`${uid}-${shadow ? "s" : "c"}`} shadow={shadow} bob={bossBob} />
      <Fighter pose={advPose} x={advX} loadout={f.loadout} shadow={shadow} />
    </>
  );

  return {
    svg: (
      <>
        <BossRoom ambientId={`${uid}-amb`} />
        {dark > 0 && (
          <g opacity={dark}>
            <rect width={SCENE.width} height={SCENE.height} fill="#2a0a12" />
            <circle cx={56} cy={30} r={21} fill="#b3202a" />
            <circle cx={56} cy={30} r={17} fill="#d8343a" />
            <rect y={FLOOR_Y} width={SCENE.width} height={SCENE.height - FLOOR_Y} fill={SILHOUETTE} />
          </g>
        )}
        <g opacity={1 - dark}>{figures()}</g>
        {dark > 0 && <g opacity={dark}>{figures(SILHOUETTE)}</g>}
        {t >= DUEL.dashAt && !crossed && (
          <g opacity={0.7}>
            {[0, 4, 8].map((dy) => (
              <rect key={dy} x={Math.round(Math.min(STAND_X, advX))} y={ADV_Y + 3 + dy} width={Math.round(Math.abs(advX - STAND_X))} height={1} fill={c.light} />
            ))}
          </g>
        )}
        {crossed && slash > 0 && (
          <g opacity={slash}>
            <rect x={8} y={slashY} width={SCENE.width - 16} height={1} fill="#ffffff" />
            <rect x={20} y={slashY - 1} width={SCENE.width - 40} height={3} fill="#ffffff" opacity={0.35} />
          </g>
        )}
        {glint && (
          <g>
            <rect x={gx - 2} y={gy} width={5} height={1} fill="#ffffff" />
            <rect x={gx} y={gy - 2} width={1} height={5} fill="#ffffff" />
            <rect x={Math.round(box.x + box.width * 0.3)} y={Math.round(box.y + box.height * 0.3)} width={2} height={1} fill="#ff3b3b" />
            <rect x={Math.round(box.x + box.width * 0.62)} y={Math.round(box.y + box.height * 0.3)} width={2} height={1} fill="#ff3b3b" />
          </g>
        )}
        {t >= DUEL.hitAt && flashRect(0.35 * (1 - prog(t, DUEL.hitAt, DUEL.hitAt + 240)), f.won ? "#ffffff" : "#ff3b3b")}
      </>
    ),
    notes: [
      { x: STAND_X + ADVENTURER_SIZE.width / 2, y: FLOOR_Y + 9, text: `GS ${f.gs}`, color: c.light, anchor: "bottom", small: true, opacity: t < DUEL.dashAt ? prog(t, DUEL.numbersAt, DUEL.numbersAt + 200) : 0 },
      { x: box.x + box.width / 2, y: FLOOR_Y + 9, text: `${f.requirement}`, color: BOSS_RED.light, anchor: "bottom", small: true, opacity: t < DUEL.dashAt ? prog(t, DUEL.numbersAt, DUEL.numbersAt + 200) : 0 },
    ],
  };
}

// ── Reduced motion: the standoff, a fade, the outcome ───────────────────────────────────────────────────────

function reducedFrame(id: EncounterId, { f, t, uid, design }: FrameContext): Frame {
  const box = bossBox(design);
  const P = REDUCED_PLAN;
  const out = prog(t, P.switchAt, P.switchAt + 150);
  const c = power(f);
  const before = (
    <>
      <Boss design={design} look="idle" />
      <Fighter pose="idle" x={STAND_X} loadout={f.loadout} filter={`url(#${uid}-aura)`} />
    </>
  );
  const afterAdv = f.won ? <Fighter pose="victory" x={STAND_X} loadout={f.loadout} filter={`url(#${uid}-aura)`} /> : <Fighter pose="fallen" x={STAND_X - 4} loadout={f.loadout} />;
  const after = (
    <>
      {!f.won && <Boss design={design} look="laugh" />}
      {afterAdv}
    </>
  );
  const left = id === "strikes" ? Math.max(0, f.requirement - f.gs) : f.requirement;
  const info: Note[] =
    id === "strikes"
      ? [{ x: box.x + box.width / 2, y: box.y - 3, text: `${out > 0.5 ? left : f.requirement}`, color: BOSS_RED.light, anchor: "bottom", small: true }]
      : [
          { x: STAND_X + ADVENTURER_SIZE.width / 2, y: ADV_Y - 6, text: `GS ${f.gs}`, color: c.light, anchor: "bottom", small: true },
          { x: box.x + box.width / 2, y: box.y - 3, text: `${f.requirement}`, color: BOSS_RED.light, anchor: "bottom", small: true },
        ];
  return {
    svg: (
      <>
        <defs>{auraDefs(uid, c.base, 0.8)}</defs>
        <BossRoom ambientId={`${uid}-amb`} dark={id === "duel" ? 0.35 : 0} />
        <g opacity={1 - out}>{before}</g>
        <g opacity={out}>{after}</g>
      </>
    ),
    notes: info,
  };
}

const DRAW: Record<EncounterId, (ctx: FrameContext) => Frame> = { clash, strikes, charge, duel };

export function frameAt(id: EncounterId, ctx: FrameContext): Frame {
  return ctx.reduced && id !== "strikes" ? reducedFrame(id, ctx) : DRAW[id](ctx);
}
