import { STARS } from "@/components/scene/camp";
import { LOGO_SIZE } from "@/components/scene/logo";

/**
 * How the home dresses the camp scene (DECISIONS L7), shared by the page and its Open Graph image: the logo's place
 * in the sky (scene pixels), the stars and moon moved clear of it, a sky a shade lighter than the page (so it reads as
 * sky rather than a black band), and the page's colour.
 */
const logoAt = { x: 2, y: 2 } as const;

export const HOME_SCENE = {
  logoAt,
  stars: STARS.filter(([x, y]) => !(x < logoAt.x + LOGO_SIZE.width + 2 && y < logoAt.y + LOGO_SIZE.height + 2)),
  moon: [103, 4] as const,
  sky: ["#16112e", "#1b1535", "#221a3f", "#2b2249"] as const,
  pageBg: "#0a0814",
};
