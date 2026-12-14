"use client";

import { BossPortrait } from "@/components/scene/boss";
import { TIER_COLORS } from "@/components/scene/colors";
import { ItemIcon } from "@/components/scene/item-icon";
import { slotLabel, tierLabel } from "@/lib/items/names";

import styles from "./result.module.css";
import { anim, animated, AnswerLine, Doll, marginText, NextLinks, outcomeText, ReportButton, RevealLists, ShareAction, stoneClass, useView, type LayoutProps } from "./shared";

/**
 * Layout C, loot receipt (PLAN.md step 18): the run printed as a shop receipt on parchment. One line per room (slot,
 * item, GS) with the category in small print and the answers folded under it, the total against the boss's price,
 * and a rubber stamp with the outcome. On desktop the adventurer stands beside the receipt.
 */

const INK = "#14101f";
const FADED = "#6b5a45";
const WIN_INK = "#2f6b2f";
const LOSS_INK = "#a3202f";

const pad2 = (n: number) => String(n).padStart(2, "0");

export function ReceiptLayout(props: LayoutProps) {
  const { r, locale, reduced } = props;
  const { dict, copy, share, wide, bossName } = useView(props);
  const ink = r.won ? WIN_INK : LOSS_INK;
  const [y, m, d] = r.date.split("-");
  const squares = share.split("\n")[1];

  const paper = (
    <div className={`relative w-full max-w-[400px] ${styles.paper} ${anim("print", 0, reduced, 1400).className}`} style={anim("print", 0, reduced, 1400).style} data-testid="receipt-paper">
      <div className="space-y-3 px-4 font-mono text-[13px]" style={{ color: INK }}>
        <header className="space-y-1 text-center">
          <p className="font-pixel-art text-base">Loot Drop</p>
          <p className="text-xs" style={{ color: FADED }}>
            {copy.receipt} · #{r.puzzleNumber} · {dict.common[r.mode]}
          </p>
          <p className="text-xs" style={{ color: FADED }}>
            {d}-{m}-{y}
          </p>
          {!wide && (
            <div className="flex items-end justify-center gap-4 pt-1">
              <Doll r={r} locale={locale} pixel={3} aura={false} />
              <span className="pb-6 font-pixel-art text-[10px]" style={{ color: FADED }}>
                vs
              </span>
              <span className="relative">
                <BossPortrait design={r.design} look={r.won ? "idle" : "laugh"} pixel={2} label={bossName} className={r.won ? "opacity-50" : ""} />
                {r.won && (
                  <span className="absolute inset-0 grid place-items-center font-pixel-art text-3xl" style={{ color: LOSS_INK }} aria-hidden>
                    ✕
                  </span>
                )}
              </span>
            </div>
          )}
        </header>
        <div className={styles.dashed} />
        <ol className="space-y-2.5">
          {r.rooms.map((room) => (
            <li key={room.room} className="space-y-0.5" data-testid={`receipt-line-${room.room}`}>
              <div className="flex items-end gap-1.5">
                <span style={{ color: FADED }}>{pad2(room.room)}</span>
                <ItemIcon slot={room.slot} tier={room.tier} pixel={2} label={slotLabel(room.slot, locale)} className="shrink-0 self-center" />
                <span>{slotLabel(room.slot, locale)}</span>
                <span className={styles.leader} />
                <b className="tabular-nums">{room.gs}</b>
              </div>
              <p className="pl-[3.25rem] text-xs leading-snug font-semibold" style={{ color: room.tier ? TIER_COLORS[room.tier].dark : FADED }}>
                {room.tier && room.itemName ? `${room.itemName[locale]} (${tierLabel(room.tier, locale)})` : `— ${copy.empty} —`}
              </p>
              <p className="pl-[3.25rem] text-[11px] leading-snug italic" style={{ color: FADED }}>
                {room.category[locale]}
              </p>
              {room.status !== "correct" && (
                <p className="pl-[3.25rem] text-[11px] leading-snug">
                  <AnswerLine room={room} dict={dict} onLight />
                </p>
              )}
              <details className="group pl-[3.25rem]">
                <summary className="cursor-pointer list-none text-[11px] underline underline-offset-2 [&::-webkit-details-marker]:hidden" style={{ color: FADED }}>
                  <span className="group-open:hidden">▸ {copy.showAnswers}</span>
                  <span className="hidden group-open:inline">▾ {copy.hideAnswers}</span>
                </summary>
                <div className="mt-1 space-y-1 font-sans">
                  <RevealLists room={room} locale={locale} dict={dict} onLight />
                  <ReportButton room={room} dict={dict} onLight />
                </div>
              </details>
            </li>
          ))}
        </ol>
        <div className={styles.dashed} />
        <div className="relative space-y-1">
          <div className="flex items-end gap-1.5 text-base font-bold" data-testid="result-gs">
            <span>{copy.total} GS</span>
            <span className={styles.leader} />
            <span className="tabular-nums">{r.gs}</span>
          </div>
          <div className="flex items-end gap-1.5" style={{ color: FADED }}>
            <span>{copy.bossNeeds}</span>
            <span className={styles.leader} />
            <span className="tabular-nums">{r.requirement}</span>
          </div>
          <p className="text-right text-xs" style={{ color: FADED }}>
            {marginText(r, dict)}
          </p>
        </div>
        <div className="border-t-4 border-double" style={{ borderColor: INK }} />
        <div className="flex justify-center py-1">
          <p
            className={`rounded-sm border-4 border-double px-3 py-1.5 text-center font-pixel-art text-[13px] leading-snug ${anim("stamp", 1500, reduced).className}`}
            style={{ ...anim("stamp", 1500, reduced).style, color: ink, borderColor: ink, rotate: reduced ? "-9deg" : undefined }}
            data-testid="result-outcome"
            data-won={r.won}
          >
            {outcomeText(r.won, dict)}
          </p>
        </div>
        <div className="space-y-2 text-center">
          <p className="text-2xl tracking-[0.15em]" aria-label={copy.shareText}>
            {squares}
          </p>
          <pre className="sr-only" data-testid="share-text">
            {share}
          </pre>
          <ShareAction text={share} dict={dict} className="w-full rounded-sm bg-[#14101f] px-4 py-2.5 font-pixel-art text-xs text-[#fff4d6] hover:brightness-150" />
        </div>
        <NextLinks r={r} locale={locale} className="text-xs" linkClassName="underline underline-offset-4" />
        <p className="text-center text-[11px]" style={{ color: FADED }}>
          *** {copy.thanks} ***
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-full bg-[#14101f] px-3 py-4 text-white" data-testid="result-layout-receipt">
      {wide ? (
        <div className="mx-auto flex max-w-4xl items-start justify-center gap-8">
          <div {...animated(`sticky top-4 flex flex-col items-center gap-3 rounded-md p-4 ${stoneClass}`, "fade", 0, reduced)}>
            <Doll r={r} locale={locale} pixel={7} />
            <div className="flex items-center gap-2">
              <span className="relative">
                <BossPortrait design={r.design} look={r.won ? "idle" : "laugh"} pixel={2} label={bossName} className={r.won ? "opacity-40 grayscale" : ""} />
                {r.won && (
                  <span className="absolute inset-0 grid place-items-center font-pixel-art text-3xl text-[#e0b04a]" aria-hidden>
                    ✕
                  </span>
                )}
              </span>
              <span className="text-xs text-white/70">{bossName}</span>
            </div>
          </div>
          {paper}
        </div>
      ) : (
        <div className="flex justify-center">{paper}</div>
      )}
    </div>
  );
}
