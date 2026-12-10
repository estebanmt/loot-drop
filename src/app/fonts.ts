import { Jersey_10, Press_Start_2P } from "next/font/google";

/** The pixel font of the art kit (DECISIONS L1): banners and pixel labels. Google Fonts, SIL Open Font License. */
export const pixelFont = Press_Start_2P({ weight: "400", subsets: ["latin"], variable: "--font-pixel", display: "swap" });

/**
 * The home's pixel display font (DECISIONS L7): the logo's letters, the signpost and the mode names. Jersey 10
 * (Google Fonts, SIL Open Font License; The Soft Type Project). Chosen over Alagard, which has no accented letters,
 * ñ, ¿ or ¡, and over Press Start 2P, which is wider. It covers á é í ó ú ñ ¿ ¡ ü.
 */
export const displayFont = Jersey_10({ weight: "400", subsets: ["latin"], display: "swap" });

/**
 * Jersey 10 is drawn on a grid of 75 font units in a 1400-unit em: one font pixel is 1400/75 = 18.67 px of font size.
 * Shown only at whole multiples of that (`size` font pixels = `size` CSS pixels each), with line-height equal to its
 * ascent plus descent (15 + 5 font pixels), every glyph edge and the baseline land on whole CSS pixels.
 */
export const DISPLAY_EM_PX = 1400 / 75;
export const DISPLAY_ASCENT = 15;
export const DISPLAY_DESCENT = 5;
export const DISPLAY_CAP = 10;

/** The style for Jersey 10 at `size` CSS pixels per font pixel: a whole-pixel font size and a line of 20 font pixels. */
export function displayStyle(size: number) {
  return { fontSize: `${DISPLAY_EM_PX * size}px`, lineHeight: `${(DISPLAY_ASCENT + DISPLAY_DESCENT) * size}px` } as const;
}
