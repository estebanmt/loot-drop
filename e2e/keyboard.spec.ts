import { expect, test, type Locator, type Page } from "@playwright/test";

import { bossOutcome } from "../src/lib/scoring/boss";
import { gsForTier } from "../src/lib/scoring/gs";

import { cleanUp, E2E_DATE, expectBossFight, gameNames, lockedRooms, nextRoom, topAnswers, waitForRoom } from "./helpers";

/**
 * Keyboard-only play (PLAN.md step 26): a full Normal run on the E2E date without touching the mouse. From the home,
 * Tab to "Entrar: Normal", start the run, answer each room by typing and picking a suggestion with the arrows and
 * Enter (room 7: Normal's retry, then a wrong answer), let the boss fight play, land on "Ver resultado", then share,
 * open a room's reveal and report a guess, all with Tab, Enter and Space. On the home: the stats modal (Escape closes
 * it, focus comes back) and the language switch. Every step checks where the focus is.
 */

const MODE = "normal";
let playerId = "";

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

test.afterAll(async ({ request }) => {
  await cleanUp(request, playerId, MODE);
});

/** Presses Tab until `target` has the focus (at most `max` times), as a keyboard user would. */
async function tabTo(page: Page, target: Locator, max = 60) {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press("Tab");
  }
  await expect(target, "reachable with Tab").toBeFocused();
}

/** Types a game's name and picks it from the suggestions with the arrow keys and Enter. */
async function answerByKeyboard(page: Page, game: { id: number; name: string }) {
  const input = page.getByTestId("answer-input");
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("data-enabled", "true");
  await page.keyboard.type(game.name, { delay: 5 });
  const option = page.locator(`[data-testid="answer-option"][data-game-id="${game.id}"]`);
  await expect(option, `"${game.name}" in the suggestions`).toBeVisible({ timeout: 15_000 });
  const optionId = await option.getAttribute("id");
  // Suggestions open upwards: ArrowUp moves away from the input, to the next suggestion.
  for (let i = 0; i < 8 && (await input.getAttribute("aria-activedescendant")) !== optionId; i++) await page.keyboard.press("ArrowUp");
  await expect(input).toHaveAttribute("aria-activedescendant", optionId!);
  await page.keyboard.press("Enter");
}

test("a full Normal run, the result and the home, with the keyboard only", async ({ page }) => {
  const rooms = await lockedRooms(MODE);
  const top = topAnswers(rooms);
  const last = rooms[6];
  const wrong = top.slice(0, 6).map((t) => t.id).filter((id) => !last.validGameIds.includes(id)).slice(0, 2);
  expect(wrong).toHaveLength(2);
  const names = await gameNames([...top.map((t) => t.id), ...wrong]);

  // The home: Tab to the play button, Enter.
  await page.goto(`/?date=${E2E_DATE}`);
  await expect(page.getByTestId("home-play-normal")).toBeVisible({ timeout: 60_000 });
  await tabTo(page, page.getByTestId("home-play-normal"));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/play/${MODE}\\?date=${E2E_DATE}`));

  // The lobby: Tab to "Comenzar", Enter. From here the input keeps the focus room after room.
  const start = page.getByTestId("enter-room");
  await expect(start).toBeVisible({ timeout: 60_000 });
  playerId = await page.evaluate(() => localStorage.getItem("loot-drop:player-id") ?? "");
  await tabTo(page, start);
  await page.keyboard.press("Enter");

  const announcer = page.getByTestId("announcer");
  for (const r of rooms.slice(0, 6)) {
    // Between rooms Enter goes on (step 29): focus never leaves the input.
    if (r.room === 1) await waitForRoom(page, 1);
    else await nextRoom(page, r.room - 1, { via: "enter" });
    // Screen readers hear the room open with its category.
    await expect(announcer).toContainText(await page.getByTestId("room-name").innerText());
    const game = top[r.room - 1];
    await answerByKeyboard(page, { id: game.id, name: names.get(game.id)! });
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-tier", game.tier);
    await expect(announcer).toContainText("de Aura", { timeout: 5_000 });
    // The outcome and the way on, said once.
    await expect(announcer).toContainText(`Pulsa Enter para entrar a la sala ${r.room + 1}.`);
  }

  // Room 7: a wrong guess (the retry notice is announced), then another (an empty slot).
  await nextRoom(page, 6, { via: "enter" });
  await answerByKeyboard(page, { id: wrong[0], name: names.get(wrong[0])! });
  await expect(page.getByTestId("notice")).not.toBeEmpty();
  await expect(page.getByTestId("answer-input")).toBeFocused();
  await answerByKeyboard(page, { id: wrong[1], name: names.get(wrong[1])! });
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "wrong");

  // The boss fight plays on its own; then "Ver resultado" takes the focus.
  const gs = top.slice(0, 6).reduce((sum, t) => sum + gsForTier(t.tier), 0);
  const boss = bossOutcome(gs, MODE, E2E_DATE);
  await expectBossFight(page, boss.won);
  await expect(announcer).toContainText(`${gs} de Aura; el jefe pedía`);
  await expect(page.getByTestId("to-result")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("result-gs")).toHaveAttribute("data-gs", String(gs), { timeout: 60_000 });

  // Share: Tab to the button, Enter copies the text (the clipboard on desktop).
  const share = page.getByTestId("share-button");
  await tabTo(page, share);
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(`Aura ${gs} ·`);

  // Room 7's row opens with Enter on its summary; its report button works with Space.
  const row7 = page.locator('[data-testid="result-room"][data-room="7"]');
  await tabTo(page, row7.locator("summary"));
  await page.keyboard.press("Enter");
  await expect(row7).toHaveAttribute("open", "");
  const report = row7.getByTestId("report-answer").first();
  await tabTo(page, report);
  await page.keyboard.press("Space");
  await expect(report).toHaveAttribute("data-state", "sent", { timeout: 30_000 });

  // The home: the stats modal (Enter opens it, Escape closes it, the focus returns) and the language switch.
  await page.goto(`/?date=${E2E_DATE}`);
  const stats = page.getByTestId("home-stats");
  await expect(stats).toBeVisible({ timeout: 60_000 });
  await tabTo(page, stats);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("stats-modal")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("stats-modal")).toBeHidden();
  await expect(stats).toBeFocused();
  await tabTo(page, page.getByTestId("locale-en"));
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("lang", "en", { timeout: 30_000 });
  await tabTo(page, page.getByTestId("locale-es-CL"));
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-CL", { timeout: 30_000 });
});
