import { expect, test, type Page } from "@playwright/test";

import type { ForcedReveal } from "../src/components/scene/sequence";
import { roomToRoomLimitMs } from "../src/components/scene/transition";
import { GAME_CONFIG } from "../src/config/game";
import { TIERS, type Tier } from "../src/lib/rarity/tiers";

import { cleanUp, E2E_DATE, gameNames, lastTransitionMs, lockedRooms, pick, topAnswers, TRANSITION_SLACK_MS, waitForRoom } from "./helpers";

/**
 * The chest and item reveal in real rooms (step 15, DECISIONS L3), on desktop (layout C) and on a phone (layout A).
 * Rooms 1–5 use the dev "force tier" control to play Common → Legendary on a right answer: the chest shows the
 * tier, the item flies to its HUD slot, which flashes and then shows the room's real result. Rooms 6 and 7 play
 * the two failures: forced on desktop (Normal), real on the phone (Hardcore: a wrong answer, then letting the
 * timer run out). Set `E2E_SHOTS_DIR` to save a screenshot of each reveal at its peak.
 */

const SHOTS = process.env.E2E_SHOTS_DIR;

async function force(page: Page, value: ForcedReveal | "") {
  await page.getByTestId("run").getByTestId("dev-force-reveal").selectOption(value);
}

/** Records every item that flies to a slot (the element only lives for the flight, ~350 ms). */
async function watchFlights(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __flights: string[] };
    w.__flights = [];
    new MutationObserver((records) => {
      for (const r of records)
        for (const n of r.addedNodes)
          if (n instanceof HTMLElement && n.dataset.testid === "fly-to-slot") w.__flights.push(n.dataset.tier ?? "");
    }).observe(document, { childList: true, subtree: true });
  });
}
const flights = (page: Page) => page.evaluate(() => (window as unknown as { __flights: string[] }).__flights);

async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

async function expectLoot(page: Page, room: number, shown: Tier, real: Tier, label: string) {
  await expect(page.getByTestId("chest-reveal")).toHaveAttribute("data-play", shown);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-tier", shown);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-forced", "true");
  // The slot holds back its result while the item is up, then the item flies there and the slot flashes.
  await expect(page.locator(`[data-testid="hud-inventory"] [data-room="${room}"]`)).toHaveAttribute("data-tier", "");
  await page.waitForTimeout(GAME_CONFIG.reveal.lidOpensAtMs + GAME_CONFIG.reveal.riseMs + 150);
  await shot(page, `${label}-${room}-${shown}`);
  const slot = page.locator(`[data-testid="hud-inventory"] [data-room="${room}"]`);
  await expect(slot).toHaveClass(/reveal-slot-flash/, { timeout: 5_000 });
  await expect(slot).toHaveAttribute("data-tier", real);
  expect((await flights(page)).at(-1)).toBe(shown);
  await expect(page.getByTestId("fly-to-slot")).toHaveCount(0);
}

async function expectFailure(page: Page, room: number, play: "locked" | "dust", label: string) {
  const before = (await flights(page)).length;
  await expect(page.getByTestId("chest-reveal")).toHaveAttribute("data-play", play);
  await page.waitForTimeout(GAME_CONFIG.reveal.padlockAtMs + 250);
  await shot(page, `${label}-${room}-${play}`);
  await page.waitForTimeout(GAME_CONFIG.transitions.missHoldMs);
  expect(await flights(page), "nothing flies to the slot").toHaveLength(before);
}

for (const device of ["desktop", "phone"] as const) {
  test.describe(device, () => {
    const mode = device === "desktop" ? "normal" : "hardcore";
    let playerId = "";
    if (device === "phone") test.use({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true });
    else test.use({ viewport: { width: 1280, height: 800 } });

    test.afterAll(async ({ request }) => {
      await cleanUp(request, playerId, mode);
    });

    test(`every tier and both failures play in real rooms (${device}, ${mode})`, async ({ page }) => {
      const rooms = await lockedRooms(mode);
      const top = topAnswers(rooms);
      const wrong = top.map((t) => t.id).filter((id) => !rooms[5].validGameIds.includes(id))[0];
      expect(wrong, "a game that isn't valid in room 6").toBeTruthy();
      const names = await gameNames([...top.map((t) => t.id), wrong]);

      await watchFlights(page);
      await page.goto(`/play/${mode}?date=${E2E_DATE}`);
      await expect(page.getByTestId("enter-room")).toBeVisible({ timeout: 60_000 });
      playerId = await page.evaluate(() => localStorage.getItem("loot-drop:player-id") ?? "");
      await page.getByTestId("enter-room").click();

      let previous: Tier | null = null;
      for (const [i, tier] of TIERS.entries()) {
        const room = i + 1;
        await waitForRoom(page, room);
        if (room > 1) expect(await lastTransitionMs(page)).toBeLessThanOrEqual(roomToRoomLimitMs(previous) + TRANSITION_SLACK_MS);
        await force(page, tier);
        await pick(page, { id: top[i].id, name: names.get(top[i].id)! });
        await expectLoot(page, room, tier, top[i].tier, device);
        previous = tier;
      }

      // Room 6: a wrong answer rattles the locked chest under a padlock.
      await waitForRoom(page, 6);
      expect(await lastTransitionMs(page)).toBeLessThanOrEqual(roomToRoomLimitMs(previous) + TRANSITION_SLACK_MS);
      if (device === "desktop") {
        await force(page, "wrong");
        await pick(page, { id: top[5].id, name: names.get(top[5].id)! });
      } else {
        await force(page, "");
        await pick(page, { id: wrong, name: names.get(wrong)! });
      }
      await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "wrong");
      await expectFailure(page, 6, "locked", device);
      await expect(page.locator('[data-testid="hud-inventory"] [data-room="6"]')).toHaveAttribute("data-tier", device === "desktop" ? top[5].tier : "");

      // Room 7: a timeout opens the chest dark and empty, to dust and moths.
      await waitForRoom(page, 7);
      expect(await lastTransitionMs(page)).toBeLessThanOrEqual(roomToRoomLimitMs(null) + TRANSITION_SLACK_MS);
      if (device === "desktop") {
        await force(page, "timeout");
        await pick(page, { id: top[6].id, name: names.get(top[6].id)! });
      }
      await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "timeout", { timeout: 40_000 });
      await expectFailure(page, 7, "dust", device);
      // Then the boss fight (step 17; e2e/boss.spec.ts checks it).
      await expect(page.getByTestId("to-result")).toBeVisible({ timeout: 15_000 });
      await force(page, "");
    });
  });
}
