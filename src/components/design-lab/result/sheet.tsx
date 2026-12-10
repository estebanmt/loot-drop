"use client";

import { ResultScreen } from "@/components/game/result-screen";
import { GAME_MODES } from "@/config/game";

import { LAB_SITE } from "./samples";
import { labReport, useView, type LayoutProps } from "./shared";

/**
 * Layout A, character sheet: chosen (DECISIONS L6), so this is the game's own result screen (`ResultScreen`, step 19)
 * drawing a sample. Reports send nothing here.
 */
export function SheetLayout(props: LayoutProps) {
  const { r, locale, reduced } = props;
  const { dict } = useView(props);
  const other = GAME_MODES.find((m) => m !== r.mode)!;
  return (
    <div className="min-h-full bg-[#14101f]" data-testid="result-layout-sheet">
      <ResultScreen r={r} locale={locale} dict={dict} reduced={reduced} otherModeHref={`/play/${other}`} onReport={labReport} site={LAB_SITE} />
    </div>
  );
}
