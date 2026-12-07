import { expect, test } from "@playwright/test";

import { planMs, resolvePlan } from "../src/components/scene/transition";

import { cleanUp, E2E_DATE, gameNames, lastTransitionMs, lockedRooms, pick, topAnswers, TRANSITION_SLACK_MS, waitForRoom } from "./helpers";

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
  await waitForRoom(page, 2);
  const reducedPlan = planMs(resolvePlan(top[0].tier, false, true));
  expect(await lastTransitionMs(page)).toBeLessThanOrEqual(reducedPlan + TRANSITION_SLACK_MS);

  // A reload inside the open room goes straight back into it, timer running.
  await page.reload();
  await waitForRoom(page, 2);
  await expect(page.getByTestId("timer")).toHaveAttribute("data-running", "true");
});
