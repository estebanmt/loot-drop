import { expect, type Page } from "@playwright/test";
import { config } from "dotenv";
import postgres from "postgres";

import { GAME_CONFIG } from "../src/config/game";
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
