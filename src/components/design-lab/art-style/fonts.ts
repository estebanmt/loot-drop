import { Fredoka, Patrick_Hand, Press_Start_2P } from "next/font/google";

// Lab-only fonts (SIL Open Font License, commercial use allowed); the chosen style keeps at most one.
export const pixelFont = Press_Start_2P({ weight: "400", subsets: ["latin"], variable: "--font-pixel" });
export const roundedFont = Fredoka({ subsets: ["latin"], variable: "--font-rounded" });
export const handFont = Patrick_Hand({ weight: "400", subsets: ["latin"], variable: "--font-hand" });
