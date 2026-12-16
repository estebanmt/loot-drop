import { expect, test, type Page } from "@playwright/test";

import { GAME_CONFIG } from "../src/config/game";
import type { Tier } from "../src/lib/rarity/tiers";
import { bossOutcome } from "../src/lib/scoring/boss";
import { totalGs } from "../src/lib/scoring/gs";
import { addDays, puzzleNumber } from "../src/lib/puzzles/day";

import { cleanUp, E2E_DATE, lockedRooms, topAnswers } from "./helpers";

/**
 * The home (PLAN.md step 21, DECISIONS L7) on the reserved E2E date (D18): today's state of each mode from the
 * browser's run cache, choosing a mode and opening it, the finished state after a run, the stats modal and the
 * language switch (the cookie survives a reload). The run itself is played through the API (the smoke test plays
 * one through the page). Needs `npm run seed:sample -- --date 2000-01-01`.
 */

const HOME = `/?date=${E2E_DATE}`;
let playerId = "";

test.afterAll(async ({ request }) => {
  for (const mode of ["normal", "hardcore"]) await cleanUp(request, playerId, mode);
});

async function openHome(page: Page) {
  await page.goto(HOME);
  await expect(page.getByTestId("home")).toBeVisible({ timeout: 60_000 });
}

test("the home shows today's state, opens each mode, and has the stats and the language switch", async ({ page, request }) => {
  await test.step("a fresh day", async () => {
    await openHome(page);
    // The home draws its own header: the site's isn't there.
    await expect(page.getByTestId("site-header")).toHaveCount(0);
    await expect(page.getByTestId("home-title")).toHaveText("Loot Drop");
    await expect(page.getByTestId("home-puzzle-number")).toHaveText(`Puzzle #${puzzleNumber(E2E_DATE)}`);
    await expect(page.getByTestId("home-countdown")).toHaveText(/^\d\d:\d\d:\d\d$/);
    await expect(page.getByTestId("home-sign-board")).toHaveAttribute("data-clear", "true");
    for (const mode of ["normal", "hardcore"]) {
      await expect(page.getByTestId(`home-mode-${mode}`)).toHaveAttribute("data-status", "fresh");
      await expect(page.getByTestId(`home-status-${mode}`)).toHaveText("Sin jugar hoy");
    }
    // Normal is chosen first; the castle is calm.
    await expect(page.getByTestId("home-mode-normal")).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("home-chosen-mode")).toHaveAttribute("data-mode", "normal");
    await expect(page.locator("[data-castle]")).toHaveAttribute("data-castle", "calm");
    await expect(page.getByTestId("home-loot-label")).toHaveText("Botín de hoy 0/7");
    await expect(page.getByTestId("home-play-normal")).toHaveText(/Entrar: Normal/);
    await expect(page.getByTestId("home-play-normal")).toHaveAttribute("href", `/play/normal?date=${E2E_DATE}`);
    await expect(page.getByTestId("site-footer").getByRole("link", { name: "IGDB" })).toBeVisible();
  });

  await test.step("the arrows by the adventurer, and tapping it, change the look", async () => {
    const hero = page.getByTestId("home-change-look");
    await expect(hero).toHaveAttribute("data-look", "adventurer");
    for (const id of ["home-look-prev", "home-look-next", "home-change-look"]) {
      const box = await page.getByTestId(id).boundingBox();
      expect(Math.min(box!.width, box!.height), id).toBeGreaterThanOrEqual(44);
    }
    await page.getByTestId("home-look-next").click();
    await expect(hero).toHaveAttribute("data-look", "rogue");
    await page.getByTestId("home-look-prev").click();
    await page.getByTestId("home-look-prev").click();
    await expect(hero).toHaveAttribute("data-look", "bard");
    await hero.click();
    await expect(hero).toHaveAttribute("data-look", "adventurer");
    // The arrows name the current look for screen readers; the adventurer itself is a pointer-only shortcut.
    await expect(page.getByTestId("home-look-next")).toHaveAccessibleName("Siguiente personaje (Personaje: Aventurero)");
  });

  await test.step("choosing Hardcore lights the castle red and its button opens Hardcore", async () => {
    await page.getByTestId("home-mode-hardcore").click();
    await expect(page.getByTestId("home-chosen-mode")).toHaveAttribute("data-mode", "hardcore");
    await expect(page.locator("[data-castle]")).toHaveAttribute("data-castle", "red");
    await page.getByTestId("home-play-hardcore").click();
    await expect(page).toHaveURL(`/play/hardcore?date=${E2E_DATE}`);
    await expect(page.getByTestId("enter-room")).toBeVisible({ timeout: 60_000 });
    playerId = await page.evaluate(() => localStorage.getItem("loot-drop:player-id") ?? "");
    expect(playerId).toMatch(/^[0-9a-f-]{36}$/);
  });

  await test.step("a run never entered is still a fresh day; Normal's button opens Normal", async () => {
    await openHome(page);
    await expect(page.getByTestId("home-mode-hardcore")).toHaveAttribute("data-status", "fresh");
    await expect(page.getByTestId("home-chosen-mode")).toHaveAttribute("data-mode", "normal");
    await page.getByTestId("home-play-normal").click();
    await expect(page).toHaveURL(`/play/normal?date=${E2E_DATE}`);
    await expect(page.getByTestId("enter-room")).toBeVisible({ timeout: 60_000 });
  });

  // Normal through the API: each room's most popular valid game; the GS decides the boss.
  const rooms = await lockedRooms("normal");
  const top = topAnswers(rooms);
  const tiers: (Tier | null)[] = top.map((t) => t.tier);
  const gs = totalGs(tiers);
  const won = bossOutcome(gs, "normal", E2E_DATE).won;

  await test.step("finish Normal", async () => {
    const created = await request.post("/api/runs", { data: { mode: "normal", playerId, date: E2E_DATE } });
    const run = await created.json();
    for (const [i, answer] of top.entries()) {
      const room = i + 1;
      expect((await request.post(`/api/runs/${run.runId}/rooms/${room}/start`, { data: { playerId } })).ok()).toBe(true);
      const res = await request.post("/api/answer", { data: { runId: run.runId, playerId, room, gameId: answer.id, attempt: 1, elapsedMs: 500 } });
      expect((await res.json()).valid, `room ${room}`).toBe(true);
    }
    // The play page reads the finished run and keeps it in the browser's cache (and the history).
    await page.reload();
    await expect(page.getByTestId("result-gs")).toContainText(String(gs), { timeout: 60_000 });
  });

  await test.step("the finished state: Aura, outcome, the result button; Hardcore is chosen first", async () => {
    await openHome(page);
    const normal = page.getByTestId("home-mode-normal");
    await expect(normal).toHaveAttribute("data-status", "done");
    await expect(normal).toHaveAttribute("data-won", String(won));
    await expect(page.getByTestId("home-status-normal")).toHaveText(`Aura ${gs} · ${won ? "Jefe derrotado ⚔️" : "Derrotado por el jefe 💀"}`);
    await expect(page.getByTestId("home-chosen-mode")).toHaveAttribute("data-mode", "hardcore");
    await expect(page.getByTestId("home-play-hardcore")).toHaveText(/Entrar: Hardcore/);
    await normal.click();
    await expect(page.getByTestId("home-loot-label")).toHaveText(`Botín de hoy ${tiers.filter(Boolean).length}/7`);
    const slots = page.getByTestId("home-slots").locator("li");
    await expect(slots).toHaveCount(GAME_CONFIG.rooms);
    for (const [i, tier] of tiers.entries()) await expect(slots.nth(i)).toHaveAttribute("data-tier", tier ?? "");
    await expect(page.getByTestId("home-play-normal")).toHaveText(/Ver resultado: Normal/);
    await page.getByTestId("home-play-normal").click();
    await expect(page.getByTestId("result-gs")).toContainText(String(gs), { timeout: 60_000 });
  });

  await test.step("stats: the modal, its numbers, both modes, Escape and the close button", async () => {
    // The E2E date never counts toward stats (D18), so the history gets five days from launch on: four wins.
    const history = [0, 1, 2, 4, 5].map((day) => addDays(GAME_CONFIG.day.launchDate, day)).map((date, i) => ({
      date,
      mode: "normal",
      gs: 100 + i * 50,
      won: i !== 2,
      rooms: ["legendary", "epic", "rare", "uncommon", "common", null, null],
    }));
    await page.evaluate((h) => localStorage.setItem("loot-drop:history:normal", JSON.stringify(h)), history);
    await openHome(page);
    await page.getByTestId("home-mode-normal").click();
    const stats = page.getByTestId("home-stats");
    await stats.click();
    const modal = page.getByTestId("stats-modal");
    await expect(modal).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Estadísticas" })).toBeVisible();
    await expect(page.getByTestId("stats-close")).toBeFocused();
    await expect(page.getByTestId("stats-mode-normal")).toHaveAttribute("aria-pressed", "true");
    const expected = { played: "5", wins: "4", "win-rate": "80", "current-streak": "0", "best-streak": "2", "best-gs": "300" };
    for (const [key, value] of Object.entries(expected)) await expect(page.getByTestId(`stats-${key}`)).toHaveText(value);
    for (const tier of ["legendary", "epic", "rare", "uncommon", "common"]) await expect(page.getByTestId(`stats-tier-${tier}`).getByTestId("stats-tier-count")).toHaveText("5");
    await expect(page.getByTestId("stats-tier-empty").getByTestId("stats-tier-count")).toHaveText("10");
    // Focus stays inside: Tab from the last control comes back to the first.
    await page.getByTestId("stats-mode-hardcore").focus();
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("stats-close")).toBeFocused();
    await page.getByTestId("stats-mode-hardcore").click();
    await expect(page.getByTestId("stats-none")).toHaveText("Aún no hay partidas en este modo.");
    await page.keyboard.press("Escape");
    await expect(modal).toBeHidden();
    await expect(stats).toBeFocused();
    await stats.click();
    await expect(modal).toBeVisible();
    await page.getByTestId("stats-close").click();
    await expect(modal).toBeHidden();
  });

  await test.step("English, kept after a reload", async () => {
    await page.getByTestId("locale-en").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByTestId("home-status-hardcore")).toHaveText("Not played today");
    await expect(page.getByTestId("home-stats")).toHaveAccessibleName("Stats");
    await expect(page.getByTestId("locale-en")).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByTestId("home-status-normal")).toHaveText(`Aura ${gs} · ${won ? "Boss defeated ⚔️" : "Defeated by the boss 💀"}`);
    await expect(page.getByTestId("home-play-hardcore")).toHaveText(/Enter: Hardcore/);
    expect((await page.context().cookies()).find((c) => c.name === "loot-drop-locale")?.value).toBe("en");
    await page.getByTestId("locale-es-CL").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es-CL");
  });
});
