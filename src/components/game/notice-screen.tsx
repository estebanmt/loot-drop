import type { ReactNode } from "react";

import { Chest } from "@/components/scene/chest";
import { Door } from "@/components/scene/door";

/**
 * A full-page notice in the game's look (PLAN.md step 26): the dungeon's closed door or a stuck chest in pixel art on
 * a stone panel, a heading in the pixel font, a line of text and the way on. Used by the 404 page, the error pages
 * and "puzzle not available". No hooks, so error boundaries (client) and pages (server) can both draw it.
 */

export const primaryAction =
  "inline-flex min-h-11 items-center justify-center rounded-md bg-[#e0b04a] px-4 py-2.5 font-pixel-art text-[11px] leading-[1.6] text-[#1a1426] hover:bg-[#ecc368] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
export const secondaryAction =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-white/25 px-4 py-2.5 text-sm text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

export function NoticeScreen({
  art,
  artLabel,
  title,
  children,
  actions,
  testId,
  as: Tag = "main",
}: {
  art: "door" | "chest";
  artLabel: string;
  title: string;
  children?: ReactNode;
  actions: ReactNode;
  testId: string;
  /** `div` inside a page that already has its `main`. */
  as?: "main" | "div";
}) {
  const Heading = Tag === "main" ? "h1" : "h2";
  return (
    <Tag className="flex flex-1 items-center justify-center px-4 py-10" data-testid={testId}>
      <div className="w-full max-w-md space-y-5 rounded-md border border-white/10 bg-[#17131f] p-6 text-center text-white shadow-[inset_0_0_0_3px_#241d33]">
        <div className="flex justify-center">
          {art === "door" ? <Door pixel={4} label={artLabel} /> : <Chest state="closed" pixel={5} label={artLabel} />}
        </div>
        <Heading className="font-pixel-art text-sm leading-[1.8] text-balance text-[#e0b04a]">{title}</Heading>
        {children && <div className="space-y-2 text-sm text-white/85">{children}</div>}
        <div className="flex flex-wrap justify-center gap-3">{actions}</div>
      </div>
    </Tag>
  );
}
