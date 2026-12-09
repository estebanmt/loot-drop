"use client";

import { useId } from "react";

import type { BossDesignId } from "@/components/scene/bosses";
import { SCENE } from "@/components/scene/room-background";
import { svgId } from "@/components/scene/sprite";
import { dictionary } from "@/i18n";

import { frameAt } from "./encounters";
import { prog, type Fight } from "./fight";
import { planOf, type EncounterId } from "./plans";

/** One encounter at time `t` (PLAN.md step 16): the room, numbers at scene positions, and the outcome label. */
export function BossStage({ id, f, t, pixel, reduced, design }: { id: EncounterId; f: Fight; t: number; pixel: number; reduced: boolean; design: BossDesignId }) {
  const uid = svgId(useId(), id);
  const plan = planOf(id, f, reduced);
  const at = Math.min(t, plan.total);
  const frame = frameAt(id, { f, t: at, uid, reduced, design });
  const [sx, sy] = frame.shake ?? [0, 0];
  const dict = dictionary("es-CL").result;
  const label = prog(at, plan.labelAt, plan.labelAt + 150);

  return (
    <div
      className="relative overflow-hidden rounded-sm bg-black"
      style={{ width: SCENE.width * pixel, height: SCENE.height * pixel }}
      data-testid={`boss-stage-${id}`}
      data-won={f.won}
    >
      <svg
        viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}
        width={SCENE.width * pixel}
        height={SCENE.height * pixel}
        shapeRendering="crispEdges"
        role="img"
        aria-label={`${f.won ? dict.won : dict.lost}: GS ${f.gs} / ${f.requirement}`}
      >
        <g transform={`translate(${sx} ${sy})`}>{frame.svg}</g>
      </svg>
      {frame.notes.map((n, i) => (
        <span
          key={i}
          className="pointer-events-none absolute whitespace-nowrap font-pixel-art leading-none"
          style={{
            left: n.x * pixel,
            top: n.y * pixel,
            translate: n.anchor === "center" ? "-50% -50%" : "-50% -100%",
            color: n.color ?? "#ffffff",
            opacity: (n.opacity ?? 1) * (1 - label),
            fontSize: Math.max(8, pixel * (n.small ? 2 : 2.5)),
            textShadow: "1px 1px 0 #000, -1px 1px 0 #000, 1px -1px 0 #000, -1px -1px 0 #000",
          }}
        >
          {n.text}
        </span>
      ))}
      {label > 0 && (
        <div
          className="pointer-events-none absolute inset-x-0 mx-auto w-fit rounded bg-black/80 px-3 py-1.5 text-center"
          style={{ top: pixel * 16, opacity: label, translate: `0 ${Math.round((1 - label) * 4)}px` }}
          data-testid="boss-outcome"
        >
          <p className={`font-pixel-art ${f.won ? "text-[#e0b04a]" : "text-red-400"}`} style={{ fontSize: Math.max(9, pixel * 2.5) }}>
            {f.won ? `${dict.won} ⚔️` : `${dict.lost} 💀`}
          </p>
          <p className="mt-1 text-xs text-white/80">
            GS {f.gs} / {f.requirement}
          </p>
        </div>
      )}
    </div>
  );
}
