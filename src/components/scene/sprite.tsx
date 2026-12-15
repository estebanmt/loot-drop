import type { ReactNode } from "react";

/**
 * Pixel sprites drawn in code (DECISIONS L1): rows of palette letters rendered as crisp SVG rects, one rect per
 * run of equal pixels. A letter missing from the palette (or mapped to "") is transparent.
 */

export type Palette = Readonly<Record<string, string>>;

export interface SpriteProps {
  rows: readonly string[];
  palette: Palette;
  /** Top-left corner, in sprite pixels of the parent SVG. */
  x?: number;
  y?: number;
  /** Size of one sprite pixel in the parent's units (1 inside a pixel-unit SVG). */
  px?: number;
  className?: string;
}

/** A sprite as an SVG group, to compose inside a larger pixel scene. */
export function Sprite({ rows, palette, x = 0, y = 0, px = 1, className }: SpriteProps) {
  const rects: ReactNode[] = [];
  rows.forEach((row, ry) => {
    let start = 0;
    for (let rx = 1; rx <= row.length; rx++) {
      if (rx === row.length || row[rx] !== row[start]) {
        const color = palette[row[start]];
        if (color) {
          rects.push(<rect key={`${ry}-${start}`} x={x + start * px} y={y + ry * px} width={(rx - start) * px} height={px} fill={color} />);
        }
        start = rx;
      }
    }
  });
  return (
    <g className={className} shapeRendering="crispEdges">
      {rects}
    </g>
  );
}

export const spriteWidth = (rows: readonly string[]) => Math.max(...rows.map((r) => r.length));

/**
 * A standalone pixel picture: the viewBox is in sprite pixels and `pixel` sets the CSS pixels per sprite pixel
 * (integers keep every pixel the same size). `label` names it for screen readers; `decorative` hides it.
 */
export function PixelSvg({
  width,
  height,
  pixel = 3,
  label,
  decorative = false,
  className,
  children,
  defs,
  look,
}: {
  width: number;
  height: number;
  pixel?: number;
  label?: string;
  decorative?: boolean;
  className?: string;
  children: ReactNode;
  defs?: ReactNode;
  /** The character drawn, as `data-look` (for tests). */
  look?: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width * pixel}
      height={height * pixel}
      className={className}
      data-look={look}
      shapeRendering="crispEdges"
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": label })}
    >
      {defs && <defs>{defs}</defs>}
      {children}
    </svg>
  );
}

/** A soft halo in a colour, for tier glows (an SVG filter: CSS filters on SVG children aren't reliable). */
export function GlowFilter({ id, color, strength = 1 }: { id: string; color: string; strength?: number }) {
  return (
    <filter id={id} x="-75%" y="-75%" width="250%" height="250%">
      <feGaussianBlur in="SourceAlpha" stdDeviation={0.9 * strength} result="blur" />
      <feFlood floodColor={color} floodOpacity="0.95" />
      <feComposite in2="blur" operator="in" result="halo" />
      <feMerge>
        <feMergeNode in="halo" />
        <feMergeNode in="halo" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  );
}

/** A filter id safe to use in `url(#…)` from React's `useId`. */
export const svgId = (reactId: string, name: string) => `${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}-${name}`;
