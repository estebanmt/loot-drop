import { expect, test } from "@playwright/test";

import { advancePlan, outcomePlan, planMs } from "../src/components/scene/transition";

import { cleanUp, E2E_DATE, gameNames, lastTransitionMs, lastWaitMs, lockedRooms, nextRoom, pick, topAnswers, TRANSITION_SLACK_MS, waitForRoom } from "./helpers";

/**
 * The room screen on a phone (layout A) with reduced motion (steps 13 and 15): the input stays inside the visible
 * area, rooms change and the loot appears with fades only (a shorter sequence), and a reload inside an open room
 * resumes it with its timer.
 */

const MODE = "hardcore";
let playerId = "";

test.use({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });

test.afterAll(async ({ request }) => {
  await cleanUp(request, playerId, MODE);
});

test("phone layout with reduced motion: fades between rooms, input on screen, resume after reload", async ({ page }) => {
  const rooms = await lockedRooms(MODE);
  const top = topAnswers(rooms).slice(0, 2);
  const names = await gameNames(top.map((t) => t.id));

  await page.goto(`/play/${MODE}?date=${E2E_DATE}`);
  await expect(page.getByTestId("enter-room")).toBeVisible({ timeout: 60_000 });
  playerId = await page.evaluate(() => localStorage.getItem("loot-drop:player-id") ?? "");
  await page.getByTestId("enter-room").click();

  await waitForRoom(page, 1);
  const input = page.getByTestId("answer-input");
  const inputBox = (await input.boundingBox())!;
  expect(inputBox.y + inputBox.height).toBeLessThanOrEqual(740);
  await expect(page.getByTestId("timer")).toHaveAttribute("data-running", "true");

  await pick(page, { id: top[0].id, name: names.get(top[0].id)! });
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "correct");
  // Reduced motion: the loot fades in and its slot fades in after the hold; nothing flies.
  await expect(page.getByTestId("chest-reveal")).toHaveAttribute("data-play", top[0].tier);
  await expect(page.locator('[data-testid="hud-inventory"] [data-room="1"]')).toHaveClass(/reveal-fade-in/);
  await expect(page.getByTestId("fly-to-slot")).toHaveCount(0);
  // The wait, then a tap: with reduced motion both halves are shorter (only the hold and the fades take time).
  await nextRoom(page, 1, { via: "tap" });
  expect(await lastWaitMs(page)).toBeLessThanOrEqual(planMs(outcomePlan(top[0].tier, true)) + TRANSITION_SLACK_MS);
  expect(await lastTransitionMs(page)).toBeLessThanOrEqual(planMs(advancePlan(true)) + TRANSITION_SLACK_MS);

  // A reload inside the open room goes straight back into it, timer running.
  await page.reload();
  await waitForRoom(page, 2);
  await expect(page.getByTestId("timer")).toHaveAttribute("data-running", "true");
  // Answering it still waits for the player: room 3 isn't asked for until the tap (D88).
  const starts: string[] = [];
  page.on("request", (r) => {
    if (/\/rooms\/\d+\/start$/.test(r.url())) starts.push(r.url());
  });
  await pick(page, { id: top[1].id, name: names.get(top[1].id)! });
  await expect(page.getByTestId("run")).toHaveAttribute("data-stage", "waiting", { timeout: 20_000 });
  await page.waitForTimeout(2_000);
  await expect(page.getByTestId("run")).toHaveAttribute("data-stage", "waiting");
  expect(starts).toEqual([]);
  await nextRoom(page, 2, { via: "tap" });
  expect(starts).toHaveLength(1);
});
