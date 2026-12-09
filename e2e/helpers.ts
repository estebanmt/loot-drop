import { expect, type Page } from "@playwright/test";
import { config } from "dotenv";
import postgres from "postgres";

import { GAME_CONFIG } from "../src/config/game";
import { bossOfPuzzle } from "../src/components/scene/bosses";
import { puzzleNumber } from "../src/lib/puzzles/day";
import { tierForPopularity, type TierCutoffs } from "../src/lib/rarity/tiers";

/** Shared by the browser tests: the reserved E2E date (D18) and answers read from the frozen puzzle. */

export const E2E_DATE = "2000-01-01";

config({ path: ".env", quiet: true });
/** One client per test worker, shared by the specs; idle connections close on their own, so no spec ends it. */
export const sql = postgres(process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "", { max: 1, idle_timeout: 2 });

export interface Room {
  room: number;
  validGameIds: number[];
  popularity: number[];
  cutoffs: TierCutoffs;
}

export async function lockedRooms(mode: "normal" | "hardcore", date = E2E_DATE): Promise<Room[]> {
  const rooms = (await sql`
    select r.room, r.valid_game_ids as "validGameIds", r.popularity, r.cutoffs
    from loot_drop.puzzle_rooms r join loot_drop.puzzles p on p.id = r.puzzle_id
    where p.date = ${date} and p.mode = ${mode} and p.status = 'locked'
    order by r.room
  `) as unknown as Room[];
  expect(rooms, `a locked ${mode} puzzle on ${date} (npm run seed:sample -- --date ${date})`).toHaveLength(GAME_CONFIG.rooms);
  return rooms;
}

/** Each room's most popular valid game, with the tier it earns. */
export const topAnswers = (rooms: Room[]) =>
  rooms.map((r) => {
    const i = r.popularity.indexOf(Math.max(...r.popularity));
    return { id: r.validGameIds[i], tier: tierForPopularity(r.popularity[i], r.cutoffs) };
  });

export async function gameNames(ids: number[]) {
  return new Map((await sql`select id, name from loot_drop.games where id = any(${ids})`).map((g) => [g.id as number, g.name as string]));
}

/** Waits for `room` to be open: name on the banner, input active and focused. */
export async function waitForRoom(page: Page, room: number) {
  const run = page.getByTestId("run");
  await expect(run).toHaveAttribute("data-room", String(room), { timeout: 20_000 });
  await expect(run).toHaveAttribute("data-stage", "open", { timeout: 20_000 });
  await expect(page.getByTestId("room-name")).toBeVisible();
  await expect(page.getByTestId("answer-input")).toBeFocused();
}

export async function pick(page: Page, game: { id: number; name: string }) {
  const input = page.getByTestId("answer-input");
  await expect(input).toHaveAttribute("data-enabled", "true");
  await input.fill(game.name);
  const option = page.locator(`[data-testid="answer-option"][data-game-id="${game.id}"]`);
  await expect(option, `"${game.name}" (#${game.id}) in the autocomplete`).toBeVisible({ timeout: 15_000 });
  await expect(option.locator("strong").first(), "the typed text in bold").toBeVisible();
  await option.click();
}

/** The sequence's own time between two rooms, as the room screen measured it (network excluded). */
export async function lastTransitionMs(page: Page) {
  return Number(await page.getByTestId("run").getAttribute("data-transition-ms"));
}

/** Timer and frame jitter allowed on top of the configured limit. */
export const TRANSITION_SLACK_MS = 300;

export async function cleanUp(request: { post: (url: string, init: { data: unknown }) => Promise<unknown> }, playerId: string, mode: string) {
  if (!playerId) return;
  await request.post("/api/dev/reset-run", { data: { playerId, mode, date: E2E_DATE } });
  await sql`delete from loot_drop.rate_limits where key like ${`%${playerId}`}`;
}

/** A popular game that isn't valid in room `index` (from the other rooms' answers), for a quick wrong answer. */
export function wrongFor(rooms: Room[], index: number): number {
  const others = rooms
    .filter((_, i) => i !== index)
    .flatMap((r) => r.validGameIds.map((id, k) => ({ id, popularity: r.popularity[k] })))
    .sort((a, b) => b.popularity - a.popularity);
  const pick = others.find((g) => !rooms[index].validGameIds.includes(g.id));
  expect(pick, `a game that isn't valid in room ${index + 1}`).toBeTruthy();
  return pick!.id;
}

/**
 * After room 7: the boss room, the fight (2–4 s, step 17) ending as `won` says, its outcome label, then the button
 * to the result. Returns the fight's planned length.
 */
export async function expectBossFight(page: Page, won: boolean, { forced = false } = {}) {
  const run = page.getByTestId("run");
  const fight = page.getByTestId("boss-fight");
  // In the boss room, a pause facing the boss before the first strike (standoffMs; slack for the polling). Only
  // measurable when called before the fight shows (some tests wait for it themselves, to take screenshots).
  const measurePause = !(await fight.isVisible());
  await expect(page.getByTestId("boss-room")).toBeVisible({ timeout: 15_000 });
  const inRoomAt = Date.now();
  await expect(fight).toBeVisible({ timeout: 15_000 });
  const shownAt = Date.now();
  if (measurePause) expect(shownAt - inRoomAt, "a pause before the fight").toBeGreaterThanOrEqual(GAME_CONFIG.boss.standoffMs - 400);
  await expect(fight).toHaveAttribute("data-won", String(won));
  // Today's boss (L5): every e2e run plays the E2E date.
  await expect(fight).toHaveAttribute("data-boss", bossOfPuzzle(puzzleNumber(E2E_DATE)));
  const ms = Number(await fight.getAttribute("data-ms"));
  expect(ms, "the fight lasts 2–4 s").toBeGreaterThanOrEqual(GAME_CONFIG.boss.minFightMs);
  expect(ms).toBeLessThanOrEqual(GAME_CONFIG.boss.maxFightMs);
  const label = page.getByTestId("boss-outcome");
  await expect(label).toHaveAttribute("data-won", String(won));
  if (forced) await expect(label).toHaveAttribute("data-forced", "true");
  else await expect(label).not.toHaveAttribute("data-forced", "true");
  await expect(page.getByTestId("to-result")).toBeVisible({ timeout: GAME_CONFIG.boss.maxFightMs + 2_000 });
  expect(Date.now() - shownAt, "the button comes when the fight ends").toBeLessThanOrEqual(ms + 1_000);
  await expect(run).toHaveAttribute("data-stage", "done");
  // The stakes line (desktop dialogue box) has given way to the outcome: never both at once.
  const stakes = page.getByTestId("boss-stakes");
  if (await stakes.count()) await expect(stakes).toHaveCSS("opacity", "0");
  return ms;
}
