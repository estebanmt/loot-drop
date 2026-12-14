"use client";

import { useState } from "react";

import { format } from "@/i18n/format";
import type { Dictionary } from "@/i18n";
import type { ResultMiss } from "@/lib/runs/result";

export type ReportFn = (room: number, gameId: number) => Promise<void>;

/**
 * "Creo que era correcta" under a wrong guess (spec §7): sends a report the admin page reviews (step 23). Once sent,
 * or if this run already reported the guess, it says so and can't be sent again. With two wrong guesses (Normal),
 * each gets its own button, named.
 */
export function ReportAnswer({
  room,
  miss,
  named,
  dict,
  onReport,
  onLight = false,
}: {
  room: number;
  miss: ResultMiss;
  /** Say which game: the room has more than one wrong guess. */
  named: boolean;
  dict: Dictionary;
  onReport: ReportFn;
  onLight?: boolean;
}) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">(miss.reported ? "sent" : "idle");
  const send = async () => {
    setState("sending");
    try {
      await onReport(room, miss.gameId);
      setState("sent");
    } catch {
      setState("failed");
    }
  };
  const label =
    state === "sent"
      ? dict.result.reported
      : state === "sending"
        ? dict.result.reporting
        : state === "failed"
          ? dict.result.reportFailed
          : named
            ? format(dict.result.reportGame, { game: miss.name })
            : dict.result.report;
  return (
    <button
      type="button"
      disabled={state === "sending" || state === "sent"}
      onClick={send}
      className={`text-left text-[11px] underline underline-offset-2 disabled:no-underline ${onLight ? "text-[#6b5a45]" : "text-white/60 hover:text-white disabled:hover:text-white/60"} ${state === "failed" ? "text-red-300" : ""}`}
      data-testid="report-answer"
      data-room={room}
      data-game-id={miss.gameId}
      data-state={state}
    >
      {state !== "sent" && <span aria-hidden>⚑ </span>}
      {label}
    </button>
  );
}
