import { expect, test } from "@playwright/test";

/**
 * The character picker in a production build (PLAN.md step 28): it works on today's home, the choice survives a
 * reload, and the dev bar's override (sessionStorage) does nothing. Read-only: it never opens a play page, so no
 * run is created.
 */

test.use({ viewport: { width: 375, height: 553 }, isMobile: true, hasTouch: true });

test("the roster works, the choice is kept, the dev override is ignored", async ({ page }) => {
  await page.goto("/");
  const hero = page.getByTestId("home-change-look");
  await expect(hero).toHaveAttribute("data-look", "adventurer", { timeout: 30_000 });
  await page.getByTestId("home-character").click();
  await page.getByTestId("character-automaton").click();
  await expect(page.getByTestId("character-automaton")).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("character-sheet-dialog")).toBeHidden();
  await expect(hero).toHaveAttribute("data-look", "automaton");

  await page.evaluate(() => sessionStorage.setItem("loot-drop:dev-look", "dwarf"));
  await page.reload();
  await expect(hero).toHaveAttribute("data-look", "automaton", { timeout: 30_000 });
  // The dev bar isn't there to set it either.
  await expect(page.getByTestId("dev-look")).toHaveCount(0);
});
