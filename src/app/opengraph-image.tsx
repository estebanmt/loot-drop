import { ImageResponse } from "next/og";

import { HOME_SCENE } from "@/components/home/scene-style";
import { CAMP, CampSceneSvg } from "@/components/scene/camp";
import { LogoSprite } from "@/components/scene/logo";
import { REGULAR_LOOK } from "@/components/scene/looks";
import { svgMarkup } from "@/components/scene/svg-markup";
import { dictionary } from "@/i18n";
import { DEFAULT_LOCALE } from "@/lib/site";

/**
 * The image shared links show (PLAN.md step 21): the home's camp by the castle (DECISIONS L7), with the logo in the
 * sky, drawn from the same code as the page at a whole pixel size, and the tagline under it. Static (built once), so
 * it carries no puzzle number or countdown, in the default language.
 */

const dict = dictionary(DEFAULT_LOCALE);
export const alt = dict.meta.imageAlt;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Scene pixels per image pixel: 112 × 68 at 8 is 896 × 544, leaving room for the tagline. */
const PIXEL = 8;

function sceneImage(): string {
  const w = CAMP.width * PIXEL;
  const h = CAMP.height * PIXEL;
  const logo = HOME_SCENE.logoAt;
  const markup = svgMarkup(
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} xmlns="http://www.w3.org/2000/svg">
      <CampSceneSvg uid="og" pixel={PIXEL} hardcore={false} reduced look={REGULAR_LOOK} label={dict.home.campLabel} road="bend" moon={HOME_SCENE.moon} stars={HOME_SCENE.stars} sky={HOME_SCENE.sky} />
      <g transform={`translate(${logo.x * PIXEL} ${logo.y * PIXEL})`}>
        <LogoSprite pixel={PIXEL} />
      </g>
    </svg>,
  );
  return `data:image/svg+xml;base64,${Buffer.from(markup).toString("base64")}`;
}

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20, background: HOME_SCENE.pageBg }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse draws plain <img> elements */}
        <img src={sceneImage()} width={CAMP.width * PIXEL} height={CAMP.height * PIXEL} alt="" />
        <div style={{ fontSize: 30, color: "rgba(255,255,255,0.88)" }}>{dict.home.tagline}</div>
      </div>
    ),
    size,
  );
}
