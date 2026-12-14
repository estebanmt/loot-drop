"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { GAME_CONFIG, type GameMode } from "@/config/game";
import { format } from "@/i18n/format";
import type { Dictionary } from "@/i18n";
import { api, ApiError } from "@/lib/plays/api";
import { browserStore, getPlayerId, notifyStorage, recordResult, saveCachedRun } from "@/lib/plays/storage";
import type { PublicPuzzle, RunView } from "@/lib/runs/views";
import type { Locale } from "@/lib/site";
import { useReducedMotion } from "@/lib/viewport/use-reduced-motion";

import { InventoryBar } from "./inventory-bar";
import { primaryAction } from "./notice-screen";
import { PuzzleUnavailable } from "./puzzle-unavailable";
import { resultModel, type ResultModel } from "./result-model";
import { ResultScreen } from "./result-screen";
import { RoomScreen } from "./room-screen";

/**
 * A run (PLAN.md steps 9 and 13): a short lobby (start, or continue after a reload), the room screen through the
 * 7 rooms, then the result screen (step 19, DECISIONS L6). The server decides everything (step 8); a reload resumes where the run was, inside an
 * open room with its timer still running.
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
  const [playing, setPlaying] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [error, setError] = useState("");
  const [dayOver, setDayOver] = useState(false);
  const [result, setResult] = useState<ResultModel | null>(null);
  const [resultError, setResultError] = useState(false);
  /** Bumped by "Reintentar" after a failed result request. */
  const [resultTry, setResultTry] = useState(0);
  const requested = useRef(false);
  const reduced = useReducedMotion();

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
        else if (r.currentRoom && r.rooms[r.currentRoom - 1].status === "open") setPlaying(true);
      })
      .catch((e: unknown) => {
        // The day ended between rendering the page and asking for its run.
        if (e instanceof ApiError && e.code === "date_not_allowed") setDayOver(true);
        else setError(dict.errors.loadFailed);
      });
  }, [mode, date, sendDate, accept, dict.errors.loadFailed]);

  /** Re-reads the run after an unexpected refusal (another tab moved it on, a stale request). */
  const resync = useCallback(async () => {
    if (!run) return null;
    const sentAt = Date.now();
    const fresh = await api.getRun(run.runId, playerId);
    accept(fresh, sentAt);
    return fresh;
  }, [run, playerId, accept]);

  // The result (with each room's reveal) is fetched as soon as the run is over, while the boss fight plays.
  const finishedRunId = run?.finished ? run.runId : null;
  useEffect(() => {
    if (!finishedRunId || !playerId) return;
    let cancelled = false;
    api
      .getResult(finishedRunId, playerId)
      .then((r) => !cancelled && setResult(resultModel(r)))
      .catch(() => !cancelled && setResultError(true));
    return () => {
      cancelled = true;
    };
  }, [finishedRunId, playerId, resultTry]);

  const report = useCallback(
    async (room: number, gameId: number) => {
      if (!run) return;
      await api.report({ runId: run.runId, playerId, room, gameId });
    },
    [run, playerId],
  );

  if (dayOver) return <PuzzleUnavailable state={{ reason: "over", mode }} dict={dict} homeHref={homeHref} as="div" />;
  if (error) return <LoadFailed text={error} dict={dict} onRetry={() => window.location.reload()} />;
  if (!run) return <p className="text-muted-foreground">{dict.common.loading}</p>;

  if (showResult && run.finished) {
    if (resultError) {
      return (
        <LoadFailed
          text={dict.errors.resultFailed}
          dict={dict}
          onRetry={() => {
            setResultError(false);
            setResultTry((n) => n + 1);
          }}
        />
      );
    }
    if (!result) return <p className="text-muted-foreground" data-testid="result-loading">{dict.common.loading}</p>;
    return <ResultScreen r={result} locale={locale} dict={dict} reduced={reduced} otherModeHref={otherModeHref} onReport={report} />;
  }

  if (playing) {
    return (
      <RoomScreen
        puzzle={puzzle}
        run={run}
        playerId={playerId}
        clockOffset={clockOffset}
        locale={locale}
        dict={dict}
        homeHref={homeHref}
        accept={accept}
        resync={resync}
        onFinished={() => {
          setPlaying(false);
          setShowResult(true);
        }}
        onDayOver={() => {
          setPlaying(false);
          setDayOver(true);
        }}
      />
    );
  }

  const current = run.currentRoom;
  return (
    <div className="max-w-xl space-y-6" data-testid="lobby">
      <InventoryBar rooms={run.rooms} currentRoom={current} locale={locale} dict={dict} />
      {run.finished ? (
        <button type="button" onClick={() => setShowResult(true)} className="rounded-md bg-foreground px-4 py-2 text-background" data-testid="to-result">
          {dict.run.toResult}
        </button>
      ) : (
        current && (
          <section className="space-y-3">
            <p className="text-sm text-muted-foreground">{format(dict.run.room, { room: current, total: GAME_CONFIG.rooms })}</p>
            <button
              type="button"
              onClick={() => setPlaying(true)}
              className="rounded-md bg-foreground px-4 py-2 text-background"
              data-testid="enter-room"
            >
              {current === 1 ? dict.run.startRun : format(dict.run.enterRoom, { room: current })}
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

/** A request the page needs failed (a dropped connection, the server): say so, with a way to try again. */
function LoadFailed({ text, dict, onRetry }: { text: string; dict: Dictionary; onRetry: () => void }) {
  return (
    <div className="max-w-xl space-y-3" role="alert" data-testid="load-failed">
      <p className="text-red-300">{text}</p>
      <button type="button" onClick={onRetry} className={primaryAction}>
        {dict.errors.retry}
      </button>
    </div>
  );
}
