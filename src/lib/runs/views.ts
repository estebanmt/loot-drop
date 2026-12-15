import { toLookId, type LookId } from "@/lib/character/looks";
import { GAME_CONFIG, modeConfig, type GameMode } from "@/config/game";
import { itemName, slotForRoom, type Slot } from "@/lib/items/names";
import { puzzleNumber } from "@/lib/puzzles/day";
import type { Tier } from "@/lib/rarity/tiers";
import type { BossOutcome } from "@/lib/scoring/boss";
import type { Locale } from "@/lib/site";

import { currentRoom, type RoomResult, type RoomState } from "./rules";

/**
 * What the browser may see. Built from explicit fields only, so a room's valid games, popularity snapshot
 * and cutoffs never reach a response (PLAN.md step 8: answers are never sent to the browser). A room's category
 * name only comes with the run once that room has started, so the network never shows a category before its
 * timer runs (D36).
 */

export interface PublicPuzzle {
  date: string;
  mode: GameMode;
  number: number;
  timerSeconds: number;
  attemptsPerRoom: number;
  /** Room numbers and slots only: names arrive in the run view as each room starts (D36). */
  rooms: { room: number; slot: Slot }[];
}

export function publicPuzzle(puzzle: { date: string; mode: GameMode }): PublicPuzzle {
  const config = modeConfig(puzzle.mode);
  return {
    date: puzzle.date,
    mode: puzzle.mode,
    number: puzzleNumber(puzzle.date),
    timerSeconds: config.roomTimerSeconds,
    attemptsPerRoom: config.attemptsPerRoom,
    rooms: Array.from({ length: GAME_CONFIG.rooms }, (_, i) => ({ room: i + 1, slot: slotForRoom(i + 1) })),
  };
}

export type RoomStatus = "pending" | "open" | RoomResult;

export interface RoomView {
  room: number;
  slot: Slot;
  status: RoomStatus;
  /** The category, once the room has started (open or resolved); never for pending rooms (D36). */
  name?: Record<Locale, string>;
  /** Open rooms: when the input became active and when the timer shows 0 (the server adds a small grace). */
  startedAt?: string;
  endsAt?: string;
  attemptsLeft?: number;
  /** Correct rooms: the player's own answer and its loot. */
  gameId?: number;
  gameName?: string;
  tier?: Tier;
  itemName?: Record<Locale, string>;
  gs: number;
}

export interface RunView {
  runId: string;
  date: string;
  mode: GameMode;
  /** The character the run is played with (step 28); fixed once room 1 starts. */
  look: LookId;
  puzzleNumber: number;
  /** The room being played, or null when the run is over. */
  currentRoom: number | null;
  totalGs: number;
  finished: boolean;
  boss?: BossOutcome;
  rooms: RoomView[];
  /** The server's clock when the view was built, so the browser can correct its own clock for the timer. */
  serverNow: string;
}

/** `POST /api/answer`'s reply: the loot of a valid answer, or only whether a retry is left (no hint of what was valid). */
export type AnswerView =
  | { valid: true; tier: Tier; gs: number; itemName: Record<Locale, string>; gameName: string; run: RunView }
  | { valid: false; retryAllowed: boolean; timedOut: boolean; run: RunView };

export function answerView(
  outcome: { kind: "correct"; tier: Tier; gs: number; room: number; gameName: string } | { kind: "retry" | "wrong" | "timeout" },
  run: RunView,
): AnswerView {
  if (outcome.kind !== "correct") return { valid: false, retryAllowed: outcome.kind === "retry", timedOut: outcome.kind === "timeout", run };
  const slot = slotForRoom(outcome.room);
  return {
    valid: true,
    tier: outcome.tier,
    gs: outcome.gs,
    gameName: outcome.gameName,
    itemName: { "es-CL": itemName(outcome.tier, slot, outcome.gameName, "es-CL"), en: itemName(outcome.tier, slot, outcome.gameName, "en") },
    run,
  };
}

export interface StoredRoom extends RoomState {
  tier: Tier | null;
  gs: number;
}

export interface PuzzleRoomNames {
  room: number;
  nameEsCl: string;
  nameEn: string;
}

export function runView(input: {
  runId: string;
  date: string;
  mode: GameMode;
  /** `runs.look` as stored: an id this code doesn't know (or none) is the regular adventurer. */
  look?: string | null;
  rooms: readonly StoredRoom[];
  gameNames: ReadonlyMap<number, string>;
  /** Category names of the puzzle's rooms; only started rooms' names are put in the view. */
  roomNames: readonly PuzzleRoomNames[];
  boss?: BossOutcome;
  nowMs?: number;
}): RunView {
  const { mode, rooms } = input;
  const config = modeConfig(mode);
  const views: RoomView[] = [];
  for (let room = 1; room <= GAME_CONFIG.rooms; room++) {
    const slot = slotForRoom(room);
    const state = rooms.find((r) => r.room === room);
    const names = state && input.roomNames.find((n) => n.room === room);
    const name = names ? { name: { "es-CL": names.nameEsCl, en: names.nameEn } } : {};
    if (!state) {
      views.push({ room, slot, status: "pending", gs: 0 });
    } else if (state.result === null) {
      views.push({
        room,
        slot,
        status: "open",
        ...name,
        startedAt: new Date(state.startedAtMs).toISOString(),
        endsAt: new Date(state.startedAtMs + config.roomTimerSeconds * 1000).toISOString(),
        attemptsLeft: config.attemptsPerRoom - state.wrongGuesses,
        gs: 0,
      });
    } else if (state.result === "correct" && state.gameId !== null && state.tier) {
      const gameName = input.gameNames.get(state.gameId) ?? "";
      views.push({
        room,
        slot,
        status: "correct",
        ...name,
        gameId: state.gameId,
        gameName,
        tier: state.tier,
        itemName: { "es-CL": itemName(state.tier, slot, gameName, "es-CL"), en: itemName(state.tier, slot, gameName, "en") },
        gs: state.gs,
      });
    } else {
      views.push({ room, slot, status: state.result, ...name, gs: 0 });
    }
  }
  const current = currentRoom(rooms);
  return {
    runId: input.runId,
    date: input.date,
    mode,
    look: toLookId(input.look),
    puzzleNumber: puzzleNumber(input.date),
    currentRoom: current,
    totalGs: views.reduce((sum, r) => sum + r.gs, 0),
    finished: current === null,
    ...(input.boss ? { boss: input.boss } : {}),
    rooms: views,
    serverNow: new Date(input.nowMs ?? Date.now()).toISOString(),
  };
}
