import { GAME_MODES, type GameMode } from "@/config/game";
import { toLookId } from "@/lib/character/looks";
import type { RunView } from "@/lib/runs/views";
import { computeStats, type HistoryEntry, type ModeStats } from "@/lib/stats/stats";

/**
 * Browser storage (spec §7, §9): the anonymous player id, a cache of each day's run so the home page can show
 * today's result instantly, and each mode's history for the stats. The server stays the source of truth for
 * runs. Every function takes the storage to use, so tests can pass a fake; the `browser*` wrappers use
 * `localStorage` and survive it being unavailable (private mode, blocked storage).
 */

export type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const PLAYER_KEY = "loot-drop:player-id";
/** The run cache's key for a day and mode. */
export const runKey = (date: string, mode: GameMode) => `loot-drop:run:${date}:${mode}`;
const historyKey = (mode: GameMode) => `loot-drop:history:${mode}`;

/** Fired on `window` when a run or the history changes, so other widgets (home, stats) can refresh. */
export const STORAGE_EVENT = "loot-drop:storage";

/** `crypto.randomUUID` only exists in secure contexts (not on a LAN IP during development). Adapted from game-grid. */
export function randomUuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The player's id, created on first use. */
export function getPlayerId(store: KeyValueStore): string {
  const existing = store.getItem(PLAYER_KEY);
  if (existing && UUID.test(existing)) return existing;
  const id = randomUuid();
  store.setItem(PLAYER_KEY, id);
  return id;
}

function readJson<T>(store: KeyValueStore, key: string, valid: (value: unknown) => value is T): T | null {
  try {
    const raw = store.getItem(key);
    const value: unknown = raw ? JSON.parse(raw) : null;
    return valid(value) ? value : null;
  } catch {
    return null;
  }
}

const isRunView = (value: unknown): value is RunView =>
  !!value && typeof value === "object" && typeof (value as RunView).runId === "string" && Array.isArray((value as RunView).rooms);

/** Today's cached run; one cached before step 28 has no character and reads as the regular adventurer. */
export function loadCachedRun(store: KeyValueStore, date: string, mode: GameMode): RunView | null {
  const run = readJson(store, runKey(date, mode), isRunView);
  return run && { ...run, look: toLookId(run.look) };
}

export function saveCachedRun(store: KeyValueStore, run: RunView | null, date: string, mode: GameMode) {
  if (run) store.setItem(runKey(date, mode), JSON.stringify(run));
  else store.removeItem(runKey(date, mode));
}

const isHistory = (value: unknown): value is HistoryEntry[] => Array.isArray(value);

export const loadHistory = (store: KeyValueStore, mode: GameMode): HistoryEntry[] =>
  readJson(store, historyKey(mode), isHistory) ?? [];

/** Adds a finished run to its mode's history; one entry per day (a repeat replaces it, e.g. after a dev reset). */
export function recordResult(store: KeyValueStore, run: RunView): HistoryEntry[] {
  const entry: HistoryEntry = {
    date: run.date,
    mode: run.mode,
    gs: run.totalGs,
    won: run.boss?.won ?? false,
    rooms: run.rooms.map((r) => r.tier ?? null),
    look: toLookId(run.look),
  };
  const history = [...loadHistory(store, run.mode).filter((h) => h.date !== run.date), entry].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  store.setItem(historyKey(run.mode), JSON.stringify(history));
  return history;
}

/** Removes a day's run from the cache and the history (the dev "reset" button). */
export function forgetRun(store: KeyValueStore, date: string, mode: GameMode) {
  saveCachedRun(store, null, date, mode);
  store.setItem(historyKey(mode), JSON.stringify(loadHistory(store, mode).filter((h) => h.date !== date)));
}

/** In-memory fallback when `localStorage` can't be used: the data only lasts for the page view. */
export function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

let fallback: KeyValueStore | null = null;

/** `localStorage`, or an in-memory store when it is blocked. Browser only. */
export function browserStore(): KeyValueStore {
  try {
    const probe = "loot-drop:probe";
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
    return localStorage;
  } catch {
    return (fallback ??= memoryStore());
  }
}

/** Tells listening widgets that storage changed. */
export const notifyStorage = () => window.dispatchEvent(new Event(STORAGE_EVENT));

/** Both modes' stats (spec §9) from their histories, as the stats modal shows them. */
export const loadStats = (store: KeyValueStore, today: string): Record<GameMode, ModeStats> =>
  Object.fromEntries(GAME_MODES.map((m) => [m, computeStats(loadHistory(store, m), today)])) as Record<GameMode, ModeStats>;
