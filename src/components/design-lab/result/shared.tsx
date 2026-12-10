"use client";

import { useId, type CSSProperties, type ReactNode } from "react";

import { ReportButtons as GameReportButtons } from "@/components/game/room-reveal";
import {
  anim as gameAnim,
  type AnimKind as GameAnimKind,
  Doll as GameDoll,
  GsMeter as GameGsMeter,
  ItemName as GameItemName,
  NextLinks as GameNextLinks,
  outcomeText,
  TierTag as GameTierTag,
} from "@/components/game/result-parts";
import { ShareButton } from "@/components/game/share-button";
import { BossRoom } from "@/components/scene/boss";
import { bossFightPlan } from "@/components/scene/boss-fight";
import { bossFightFrame } from "@/components/scene/boss-fight-frame";
import { BOSS_DESIGNS } from "@/components/scene/bosses";
import type { FighterPose } from "@/components/scene/fighter";
import { SCENE } from "@/components/scene/room-background";
import { PixelSvg, svgId } from "@/components/scene/sprite";
import { GAME_CONFIG, GAME_MODES, type GameMode } from "@/config/game";
import { dictionary, type Dictionary } from "@/i18n";
import type { Tier } from "@/lib/rarity/tiers";
import type { Locale } from "@/lib/site";
import { useViewportBox } from "@/lib/viewport/use-viewport-box";

import { COPY, type Copy } from "./copy";
import styles from "./result.module.css";
import { shareTextOf, type ResultData, type ResultRoom } from "./samples";

/**
 * What the result lab's layouts share. The chosen layout's pieces are the game's (`src/components/game/`,
 * DECISIONS L6); these wrap them with the signatures layouts B–D were drawn with, and add what only they use.
 */

export { AnswerLine, RevealLists } from "@/components/game/room-reveal";
export { BLOOD, bestTier, EMPTY_HEX, GOLD, marginText, outcomeText, SharePreview, stoneClass, TIER_HEX, useCountUp } from "@/components/game/result-parts";

/** What every layout gets: the result, the language and whether motion is reduced. */
export interface LayoutProps {
  r: ResultData;
  locale: Locale;
  reduced: boolean;
}

/** Everything a layout derives from its props: words, the share text, the other mode and the box's width. */
export function useView({ r, locale }: LayoutProps) {
  const box = useViewportBox();
  const dict: Dictionary = dictionary(locale);
  const copy: Copy = COPY[locale];
  const other = GAME_MODES.find((m) => m !== r.mode) as GameMode;
  return {
    dict,
    copy,
    share: shareTextOf(r, locale),
    other,
    wide: box.width >= GAME_CONFIG.ui.wideLayoutFromPx,
    width: box.width,
    bossName: BOSS_DESIGNS[r.design].name[locale],
  };
}

/** The game's entrance animations, plus the unchosen layouts' own (slide, print, stamp); reduced motion fades them all. */
export type AnimKind = GameAnimKind | "print" | "stamp" | "slide";
const isGameKind = (kind: AnimKind): kind is GameAnimKind => kind === "rise" || kind === "pop" || kind === "fade" || kind === "drop";
export function anim(kind: AnimKind, at: number, reduced: boolean, dur?: number): { className: string; style: CSSProperties } {
  if (reduced) return gameAnim("fade", at, true);
  if (isGameKind(kind)) return gameAnim(kind, at, false, dur);
  return { className: styles[kind], style: { "--at": `${at}ms`, ...(dur ? { "--dur": `${dur}ms` } : {}) } as CSSProperties };
}

/** `anim()` merged with a piece's own classes. */
export function animated(className: string, kind: AnimKind, at: number, reduced: boolean, dur?: number) {
  const a = anim(kind, at, reduced, dur);
  return { className: `${className} ${a.className}`, style: a.style };
}

export function Doll({ r, locale, pixel, pose, aura = true, className }: { r: ResultData; locale: Locale; pixel: number; pose?: FighterPose; aura?: boolean; className?: string }) {
  return <GameDoll r={r} locale={locale} dict={dictionary(locale)} pixel={pixel} pose={pose} aura={aura} className={className} />;
}

export function GsMeter({ r, locale, reduced, at, dark, compact }: { r: ResultData; locale: Locale; reduced: boolean; at?: number; dark?: boolean; compact?: boolean }) {
  return <GameGsMeter r={r} dict={dictionary(locale)} reduced={reduced} at={at} dark={dark} compact={compact} />;
}

export function ItemName({ room, locale, className }: { room: ResultRoom; locale: Locale; className?: string }) {
  return <GameItemName room={room} locale={locale} dict={dictionary(locale)} className={className} />;
}

export function TierTag({ tier, locale, gs }: { tier: Tier | null; locale: Locale; gs?: number }) {
  return <GameTierTag tier={tier} locale={locale} dict={dictionary(locale)} gs={gs} />;
}

export function NextLinks({ r, locale, className, linkClassName }: { r: ResultData; locale: Locale; className?: string; linkClassName?: string }) {
  const other = GAME_MODES.find((m) => m !== r.mode) as GameMode;
  return <GameNextLinks r={r} dict={dictionary(locale)} otherModeHref={`/play/${other}`} className={className} linkClassName={linkClassName} />;
}

/** The lab's stand-in for sending a report: nothing is sent, it only says so after a moment. */
export const labReport = () => new Promise<void>((resolve) => setTimeout(resolve, 400));

/** "Creo que era correcta" for each wrong guess, as in the game, sending nothing. */
export function ReportButton({ room, dict, onLight = false }: { room: ResultRoom; dict: Dictionary; onLight?: boolean }) {
  return <GameReportButtons room={room} dict={dict} onReport={labReport} onLight={onLight} />;
}

/** Shares the result with the game's button (Web Share on phones, the clipboard elsewhere), styled per layout. */
export function ShareAction({ text, dict, className, children }: { text: string; dict: Dictionary; className: string; children?: ReactNode }) {
  return (
    <ShareButton text={text} label={dict.result.share} copiedLabel={dict.result.copied} className={className}>
      {children}
    </ShareButton>
  );
}

/** The boss room at the end of the fight: the adventurer raising the sword over the boss's dust, or fallen before it, laughing. */
export function BossTableau({ r, locale, pixel, className }: { r: ResultData; locale: Locale; pixel: number; className?: string }) {
  const uid = svgId(useId(), "tableau");
  const plan = bossFightPlan({ loadout: r.loadout, health: r.requirement, won: r.won, reduced: true });
  const { svg } = bossFightFrame({ plan, t: plan.total, design: r.design, loadout: r.loadout, uid });
  return (
    <PixelSvg width={SCENE.width} height={SCENE.height} pixel={pixel} className={className} label={`${BOSS_DESIGNS[r.design].name[locale]}: ${outcomeText(r.won, dictionary(locale))}`}>
      <BossRoom ambientId={`${uid}-ambient`} />
      {svg}
    </PixelSvg>
  );
}
