import { expect, test } from "@playwright/test";

import { roomToRoomLimitMs } from "../src/components/scene/transition";
import { GAME_CONFIG } from "../src/config/game";
import { slotForRoom } from "../src/lib/items/names";
import { puzzleNumber } from "../src/lib/puzzles/day";
import type { Tier } from "../src/lib/rarity/tiers";
import { bossOutcome } from "../src/lib/scoring/boss";
import { gsForTier } from "../src/lib/scoring/gs";
import { buildShareText } from "../src/lib/share/share-text";

import { cleanUp, E2E_DATE, expectBossFight, gameNames, lastTransitionMs, lockedRooms, pick, sql, topAnswers, TRANSITION_SLACK_MS, waitForRoom } from "./helpers";

/**
 * Plays one full Normal run on the reserved E2E date (D18) through the browser, on desktop (layout C), then resets
 * it. The test reads the frozen valid sets from the database only to choose its answers; the page never sees them.
 *
 * Rooms 1–6: the most popular valid game. Room 7: two wrong games (the retry, then the empty slot). The result
 * screen (step 19) shows the character sheet and each room's reveal; one wrong guess is reported. Every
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
  const boss = bossOutcome(gs, MODE, E2E_DATE);
  await expectBossFight(page, boss.won);
  await page.getByTestId("to-result").click();
  await expect(page.getByTestId("result-gs")).toContainText(String(gs));
  await expect(page.getByTestId("result-outcome")).toHaveAttribute("data-won", String(boss.won));

  const site = new URL(page.url()).host;
  const number = puzzleNumber(E2E_DATE);
  const shareEs = buildShareText({ puzzleNumber: number, date: E2E_DATE, mode: MODE, rooms: expected, locale: "es-CL", site });
  await expect(page.getByTestId("share-text")).toHaveText(shareEs);

  // The character sheet (L6): every slot shows its tier, room 7's (the boots) is empty.
  for (const [i, tier] of expected.entries()) {
    await expect(page.locator(`[data-testid="sheet-slot"][data-slot="${slotForRoom(i + 1)}"]`)).toHaveAttribute("data-tier", tier ?? "empty");
  }

  // Room 1's reveal: our answer, found among the most common answers; 3 most common and 3 of the rarest.
  const room1 = page.locator('[data-testid="result-room"][data-room="1"]');
  await room1.locator("summary").click();
  await expect(room1.getByTestId("result-answer")).toContainText(names.get(top[0].id)!);
  await expect(room1.locator('[data-testid="reveal-common"] li')).toHaveCount(GAME_CONFIG.result.revealCommon);
  await expect(room1.locator('[data-testid="reveal-rarest"] li')).toHaveCount(GAME_CONFIG.result.revealRarest);
  await expect(room1.locator(`[data-testid="reveal-common"] li[data-game-id="${top[0].id}"]`)).toHaveAttribute("data-mine", "true");

  // Room 7: both wrong guesses struck through, each with its own report button; one report reaches the database.
  const room7 = page.locator('[data-testid="result-room"][data-room="7"]');
  await room7.locator("summary").click();
  await expect(room7.getByTestId("result-answer")).toContainText(names.get(wrong[0])!);
  await expect(room7.getByTestId("result-answer")).toContainText(names.get(wrong[1])!);
  await expect(room7.getByTestId("report-answer")).toHaveCount(2);
  const report = room7.locator(`[data-testid="report-answer"][data-game-id="${wrong[1]}"]`);
  await report.click();
  await expect(report).toHaveAttribute("data-state", "sent");
  const reports = await sql`
    select a.room, a.game_id as "gameId", a.status from loot_drop.answer_reports a join loot_drop.runs r on r.id = a.run_id
    where r.player_id = ${playerId} and r.date = ${E2E_DATE} and r.mode = ${MODE}`;
  expect(reports).toEqual([{ room: 7, gameId: wrong[1], status: "pending" }]);

  // Share: on desktop the text goes to the clipboard.
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByTestId("share-button").click();
  await expect(page.getByTestId("share-button")).toHaveAttribute("data-copied", "true");
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n")).toBe(shareEs);

  // English: the same result, in the other language.
  await page.getByTestId("locale-en").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByTestId("share-text")).toHaveText(
    buildShareText({ puzzleNumber: number, date: E2E_DATE, mode: MODE, rooms: expected, locale: "en", site }),
  );

  // A reload goes straight back to the result, the report remembered.
  await page.reload();
  // After a reload the result needs the run and the result requests (≈ 2–3 s each from Chile), then counts up from 0.
  await expect(page.getByTestId("result-gs")).toContainText(String(gs), { timeout: 60_000 });
  await page.locator('[data-testid="result-room"][data-room="7"] summary').click();
  await expect(page.locator(`[data-testid="report-answer"][data-game-id="${wrong[1]}"]`)).toHaveAttribute("data-state", "sent");
  await expect(page.locator(`[data-testid="report-answer"][data-game-id="${wrong[0]}"]`)).toHaveAttribute("data-state", "idle");
});
