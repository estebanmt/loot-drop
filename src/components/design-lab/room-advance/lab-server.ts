import { GAME_CONFIG, modeConfig, type GameMode } from "@/config/game";
import type { PlayClient } from "@/components/game/room-screen";
import { itemName, slotForRoom } from "@/lib/items/names";
import type { AnswerResponse } from "@/lib/plays/api";
import type { Tier } from "@/lib/rarity/tiers";
import { publicPuzzle, type PublicPuzzle, type RoomView, type RunView } from "@/lib/runs/views";
import { bossOutcome } from "@/lib/scoring/boss";
import { gsForTier } from "@/lib/scoring/gs";

/**
 * A pretend server for the room-advance lab (step 29): the real room screen plays against it, so the lab shows the
 * game's own sequence without touching the database. It answers like the real one (`RunView`, the answer's reply),
 * after a short pretend round trip; the lab picks what the next answer gives.
 */

export type LabOutcome = Tier | "wrong" | "timeout";

const DATE = "2000-01-01";
const ROUND_TRIP_MS = 150;

const CATEGORIES: Record<"es-CL" | "en", string>[] = [
  { "es-CL": "Metroidvanias", en: "Metroidvanias" },
  { "es-CL": "JRPG de los 90", en: "1990s JRPGs" },
  { "es-CL": "Plataformas 2D", en: "2D platformers" },
  { "es-CL": "Roguelikes", en: "Roguelikes" },
  { "es-CL": "Juegos de PlayStation 2", en: "PlayStation 2 games" },
  { "es-CL": "Puzzles en primera persona", en: "First-person puzzle games" },
  { "es-CL": "Juegos sin diálogo", en: "Games without dialogue" },
];
const GAMES = ["Hollow Knight", "Chrono Trigger", "Celeste", "Hades", "Okami", "Portal 2", "Journey"];
/** What the rooms before the lab's starting room gave. */
const EARLIER: LabOutcome[] = ["rare", "common", "epic", "wrong", "uncommon", "rare"];

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function labPuzzle(mode: GameMode = "normal"): PublicPuzzle {
  return publicPuzzle({ date: DATE, mode });
}

export class LabServer {
  readonly puzzle: PublicPuzzle;
  /** What the next answer gives (set by the lab's buttons, or its picker in the full-page view). */
  private next: LabOutcome = "legendary";
  private rooms: RoomView[];
  private current: number | null;
  private boss: RunView["boss"];

  constructor(
    readonly mode: GameMode,
    startRoom: number,
  ) {
    this.puzzle = labPuzzle(mode);
    this.rooms = Array.from({ length: GAME_CONFIG.rooms }, (_, i) => ({ room: i + 1, slot: slotForRoom(i + 1), status: "pending" as const, gs: 0 }));
    for (let room = 1; room < startRoom; room++) this.resolve(room, EARLIER[room - 1]);
    this.current = startRoom;
    this.open(startRoom);
  }

  setNext(outcome: LabOutcome) {
    this.next = outcome;
  }

  view(): RunView {
    const totalGs = this.rooms.reduce((sum, r) => sum + r.gs, 0);
    return {
      runId: "lab",
      date: DATE,
      mode: this.mode,
      look: "adventurer",
      puzzleNumber: 1,
      currentRoom: this.current,
      totalGs,
      finished: this.current === null,
      boss: this.boss,
      rooms: this.rooms.map((r) => ({ ...r })),
      serverNow: new Date().toISOString(),
    };
  }

  private open(room: number) {
    const now = Date.now();
    const config = modeConfig(this.mode);
    this.rooms[room - 1] = {
      ...this.rooms[room - 1],
      status: "open",
      name: CATEGORIES[room - 1],
      startedAt: new Date(now).toISOString(),
      endsAt: new Date(now + config.roomTimerSeconds * 1000).toISOString(),
      attemptsLeft: config.attemptsPerRoom,
    };
  }

  private resolve(room: number, outcome: LabOutcome) {
    const r = this.rooms[room - 1];
    const base = { ...r, name: CATEGORIES[room - 1], startedAt: undefined, endsAt: undefined, attemptsLeft: undefined };
    if (outcome === "wrong" || outcome === "timeout") {
      this.rooms[room - 1] = { ...base, status: outcome, gs: 0 };
    } else {
      const game = GAMES[room - 1];
      this.rooms[room - 1] = {
        ...base,
        status: "correct",
        tier: outcome,
        gs: gsForTier(outcome),
        gameId: room,
        gameName: game,
        itemName: { "es-CL": itemName(outcome, r.slot, game, "es-CL"), en: itemName(outcome, r.slot, game, "en") },
      };
    }
    this.current = room < GAME_CONFIG.rooms ? room + 1 : null;
    if (this.current === null) {
      const gs = this.rooms.reduce((sum, x) => sum + x.gs, 0);
      this.boss = bossOutcome(gs, this.mode, DATE);
    }
  }

  readonly client: PlayClient = {
    startRoom: async (_runId, _playerId, room) => {
      await delay(ROUND_TRIP_MS);
      if (this.current === room && this.rooms[room - 1].status === "pending") this.open(room);
      return this.view();
    },
    timeoutRoom: async (_runId, _playerId, room) => {
      await delay(ROUND_TRIP_MS);
      if (this.rooms[room - 1].status === "open") this.resolve(room, "timeout");
      return this.view();
    },
    answer: async ({ room }) => {
      await delay(ROUND_TRIP_MS);
      const outcome = this.next === "timeout" ? "wrong" : this.next;
      this.resolve(room, outcome);
      const run = this.view();
      if (outcome === "wrong") return { valid: false, retryAllowed: false, timedOut: false, run } satisfies AnswerResponse;
      const r = run.rooms[room - 1];
      return { valid: true, tier: outcome, gs: r.gs, itemName: r.itemName!, gameName: r.gameName!, run } satisfies AnswerResponse;
    },
  };

  async getRun(): Promise<RunView> {
    await delay(ROUND_TRIP_MS);
    return this.view();
  }
}
