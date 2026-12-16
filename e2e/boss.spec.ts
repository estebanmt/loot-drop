import { expect, test, type Page } from "@playwright/test";

import { GAME_CONFIG } from "../src/config/game";
import { bossRequirement } from "../src/lib/scoring/boss";

import { cleanUp, E2E_DATE, expectBossFight, gameNames, lockedRooms, nextRoom, pick, waitForRoom, wrongFor } from "./helpers";

/**
 * The boss fight after room 7 (PLAN.md step 17, DECISIONS L4: strike exchange). Each test plays a quick Hardcore
 * run (a wrong answer in every room, so the real outcome is a loss with no loot), then checks the boss room: on
 * desktop the real loss; on a phone the dev "force boss" win (the label marked dev, the result still the real
 * loss); and on a phone with reduced motion, the fade. Set `E2E_SHOTS_DIR` to save screenshots of the fight.
 */

const MODE = "hardcore";
const SHOTS = process.env.E2E_SHOTS_DIR;

async function playToTheBoss(page: Page) {
  const rooms = await lockedRooms(MODE);
  const wrong = rooms.map((_, i) => wrongFor(rooms, i));
  const names = await gameNames(wrong);
  await page.goto(`/play/${MODE}?date=${E2E_DATE}`);
  await expect(page.getByTestId("enter-room")).toBeVisible({ timeout: 60_000 });
  const playerId = await page.evaluate(() => localStorage.getItem("loot-drop:player-id") ?? "");
  await page.getByTestId("enter-room").click();
  for (const [i, id] of wrong.entries()) {
    if (i === 0) await waitForRoom(page, 1);
    else await nextRoom(page, i);
    await pick(page, { id, name: names.get(id)! });
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "wrong");
  }
  return playerId;
}

async function shot(page: Page, name: string, afterMs: number) {
  if (!SHOTS) return;
  await page.waitForTimeout(afterMs);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

async function toTheResult(page: Page) {
  await page.getByTestId("to-result").click();
  await expect(page.getByTestId("result-outcome")).toHaveAttribute("data-won", "false");
}

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  let playerId = "";
  test.afterAll(async ({ request }) => cleanUp(request, playerId, MODE));

  test("a real loss: seven missed strikes, the boss hits back, then the result", async ({ page }) => {
    playerId = await playToTheBoss(page);
    const fight = page.getByTestId("boss-fight");
    await expect(fight).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("boss-room")).toBeVisible();
    await expect(page.getByTestId("dialogue")).toContainText(String(bossRequirement(MODE, E2E_DATE)));
    await expect(page.getByTestId("room-name")).toHaveCount(0);
    await shot(page, "boss-desktop-loss-strikes", 900);
    await shot(page, "boss-desktop-loss-end", 1_500);
    await expectBossFight(page, false);
    await expect(page.getByTestId("boss-health")).toHaveAttribute("data-left", String(bossRequirement(MODE, E2E_DATE)));
    await toTheResult(page);
  });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true });
  let playerId = "";
  test.afterEach(async ({ request }) => cleanUp(request, playerId, MODE));

  test("dev force boss: a win plays, marked dev; the result stays the real loss", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => sessionStorage.setItem("loot-drop:dev-forced-boss", "win"));
    playerId = await playToTheBoss(page);
    await expect(page.getByTestId("boss-fight")).toBeVisible({ timeout: 15_000 });
    await shot(page, "boss-phone-win-strikes", 1_000);
    await shot(page, "boss-phone-win-end", 1_400);
    await expectBossFight(page, true, { forced: true });
    await page.evaluate(() => sessionStorage.removeItem("loot-drop:dev-forced-boss"));
    await toTheResult(page);
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("the fight is a fade from the standoff to the outcome", async ({ page }) => {
      playerId = await playToTheBoss(page);
      const ms = await expectBossFight(page, false);
      expect(ms).toBe(GAME_CONFIG.boss.reducedTotalMs);
      await shot(page, "boss-phone-reduced-end", 0);
      await toTheResult(page);
    });
  });
});
