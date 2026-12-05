import { ROOM_COLORS as R } from "./colors";
import { PixelSvg } from "./sprite";
import { balancedTwoLines, wrapBanner } from "./text";

/**
 * The category banner hanging from a rod: pixel font (Press Start 2P, `--font-pixel`), one line for short names,
 * two balanced, smaller lines for long ones, with "…" only if even that doesn't fit.
 */

export const BANNER_SIZE = { width: 80, height: 14 } as const;

/** Lines and font size (in sprite pixels) for a banner of inner width `width`. */
export function bannerLayout(text: string, width: number = BANNER_SIZE.width - 6) {
  const single = 2.5;
  if (text.length * single <= width) return { lines: [text], size: single };
  const size = 2.2;
  const maxChars = Math.floor(width / size);
  const pair = balancedTwoLines(text);
  if (pair && Math.max(pair[0].length, pair[1].length) <= maxChars) return { lines: pair, size };
  return { lines: wrapBanner(text, maxChars), size };
}

export function BannerSprite({ text, x = 0, y = 0, width = BANNER_SIZE.width }: { text: string; x?: number; y?: number; width?: number }) {
  const { lines, size } = bannerLayout(text, width - 6);
  const cy = y + 7.6;
  const gap = 3.6;
  const first = lines.length > 1 ? cy - gap / 2 : cy;
  return (
    <g>
      <g shapeRendering="crispEdges">
        <rect x={x} y={y} width={width} height={1} fill={R.rod} />
        <rect x={x + 2} y={y + 1} width={width - 4} height={12} fill={R.bannerEdge} />
        <rect x={x + 3} y={y + 1} width={width - 6} height={11} fill={R.banner} />
        <rect x={x + 3} y={y + 1} width={width - 6} height={1} fill={R.bannerLight} />
      </g>
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fill={R.parchment}
        fontSize={size}
        style={{ fontFamily: "var(--font-pixel), monospace" }}
        shapeRendering="geometricPrecision"
      >
        {lines.map((line, i) => (
          <tspan key={i} x={x + width / 2} y={first + i * gap}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}

/** The banner on its own; its accessible name is the category. */
export function Banner({ text, pixel = 4, className }: { text: string; pixel?: number; className?: string }) {
  return (
    <PixelSvg width={BANNER_SIZE.width} height={BANNER_SIZE.height} pixel={pixel} label={text} className={className}>
      <BannerSprite text={text} />
    </PixelSvg>
  );
}
