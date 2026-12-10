import type { CSSProperties, ReactNode } from "react";

import { DISPLAY_ASCENT, DISPLAY_CAP, displayFont, displayStyle } from "@/app/fonts";

/**
 * One line of Jersey 10 at `size` CSS pixels per font pixel, cropped so the box runs from the capitals' top to the
 * baseline (descenders hang below). Whole multiples only, so every glyph edge lands on a whole CSS pixel (L7).
 * `shadow` is the hard drop one font pixel down and right (wood brown, as on the sign).
 */
export function PixelLine({ children, size, shadow = "#3a210f", style }: { children: ReactNode; size: number; shadow?: string; style?: CSSProperties }) {
  return (
    // flow-root: the inner line's negative margin must not collapse through this box.
    <span className="flow-root whitespace-nowrap" style={{ height: DISPLAY_CAP * size, ...style }}>
      <span
        className={`block ${displayFont.className}`}
        style={{ ...displayStyle(size), marginTop: -(DISPLAY_ASCENT - DISPLAY_CAP) * size, textShadow: shadow ? `${size}px ${size}px 0 ${shadow}` : undefined }}
      >
        {children}
      </span>
    </span>
  );
}
