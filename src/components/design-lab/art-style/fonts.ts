import { Fredoka, Patrick_Hand } from "next/font/google";

import { pixelFont as appPixelFont } from "@/app/fonts";

// Lab-only fonts (SIL Open Font License, commercial use allowed); the chosen style keeps at most one.
export const pixelFont = appPixelFont;
export const roundedFont = Fredoka({ subsets: ["latin"], variable: "--font-rounded" });
export const handFont = Patrick_Hand({ weight: "400", subsets: ["latin"], variable: "--font-hand" });
