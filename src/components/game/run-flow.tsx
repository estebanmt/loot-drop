"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { GAME_CONFIG, type GameMode } from "@/config/game";
import { format, type Dictionary } from "@/i18n";
import { slotLabel, tierLabel } from "@/lib/items/names";
import { api, ApiError } from "@/lib/plays/api";
import { browserStore, getPlayerId, notifyStorage, recordResult, saveCachedRun } from "@/lib/plays/storage";
import type { Tier } from "@/lib/rarity/tiers";
import type { PublicPuzzle, RunView } from "@/lib/runs/views";
import type { SearchResult } from "@/lib/search/search";
import type { Locale } from "@/lib/site";

import { ItemIcon } from "@/components/scene/item-icon";
import type { Slot } from "@/lib/items/names";

import { AnswerInput } from "./answer-input";
import { InventoryBar } from "./inventory-bar";
import { ResultPlain } from "./result-plain";
import { TIER_TEXT } from "./tier-style";
import { Timer } from "./timer";

/** What the last resolved room showed, until the player moves on. */
type Outcome =
  | { kind: "correct"; room: number; slot: Slot; tier: Tier; itemName: string; gameName: string; gs: number }
  | { kind: "wrong" | "timeout" | "late"; room: number };

/**
 * The plain run (PLAN.md step 9; the art comes in steps 10–17): enter a room, its timer starts when the input
 * appears, answer, see the loot or the empty slot, move on; after room 7, the result. The server decides
 * everything (step 8); a reload resumes the run where it was, timer included.
 */
export function RunFlow({
  puzzle,
  date,
  locale,
  dict,
  sendDate,
  homeHref,
  otherModeHref,
}: {
  puzzle: PublicPuzzle;
  /** The puzzle's date (today, or the dev override). */
  date: string;
  locale: Locale;
  dict: Dictionary;
  /** Dev date override: send `date` with the run request. */
  sendDate: boolean;
  homeHref: string;
  otherModeHref: string;
}) {
  const mode: GameMode = puzzle.mode;
  const [run, setRun] = useState<RunView | null>(null);
  const [playerId, setPlayerId] = useState("");
  const [clockOffset, setClockOffset] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [shakeKey, setShakeKey] = useState(0);
  const [error, setError] = useState("");
  const requested = useRef(false);

  /** Stores a fresh run state from the server: clock offset, browser cache, history when finished. */
  const accept = useCallback(
    (next: RunView, sentAt: number) => {
      const receivedAt = Date.now();
      setClockOffset(new Date(next.serverNow).getTime() - (sentAt + receivedAt) / 2);
      setRun(next);
      const store = browserStore();
      saveCachedRun(store, next, date, mode);
      if (next.finished) recordResult(store, next);
      notifyStorage();
    },
    [date, mode],
  );

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    const id = getPlayerId(browserStore());
    setPlayerId(id);
    const sentAt = Date.now();
    api
      .createRun(mode, id, sendDate ? date : undefined)
      .then((r) => {
        if (r.date !== date) {
          // The day changed between loading the page and starting: load the new puzzle.
          window.location.reload();
          return;
        }
        accept(r, sentAt);
        if (r.finished) setShowResult(true);
      })
      .catch(() => setError(dict.common.error));
  }, [mode, date, sendDate, accept, dict.common.error]);

  /** Re-reads the run after an unexpected refusal (another tab moved it on, a stale request). */
  const resync = useCallback(async () => {
    if (!run) return;
    const sentAt = Date.now();
    accept(await api.getRun(run.runId, playerId), sentAt);
  }, [run, playerId, accept]);

  const current = run?.currentRoom ?? null;
  const currentView = current ? run?.rooms[current - 1] : undefined;
  const open = currentView?.status === "open";
  const roomName = current ? puzzle.rooms[current - 1].name[locale] : "";

  const enterRoom = async () => {
    if (!run || !current || busy) return;
    setBusy(true);
    setOutcome(null);
    setNotice("");
    setShakeKey(0);
    try {
      const sentAt = Date.now();
      accept(await api.startRoom(run.runId, playerId, current), sentAt);
    } catch {
      await resync().catch(() => setError(dict.common.error));
    } finally {
      setBusy(false);
    }
  };

  const answer = async (game: SearchResult) => {
    if (!run || !current || !currentView || currentView.status !== "open" || busy) return;
    setBusy(true);
    setNotice("");
    const attempt = puzzle.attemptsPerRoom - (currentView.attemptsLeft ?? puzzle.attemptsPerRoom) + 1;
    const elapsedMs = Math.max(0, Date.now() + clockOffset - new Date(currentView.startedAt!).getTime());
    try {
      const sentAt = Date.now();
      const res = await api.answer({ runId: run.runId, playerId, room: current, gameId: game.id, attempt, elapsedMs: Math.round(elapsedMs) });
      accept(res.run, sentAt);
      if (res.valid) {
        setOutcome({ kind: "correct", room: current, slot: currentView.slot, tier: res.tier, itemName: res.itemName[locale], gameName: res.gameName, gs: res.gs });
      } else if (res.retryAllowed) {
        setNotice(dict.run.retry);
        setShakeKey((k) => k + 1);
      } else {
        setOutcome({ kind: res.timedOut ? "late" : "wrong", room: current });
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === "game_already_guessed") setNotice(dict.run.alreadyGuessed);
      else await resync().catch(() => setError(dict.common.error));
    } finally {
      setBusy(false);
    }
  };

  const expire = useCallback(async () => {
    if (!run || !current) return;
    const room = current;
    try {
      const sentAt = Date.now();
      accept(await api.timeoutRoom(run.runId, playerId, room), sentAt);
      setOutcome({ kind: "timeout", room });
    } catch {
      await resync().catch(() => setError(dict.common.error));
    }
  }, [run, current, playerId, accept, resync, dict.common.error]);

  if (error) return <p className="text-red-400">{error}</p>;
  if (!run) return <p className="text-muted-foreground">{dict.common.loading}</p>;

  if (showResult && run.finished) {
    return (
      <div className="space-y-6">
        <InventoryBar rooms={run.rooms} currentRoom={null} locale={locale} dict={dict} />
        <ResultPlain run={run} locale={locale} dict={dict} otherModeHref={otherModeHref} />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="run" data-room={current ?? "done"}>
      <InventoryBar rooms={run.rooms} currentRoom={current} locale={locale} dict={dict} />

      {outcome && <OutcomePanel outcome={outcome} locale={locale} dict={dict} />}

      {open && current && currentView ? (
        <section className="space-y-4" data-testid="room">
          <RoomBanner room={current} slot={slotLabel(currentView.slot, locale)} name={roomName} dict={dict} />
          <Timer
            key={`${current}-${currentView.endsAt}`}
            endsAtMs={new Date(currentView.endsAt!).getTime()}
            clockOffsetMs={clockOffset}
            totalSeconds={puzzle.timerSeconds}
            onExpire={expire}
            dict={dict}
          />
          <AnswerInput key={`${current}-${shakeKey}`} mode={mode} dict={dict} disabled={busy} shake={shakeKey > 0} onPick={answer} />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span data-testid="notice" className={notice ? "text-red-400" : ""}>
              {notice}
            </span>
            {puzzle.attemptsPerRoom > 1 && <span>{format(dict.run.attemptsLeft, { count: currentView.attemptsLeft ?? 0 })}</span>}
          </div>
        </section>
      ) : run.finished ? (
        <button type="button" onClick={() => setShowResult(true)} className="rounded-md bg-foreground px-4 py-2 text-background" data-testid="to-result">
          {dict.run.toResult}
        </button>
      ) : (
        current && (
          <section className="space-y-3">
            <p className="text-sm text-muted-foreground">{format(dict.run.room, { room: current, total: GAME_CONFIG.rooms })}</p>
            <button
              type="button"
              onClick={enterRoom}
              disabled={busy}
              className="rounded-md bg-foreground px-4 py-2 text-background disabled:opacity-50"
              data-testid="enter-room"
            >
              {current === 1 && !outcome ? dict.run.startRun : format(dict.run.enterRoom, { room: current })}
            </button>
          </section>
        )
      )}

      <p className="text-xs text-muted-foreground">
        <a href={homeHref} className="underline underline-offset-4">
          {dict.run.backHome}
        </a>
      </p>
    </div>
  );
}

function RoomBanner({ room, slot, name, dict }: { room: number; slot: string; name: string; dict: Dictionary }) {
  return (
    <div className="space-y-1 text-center">
      <p className="text-xs text-muted-foreground">
        {format(dict.run.room, { room, total: GAME_CONFIG.rooms })} · {format(dict.run.slot, { slot })}
      </p>
      <h2 className="text-xl font-semibold" data-testid="room-name">
        {name}
      </h2>
    </div>
  );
}

function OutcomePanel({ outcome, locale, dict }: { outcome: Outcome; locale: Locale; dict: Dictionary }) {
  if (outcome.kind === "correct") {
    return (
      <div className="rounded-md border p-3 text-center" data-testid="outcome" data-kind="correct" data-tier={outcome.tier}>
        <p className="text-sm text-muted-foreground">{dict.run.correct}</p>
        <ItemIcon slot={outcome.slot} tier={outcome.tier} glow pixel={5} label={outcome.itemName} className="mx-auto" />
        <p className={`text-lg font-semibold ${TIER_TEXT[outcome.tier]}`}>{outcome.itemName}</p>
        <p className="text-xs text-muted-foreground">
          {tierLabel(outcome.tier, locale)} · +{outcome.gs} GS · {format(dict.run.yourAnswer, { game: outcome.gameName })}
        </p>
      </div>
    );
  }
  const text = outcome.kind === "wrong" ? dict.run.wrong : outcome.kind === "late" ? dict.run.lateAnswer : dict.run.timeout;
  return (
    <div className="rounded-md border border-zinc-700 p-3 text-center text-muted-foreground" data-testid="outcome" data-kind={outcome.kind}>
      {text}
    </div>
  );
}
