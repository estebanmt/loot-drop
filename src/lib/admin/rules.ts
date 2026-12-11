import { GAME_CONFIG, type GameMode } from "@/config/game";
import { E2E_DATE } from "@/lib/puzzles/day";
import { cooldownFor, subjectKeyOf, valueKeysOf, type NeighbourPuzzle } from "@/lib/puzzles/generator";
import { subjectOf } from "@/lib/puzzles/sample";
import type { PuzzleStatus } from "@/lib/puzzles/lock";
import { topCandidate } from "@/lib/puzzles/upcoming";
import { tierForPopularity, type Tier, type TierCutoffs } from "@/lib/rarity/tiers";

/**
 * What the admin page may do (PLAN.md step 23), as pure rules: which puzzles each action may touch, room-name
 * validation and answer-report approval. `service.ts` applies them inside its transactions; the database triggers
 * (D30, migration 0008) back them up.
 */

/** A refused admin action; the message is shown on the page. */
export class AdminError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "AdminError";
  }
}

export interface AdminPuzzle {
  id: number;
  date: string;
  mode: GameMode;
  status: PuzzleStatus;
  source: string;
  score: number | null;
  hasRuns: boolean;
}

export type PuzzleAction = "approve" | "unapprove" | "reroll" | "rename" | "discard";

/**
 * Why `action` can't touch `puzzle` on `today`, or null when it can:
 * - nothing before today (past days, and the browser tests' 2000-01-01, D18);
 * - approve: a candidate (the day's other approved puzzle, if any, goes back to the candidates, `approvalPlan`);
 * - unapprove: an approved puzzle that isn't locked yet;
 * - reroll: a candidate or an approved puzzle; locked categories never change (D30);
 * - rename: any puzzle, locked ones too (D30 keeps names editable for typo fixes);
 * - discard: a locked sample puzzle nobody has played, for a day after today.
 */
export function refusal(action: PuzzleAction, puzzle: AdminPuzzle, today: string): string | null {
  if (puzzle.date === E2E_DATE) return `${E2E_DATE} is the browser tests' date: the admin page leaves it alone.`;
  if (puzzle.date < today) return `${puzzle.date} is over: the admin page only changes today and later days.`;
  switch (action) {
    case "approve":
      return puzzle.status === "candidate" ? null : `Puzzle ${puzzle.id} is already ${puzzle.status}.`;
    case "unapprove":
      return puzzle.status === "approved" ? null : `Only an approved puzzle that isn't locked can go back to the candidates.`;
    case "reroll":
      return puzzle.status === "locked" ? `Puzzle ${puzzle.id} is locked: its categories never change (D30).` : null;
    case "rename":
      return null;
    case "discard":
      if (puzzle.status !== "locked" || puzzle.source !== "sample") return "Only a locked sample puzzle can be discarded.";
      if (puzzle.hasRuns) return `Puzzle ${puzzle.id} has runs: a played puzzle is never discarded.`;
      if (puzzle.date <= today) return "Today's puzzle is being played: only later days' samples can be discarded.";
      return null;
  }
}

/** Throws the refusal as an `AdminError`. */
export function assertAllowed(action: PuzzleAction, puzzle: AdminPuzzle, today: string): void {
  const reason = refusal(action, puzzle, today);
  if (reason) throw new AdminError(`cannot_${action}`, reason);
}

/**
 * Approving `target` among its day's puzzles (same date and mode): a locked puzzle blocks the day (discard it
 * first if it's an unplayed sample); an approved one goes back to the candidates.
 */
export function approvalPlan(target: AdminPuzzle, day: readonly AdminPuzzle[], today: string): { unapprove: number | null } {
  assertAllowed("approve", target, today);
  const locked = day.find((p) => p.status === "locked");
  if (locked) {
    const discard = refusal("discard", locked, today) === null ? " Discard it first to choose a candidate." : "";
    throw new AdminError("day_locked", `${target.date} already has a locked puzzle (${locked.id}).${discard}`);
  }
  return { unapprove: day.find((p) => p.status === "approved" && p.id !== target.id)?.id ?? null };
}

/**
 * The puzzle a day stands for in the cooldown of the days after it (D54): its chosen puzzle (approved or locked),
 * else its top candidate, the one the cron would auto-approve. Null for a day without puzzles.
 */
export function effectivePuzzle<P extends Pick<AdminPuzzle, "id" | "status" | "score">>(day: readonly P[]): P | null {
  return day.find((p) => p.status === "approved" || p.status === "locked") ?? topCandidate(day) ?? null;
}

/**
 * Whether the days after a day must be regenerated: their candidates were drawn against the day's effective
 * puzzle, so they're stale once its categories change (approving a candidate other than the top one, sending one
 * back, a discarded sample, a rerolled room).
 */
export function effectiveChanged(before: readonly string[] | null, after: readonly string[] | null): boolean {
  return JSON.stringify(before ?? []) !== JSON.stringify(after ?? []);
}

/**
 * Per room, the nearby days whose puzzle the room clashes with under the cooldown (D54): same category, a shared
 * facet value or a kind that can't run two days in a row. From the keys alone, so the games-overlap rule isn't
 * checked here (the generator and rerolls check it). For warnings on the page: a chosen puzzle of a later day
 * isn't regenerated when an earlier day changes.
 */
export function cooldownClashes(
  categoryKeys: readonly string[],
  date: string,
  mode: GameMode,
  neighbours: readonly NeighbourPuzzle[],
): string[][] {
  return categoryKeys.map((key) =>
    neighbours
      .filter((n) => {
        const c = cooldownFor(date, mode, [n]);
        return (
          c.categories.has(subjectKeyOf(key)) ||
          valueKeysOf(key).some((v) => c.values.has(subjectOf(v)) || c.kinds.has(v.slice(0, v.indexOf(":"))))
        );
      })
      .map((n) => n.date),
  );
}

// ─── Room names ──────────────────────────────────────────────────────────────

/**
 * A room name typed on the admin page, normalised (NFC, trimmed, inner spaces collapsed), or why it's refused:
 * too short or long, no letter, invisible or control characters, or the same as another room of the puzzle in
 * that language (the run rules never repeat a name, D31).
 */
export function validateRoomName(raw: unknown, otherNames: readonly string[]): { name: string } | { error: string } {
  if (typeof raw !== "string") return { error: "The name is missing." };
  const name = raw.normalize("NFC").replace(/\s+/gu, " ").trim();
  const { minLength, maxLength } = GAME_CONFIG.admin.roomName;
  const length = [...name].length;
  if (length < minLength) return { error: `A name has at least ${minLength} characters.` };
  if (length > maxLength) return { error: `A name has at most ${maxLength} characters (this one has ${length}).` };
  if (/[\p{Cc}\p{Cf}\p{Co}\p{Cn}]/u.test(name)) return { error: "The name has invisible or control characters." };
  if (!/\p{L}/u.test(name)) return { error: "A name needs at least one letter." };
  const lower = name.toLocaleLowerCase("es-CL");
  if (otherNames.some((other) => other.toLocaleLowerCase("es-CL") === lower)) return { error: "Another room of this puzzle already has this name." };
  return { name };
}

// ─── Answer reports ──────────────────────────────────────────────────────────

export type ReportDecision =
  | { action: "accept"; tier: Tier; popularity: number }
  /** The game is already valid in the room (frozen, or accepted from another report): only the reports change. */
  | { action: "already_valid" };

/**
 * Approving a report of `game` in a room (spec §7, D46): the game becomes valid in that room, with the tier its
 * current popularity reaches on the room's stored cutoffs (D13). Only for locked puzzles of real days (never before
 * launch, D18), and never for a game released after the puzzle's date (D17).
 */
export function reportDecision(input: {
  puzzle: { id: number; status: PuzzleStatus; date: string };
  room: { validGameIds: readonly number[]; cutoffs: TierCutoffs | null; accepted: readonly number[] };
  game: { id: number; name: string; firstReleaseDate: string } | undefined;
  popularity: number | undefined;
}): ReportDecision {
  const { puzzle, room, game } = input;
  if (puzzle.date < GAME_CONFIG.day.launchDate) {
    throw new AdminError("before_launch", `${puzzle.date} is before launch: its reports are test data (D18).`);
  }
  if (puzzle.status !== "locked" || !room.cutoffs) {
    throw new AdminError("not_locked", `Puzzle ${puzzle.id} isn't locked, so it has no tier cutoffs yet.`);
  }
  if (!game) throw new AdminError("unknown_game", "That game is no longer in the catalogue.");
  if (game.firstReleaseDate > puzzle.date) {
    throw new AdminError("unreleased", `${game.name} came out on ${game.firstReleaseDate}, after ${puzzle.date}: never valid (D17).`);
  }
  if (room.validGameIds.includes(game.id) || room.accepted.includes(game.id)) return { action: "already_valid" };
  const popularity = Math.max(0, input.popularity ?? 0);
  return { action: "accept", tier: tierForPopularity(popularity, room.cutoffs), popularity };
}
