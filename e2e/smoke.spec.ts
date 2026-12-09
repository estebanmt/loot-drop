import { expect, test } from "@playwright/test";

import { roomToRoomLimitMs } from "../src/components/scene/transition";
import { puzzleNumber } from "../src/lib/puzzles/day";
import type { Tier } from "../src/lib/rarity/tiers";
import { bossOutcome } from "../src/lib/scoring/boss";
import { gsForTier } from "../src/lib/scoring/gs";
import { buildShareText } from "../src/lib/share/share-text";

import { cleanUp, E2E_DATE, expectBossFight, gameNames, lastTransitionMs, lockedRooms, pick, topAnswers, TRANSITION_SLACK_MS, waitForRoom } from "./helpers";

/**
 * Plays one full Normal run on the reserved E2E date (D18) through the browser, on desktop (layout C), then resets
 * it. The test reads the frozen valid sets from the database only to choose its answers; the page never sees them.
 *
 * Rooms 1–6: the most popular valid game. Room 7: two wrong games (the retry, then the empty slot). Every
 * room-to-room sequence must stay within the configured limit plus the previous room's extra hold for Epic and
 * Legendary loot (steps 13 and 15). Needs `npm run seed:sample -- --date 2000-01-01`.
 */

const MODE = "normal";
let playerId = "";

test.afterAll(async ({ request }) => {
  await cleanUp(request, playerId, MODE);
});

test("plays a full Normal run on the E2E date and shares the result", async ({ page }) => {
  const rooms = await lockedRooms(MODE);
  const top = topAnswers(rooms);
  const last = rooms[6];
  const wrong = top.slice(0, 6).map((t) => t.id).filter((id) => !last.validGameIds.includes(id)).slice(0, 2);
  expect(wrong, "two games that aren't valid in room 7").toHaveLength(2);
  const names = await gameNames([...top.map((t) => t.id), ...wrong]);

  await page.goto(`/play/${MODE}?date=${E2E_DATE}`);
  await expect(page.getByTestId("enter-room")).toBeVisible({ timeout: 60_000 });
  playerId = await page.evaluate(() => localStorage.getItem("loot-drop:player-id") ?? "");
  expect(playerId).toMatch(/^[0-9a-f-]{36}$/);
  await page.getByTestId("enter-room").click();

  const expected: (Tier | null)[] = [];
  for (const r of rooms.slice(0, 6)) {
    await waitForRoom(page, r.room);
    if (r.room > 1) expect(await lastTransitionMs(page)).toBeLessThanOrEqual(roomToRoomLimitMs(top[r.room - 2].tier) + TRANSITION_SLACK_MS);
    const game = top[r.room - 1];
    await pick(page, { id: game.id, name: names.get(game.id)! });
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "correct");
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-tier", game.tier);
    await expect(page.locator(`[data-testid="hud-inventory"] [data-room="${r.room}"]`)).toHaveAttribute("data-tier", game.tier);
    expected.push(game.tier);
  }

  // Room 7: Normal's retry (the input shakes, the chest doesn't move), then the locked chest and the empty slot.
  await waitForRoom(page, 7);
  expect(await lastTransitionMs(page)).toBeLessThanOrEqual(roomToRoomLimitMs(top[5].tier) + TRANSITION_SLACK_MS);
  await pick(page, { id: wrong[0], name: names.get(wrong[0])! });
  await expect(page.getByTestId("notice")).not.toBeEmpty();
  await expect(page.getByTestId("chest-reveal")).toHaveCount(0);
  await pick(page, { id: wrong[1], name: names.get(wrong[1])! });
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "wrong");
  await expect(page.getByTestId("chest-reveal")).toHaveAttribute("data-play", "locked");
  expected.push(null);

  // The boss room: the fight plays on its own and ends as the server decided (step 17), then the result.
  const gs = expected.reduce((sum, t) => sum + gsForTier(t), 0);
  const boss = bossOutcome(gs, MODE);
  await expectBossFight(page, boss.won);
  await page.getByTestId("to-result").click();
  await expect(page.getByTestId("result-gs")).toContainText(String(gs));
  await expect(page.getByTestId("result-outcome")).toHaveAttribute("data-won", String(boss.won));

  const site = new URL(page.url()).host;
  const number = puzzleNumber(E2E_DATE);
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
