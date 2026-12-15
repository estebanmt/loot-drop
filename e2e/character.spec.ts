import { expect, test, type Locator, type Page } from "@playwright/test";

import { bossOutcome } from "../src/lib/scoring/boss";
import { totalGs } from "../src/lib/scoring/gs";

import { cleanUp, E2E_DATE, expectBossFight, gameNames, lockedRooms, pick, topAnswers, waitForRoom } from "./helpers";

/**
 * The character picker (PLAN.md step 28, DECISIONS L9) on the reserved E2E date (D18). On the home: a first visit is
 * the regular adventurer; the roster sheet with the keyboard only (each character named, the choice announced); the
 * choice kept across a reload; an unknown saved value falls back; the dev override wins under `npm run dev`; both
 * languages on a phone. In a run (Normal, each room's most popular answer): an unstarted run takes a new choice, room
 * 1 fixes it, and a later change on the home (in another tab, then a reload) doesn't reach the run: the rooms, the boss fight, the result's doll, the
 * API, the run cache and the history all keep the run's character.
 */

const HOME = `/?date=${E2E_DATE}`;
// Normal: 30 s rooms leave time to change the choice in another tab while a room is open.
const RUN_MODE = "normal";
const RUN_PLAY = `/play/${RUN_MODE}?date=${E2E_DATE}`;

const hero = (page: Page) => page.getByTestId("home-change-look");
const roomScene = (page: Page) => page.locator("[data-scale][data-look]");

async function openHome(page: Page) {
  await page.goto(HOME);
  await expect(page.getByTestId("home")).toBeVisible({ timeout: 60_000 });
}

/** Opens the roster and clicks a character, then closes it with "Listo". */
async function choose(page: Page, id: string) {
  await page.getByTestId("home-character").click();
  const sheet = page.getByTestId("character-sheet-dialog");
  await expect(sheet).toBeVisible();
  await page.getByTestId(`character-${id}`).click();
  await expect(page.getByTestId(`character-${id}`)).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("character-done").click();
  await expect(sheet).toBeHidden();
  await expect(hero(page)).toHaveAttribute("data-look", id);
}

async function tabTo(page: Page, target: Locator, max = 30) {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press("Tab");
  }
  await expect(target, "reachable with Tab").toBeFocused();
}

test.describe("the home's picker", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("a first visit is the regular adventurer; the roster with the keyboard only; kept across a reload", async ({ page }) => {
    await openHome(page);
    await expect(hero(page)).toHaveAttribute("data-look", "adventurer");
    expect(await page.evaluate(() => localStorage.getItem("loot-drop:look"))).toBeNull();
    // The picker doesn't open on its own.
    await expect(page.getByTestId("character-sheet-dialog")).toBeHidden();

    const button = page.getByTestId("home-character");
    const box = await button.boundingBox();
    expect(Math.min(box!.width, box!.height), "a 44 px target").toBeGreaterThanOrEqual(44);
    await expect(button).toHaveAccessibleName(/Personaje/);

    await tabTo(page, button);
    await page.keyboard.press("Enter");
    const sheet = page.getByTestId("character-sheet-dialog");
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("radiogroup", { name: "Personajes" })).toBeVisible();
    // The focus starts on the current choice; every character has a name and its line.
    await expect(page.getByTestId("character-adventurer")).toBeFocused();
    await expect(sheet.getByRole("radio")).toHaveCount(10);
    await expect(page.getByTestId("character-rogue")).toHaveAccessibleName("Pícara. Capucha arriba y pasos que nadie oye.");
    // The arrow keys move and choose; the scene behind changes at once and the choice is announced.
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("character-rogue")).toBeFocused();
    await expect(page.getByTestId("character-rogue")).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("ArrowDown");
    await expect(page.getByTestId("character-knight")).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("home-look-announce")).toHaveText("Escudera. Todavía no es caballero, pero el tabardo ya le queda.");
    // Tab stays in the sheet ("Listo" and back); Escape closes it and the focus returns to the button.
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("character-done")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("character-knight")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(button).toBeFocused();
    await expect(hero(page)).toHaveAttribute("data-look", "knight");
    await expect(page.getByTestId("home-look-next")).toHaveAccessibleName("Siguiente personaje (Personaje: Escudera)");

    await page.reload();
    await expect(page.getByTestId("home")).toBeVisible({ timeout: 60_000 });
    await expect(hero(page)).toHaveAttribute("data-look", "knight");
    // A reload shows the choice without the name plate (that's only for changes made on the page).
    await expect(page.getByTestId("home-look-name")).toHaveAttribute("data-visible", "false");
    // The arrows keep their choice too.
    await page.getByTestId("home-look-next").click();
    await expect(hero(page)).toHaveAttribute("data-look", "ranger");
    await expect(page.getByTestId("home-look-name")).toHaveAttribute("data-visible", "true");
    // The plate is the scroll (L10); a second change while it shows swaps the name without a new entrance.
    const plate = page.getByTestId("home-look-name");
    await expect(plate.locator("[data-plate]")).toHaveAttribute("data-plate", "scroll");
    // The animated element is kept (not mounted again), so its entrance doesn't play twice.
    await plate.locator("[data-plate]").evaluate((el) => el.parentElement!.setAttribute("data-mark", "first"));
    await page.getByTestId("home-look-next").click();
    await expect(hero(page)).toHaveAttribute("data-look", "pirate");
    await expect(plate).toHaveAttribute("data-phase", "in");
    await expect(plate).toContainText("Corsaria");
    await expect(plate.locator('[data-mark="first"]')).toHaveCount(1);
    await expect(plate).toHaveAttribute("data-phase", "hidden", { timeout: 5_000 });
    await page.getByTestId("home-look-prev").click();
    await page.reload();
    await expect(hero(page)).toHaveAttribute("data-look", "ranger", { timeout: 60_000 });
  });

  test("an unknown or malformed saved value is the regular adventurer; the dev override wins and choosing clears it", async ({ page }) => {
    await openHome(page);
    for (const raw of ["wizard", "", "{\"look\":\"rogue\"}"]) {
      await page.evaluate((v) => localStorage.setItem("loot-drop:look", v), raw);
      await page.reload();
      await expect(hero(page)).toHaveAttribute("data-look", "adventurer", { timeout: 60_000 });
    }
    await page.evaluate(() => {
      localStorage.setItem("loot-drop:look", "monk");
      sessionStorage.setItem("loot-drop:dev-look", "dwarf");
    });
    await page.reload();
    await expect(hero(page)).toHaveAttribute("data-look", "dwarf", { timeout: 60_000 });
    await choose(page, "bard");
    expect(await page.evaluate(() => [localStorage.getItem("loot-drop:look"), sessionStorage.getItem("loot-drop:dev-look")])).toEqual(["bard", null]);
  });
});

test.describe("both languages on a phone", () => {
  test.use({ viewport: { width: 375, height: 553 }, isMobile: true, hasTouch: true });

  test("the header button and the roster in Spanish and English", async ({ page }) => {
    await openHome(page);
    // The phone's header: the character's head only, named for screen readers.
    await expect(page.getByTestId("home-character")).toHaveAccessibleName("Personaje");
    await page.getByTestId("locale-en").click();
    await expect(page.getByTestId("home-character")).toHaveAccessibleName("Character", { timeout: 30_000 });
    await page.getByTestId("home-character").click();
    await expect(page.getByRole("heading", { name: "Choose your character" })).toBeVisible();
    await expect(page.getByTestId("character-pirate")).toHaveAccessibleName("Corsair. Bandana, stripes and a lucky gold earring.");
    // The ten don't fit a 375 × 553 screen: the sheet scrolls, so the last row can be tapped.
    await page.getByTestId("character-bard").click();
    await expect(page.getByTestId("character-bard")).toHaveAttribute("aria-checked", "true");
    await page.getByTestId("character-adventuress").click();
    await expect(page.getByTestId("home-look-announce")).toHaveText("Heroine. Ponytail in the wind, the map in her head.");
    await page.getByTestId("character-done").click();
    await expect(page.getByTestId("home-look-next")).toHaveAccessibleName("Next character (Character: Heroine)");
    await page.getByTestId("locale-es-CL").click();
    await expect(page.getByTestId("home-look-next")).toHaveAccessibleName("Siguiente personaje (Personaje: Aventurera)", { timeout: 30_000 });
  });
});

test.describe("the run's character", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  let playerId = "";
  test.afterAll(async ({ request }) => cleanUp(request, playerId, RUN_MODE));

  test("set when room 1 starts, then kept in every room, the boss fight and the result whatever the home's choice", async ({ page, context, request }) => {
    const rooms = await lockedRooms(RUN_MODE);
    const top = topAnswers(rooms);
    const names = await gameNames(top.map((t) => t.id));
    const won = bossOutcome(totalGs(top.map((t) => t.tier)), RUN_MODE, E2E_DATE).won;
    const answer = (i: number) => pick(page, { id: top[i].id, name: names.get(top[i].id)! });
    const runKey = `loot-drop:run:${E2E_DATE}:${RUN_MODE}`;
    const apiRun = async () => {
      const runId = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}").runId as string, runKey);
      return (await request.get(`/api/runs/${runId}?playerId=${playerId}`)).json();
    };

    await test.step("an unstarted run takes a new choice", async () => {
      await openHome(page);
      await choose(page, "pirate");
      await page.goto(RUN_PLAY);
      await expect(page.getByTestId("enter-room")).toBeVisible({ timeout: 60_000 });
      playerId = await page.evaluate(() => localStorage.getItem("loot-drop:player-id") ?? "");
      expect((await apiRun()).look).toBe("pirate");
      await openHome(page);
      await choose(page, "monk");
      await page.goto(RUN_PLAY);
      await expect(page.getByTestId("enter-room")).toBeVisible({ timeout: 60_000 });
      expect((await apiRun()).look).toBe("monk");
    });

    await test.step("room 1 fixes it; a change on the home (in another tab) mid-run doesn't reach the run", async () => {
      await page.getByTestId("enter-room").click();
      await waitForRoom(page, 1);
      await expect(roomScene(page)).toHaveAttribute("data-look", "monk");
      await answer(0);
      await waitForRoom(page, 2);

      // Another tab: the home, a new choice. The run's tab stays in room 2 (its timer keeps running).
      const home = await context.newPage();
      await openHome(home);
      await choose(home, "bard");
      await home.close();
      expect((await apiRun()).look).toBe("monk");
      // Creating the run again with another character (what the play page sends) changes nothing now; an unknown one is refused.
      const again = await request.post("/api/runs", { data: { mode: RUN_MODE, playerId, look: "bard", date: E2E_DATE } });
      expect((await again.json()).look).toBe("monk");
      expect((await request.post("/api/runs", { data: { mode: RUN_MODE, playerId, look: "wizard", date: E2E_DATE } })).status()).toBe(400);
      await expect(roomScene(page)).toHaveAttribute("data-look", "monk");
      await answer(1);
      await waitForRoom(page, 3);
      // Back on the play page (a reload inside an open room goes straight back into it): still the run's character.
      await page.reload();
      await waitForRoom(page, 3);
      await expect(roomScene(page)).toHaveAttribute("data-look", "monk");
    });

    await test.step("every room, the boss fight and the result draw it", async () => {
      for (let i = 2; i < top.length; i++) {
        if (i > 2) await waitForRoom(page, i + 1);
        await expect(roomScene(page)).toHaveAttribute("data-look", "monk");
        await answer(i);
      }
      await expect(page.getByTestId("boss-fight")).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId("boss-fight")).toHaveAttribute("data-look", "monk");
      await expectBossFight(page, won);
      await page.getByTestId("to-result").click();
      await expect(page.getByTestId("character-sheet").locator("[data-look]").first()).toHaveAttribute("data-look", "monk");
    });

    await test.step("the result, the run cache and the history keep it; the home keeps the player's choice", async () => {
      const runId = (await apiRun()).runId;
      const result = await (await request.get(`/api/runs/${runId}/result?playerId=${playerId}`)).json();
      expect(result.look).toBe("monk");
      const stored = await page.evaluate(
        ([run, history]) => [JSON.parse(localStorage.getItem(run) ?? "{}").look, JSON.parse(localStorage.getItem(history) ?? "[]").at(-1)?.look],
        [runKey, `loot-drop:history:${RUN_MODE}`],
      );
      expect(stored).toEqual(["monk", "monk"]);
      await page.reload();
      await expect(page.getByTestId("character-sheet").locator("[data-look]").first()).toHaveAttribute("data-look", "monk", { timeout: 60_000 });
      await openHome(page);
      await expect(hero(page)).toHaveAttribute("data-look", "bard");
    });
  });
});
