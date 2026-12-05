import { expect, test, type Page } from "@playwright/test";
import { config } from "dotenv";
import postgres from "postgres";

import { GAME_CONFIG } from "../src/config/game";
import { puzzleNumber } from "../src/lib/puzzles/day";
import { tierForPopularity, type Tier, type TierCutoffs } from "../src/lib/rarity/tiers";
import { bossOutcome } from "../src/lib/scoring/boss";
import { gsForTier } from "../src/lib/scoring/gs";
import { buildShareText } from "../src/lib/share/share-text";

/**
 * Plays one full Normal run on the reserved E2E date (D18) through the browser, then resets it. The test reads
 * the frozen valid sets from the database only to choose its answers; the page never sees them.
 *
 * Rooms 1–6: the most popular valid game (typed, picked from the autocomplete). Room 7: two wrong games
 * (the retry, then the empty slot). Needs `npm run seed:sample -- --date 2000-01-01`.
 */

const DATE = "2000-01-01";
const MODE = "normal";

config({ path: ".env", quiet: true });
const sql = postgres(process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "", { max: 1 });

interface Room {
  room: number;
  validGameIds: number[];
  popularity: number[];
  cutoffs: TierCutoffs;
}

let playerId = "";

test.afterAll(async ({ request }) => {
  if (playerId) {
    await request.post("/api/dev/reset-run", { data: { playerId, mode: MODE, date: DATE } });
    await sql`delete from loot_drop.rate_limits where key like ${`%${playerId}`}`;
  }
  await sql.end();
});

async function pick(page: Page, game: { id: number; name: string }) {
  const input = page.getByTestId("answer-input");
  await input.fill(game.name);
  const option = page.locator(`[data-testid="answer-option"][data-game-id="${game.id}"]`);
  await expect(option, `"${game.name}" (#${game.id}) in the autocomplete`).toBeVisible({ timeout: 15_000 });
  await option.click();
}

test("plays a full Normal run on the E2E date and shares the result", async ({ page }) => {
  const rooms = (await sql`
    select r.room, r.valid_game_ids as "validGameIds", r.popularity, r.cutoffs
    from loot_drop.puzzle_rooms r join loot_drop.puzzles p on p.id = r.puzzle_id
    where p.date = ${DATE} and p.mode = ${MODE} and p.status = 'locked'
    order by r.room
  `) as unknown as Room[];
  expect(rooms, `a locked ${MODE} puzzle on ${DATE} (npm run seed:sample -- --date ${DATE})`).toHaveLength(GAME_CONFIG.rooms);

  const nameOf = async (ids: number[]) =>
    new Map((await sql`select id, name from loot_drop.games where id = any(${ids})`).map((g) => [g.id as number, g.name as string]));
  const top = rooms.map((r) => {
    const i = r.popularity.indexOf(Math.max(...r.popularity));
    return { id: r.validGameIds[i], tier: tierForPopularity(r.popularity[i], r.cutoffs) };
  });
  const last = rooms[6];
  const wrong = top.slice(0, 6).map((t) => t.id).filter((id) => !last.validGameIds.includes(id)).slice(0, 2);
  expect(wrong, "two games that aren't valid in room 7").toHaveLength(2);
  const names = await nameOf([...top.map((t) => t.id), ...wrong]);

  await page.goto(`/play/${MODE}?date=${DATE}`);
  await expect(page.getByTestId("enter-room")).toBeVisible({ timeout: 60_000 });
  playerId = await page.evaluate(() => localStorage.getItem("loot-drop:player-id") ?? "");
  expect(playerId).toMatch(/^[0-9a-f-]{36}$/);

  const expected: (Tier | null)[] = [];
  for (const r of rooms.slice(0, 6)) {
    await page.getByTestId("enter-room").click();
    await expect(page.getByTestId("room-name")).toBeVisible();
    await expect(page.getByTestId("run")).toHaveAttribute("data-room", String(r.room));
    const game = top[r.room - 1];
    await pick(page, { id: game.id, name: names.get(game.id)! });
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "correct");
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-tier", game.tier);
    expected.push(game.tier);
  }

  // Room 7: Normal's retry, then the empty slot.
  await page.getByTestId("enter-room").click();
  await pick(page, { id: wrong[0], name: names.get(wrong[0])! });
  await expect(page.getByTestId("notice")).not.toBeEmpty();
  await pick(page, { id: wrong[1], name: names.get(wrong[1])! });
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "wrong");
  expected.push(null);

  await page.getByTestId("to-result").click();
  const gs = expected.reduce((sum, t) => sum + gsForTier(t), 0);
  const boss = bossOutcome(gs, MODE);
  await expect(page.getByTestId("result-gs")).toContainText(String(gs));
  await expect(page.getByTestId("result-outcome")).toHaveAttribute("data-won", String(boss.won));

  const site = new URL(page.url()).host;
  const number = puzzleNumber(DATE);
  await expect(page.getByTestId("share-text")).toHaveText(
    buildShareText({ puzzleNumber: number, mode: MODE, rooms: expected, locale: "es-CL", site }),
  );

  // English: the same result, in the other language.
  await page.getByTestId("locale-en").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByTestId("share-text")).toHaveText(
    buildShareText({ puzzleNumber: number, mode: MODE, rooms: expected, locale: "en", site }),
  );

  // A reload goes straight back to the result.
  await page.reload();
  await expect(page.getByTestId("result-gs")).toContainText(String(gs));
});
