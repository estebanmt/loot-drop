import { expect, test } from "@playwright/test";

import { DEV_THROW_LAYOUT_COOKIE } from "../src/lib/dev/dev-errors";

import { cleanUp, E2E_DATE, gameNames, lockedRooms, topAnswers, waitForRoom } from "./helpers";

/**
 * Error and offline states (PLAN.md step 26): the 404 page, "puzzle not available" (a bad mode, a date that can't be
 * played, no puzzle that day) and the error page, each in both languages; and a request failing mid-room, which shows
 * the connection banner and recovers once the connection is back.
 */

const LANGS = [
  { locale: "es-CL", notFound: "Esta sala no existe", unavailable: "Puzzle no disponible", error: "Algo salió mal", retry: "Reintentar" },
  { locale: "en", notFound: "This room doesn't exist", unavailable: "Puzzle not available", error: "Something went wrong", retry: "Try again" },
] as const;


for (const l of LANGS) {
  test.describe(l.locale, () => {
    test.beforeEach(async ({ page, baseURL }) => {
      await page.context().addCookies([{ name: "loot-drop-locale", value: l.locale, url: baseURL! }]);
    });

    test("an unknown address shows the 404 page with the way home", async ({ page }) => {
      const response = await page.goto("/no-such-room");
      expect(response?.status()).toBe(404);
      await expect(page.getByTestId("not-found")).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(l.notFound);
      await expect(page.locator("html")).toHaveAttribute("lang", l.locale);
      await expect(page).toHaveTitle(new RegExp(l.notFound));
      await page.getByRole("link", { name: l.locale === "en" ? "Back to home" : "Volver al inicio" }).click();
      await expect(page.getByTestId("home")).toBeVisible({ timeout: 60_000 });
    });

    test("a bad mode, a date that can't be played and a day without a puzzle say the puzzle isn't available", async ({ page }) => {
      const mode = await page.goto("/play/easy");
      expect(mode?.status()).toBe(404);
      await expect(page.getByTestId("puzzle-unavailable")).toContainText(l.unavailable);
      await expect(page.locator('[data-reason="mode"]')).toBeVisible();
      await expect(page.locator('a[href="/play/normal"]')).toBeVisible();
      await expect(page.locator('a[href="/play/hardcore"]')).toBeVisible();

      await page.goto("/play/normal?date=not-a-date");
      await expect(page.locator('[data-reason="date"]')).toBeVisible();
      await expect(page.getByTestId("puzzle-unavailable")).toContainText(l.unavailable);

      await page.goto("/play/hardcore?date=1999-01-01");
      await expect(page.locator('[data-reason="missing"]')).toBeVisible();
      await expect(page.locator('[data-reason="missing"]')).toContainText("Hardcore");
    });

    test("a page that fails shows the error page, with a retry", async ({ page }) => {
      await page.goto("/dev/throw");
      const errorPage = page.getByTestId("error-page");
      await expect(errorPage).toBeVisible({ timeout: 30_000 });
      await expect(errorPage.getByRole("heading")).toHaveText(l.error);
      await expect(errorPage.getByRole("button", { name: l.retry })).toBeVisible();
      await expect(errorPage).not.toContainText("this page always fails");
    });

    test("a failure in the root layout shows the global error page", async ({ page, baseURL }) => {
      await page.context().addCookies([{ name: DEV_THROW_LAYOUT_COOKIE, value: "1", url: baseURL! }]);
      await page.goto("/");
      const errorPage = page.getByTestId("global-error");
      await expect(errorPage).toBeVisible({ timeout: 30_000 });
      await expect(errorPage.getByRole("heading")).toHaveText(l.error);
      await expect(page.locator("html")).toHaveAttribute("lang", l.locale);
      await expect(errorPage.getByRole("button", { name: l.retry })).toBeVisible();
    });
  });
}

test.describe("offline mid-room", () => {
  const MODE = "hardcore";
  let playerId = "";
  test.afterAll(async ({ request }) => {
    await cleanUp(request, playerId, MODE);
  });

  test("an answer that can't get through shows the banner, keeps the timer running and goes through once back online", async ({ page }) => {
    const rooms = await lockedRooms(MODE);
    const top = topAnswers(rooms)[0];
    const name = (await gameNames([top.id])).get(top.id)!;

    await page.goto(`/play/${MODE}?date=${E2E_DATE}`);
    await expect(page.getByTestId("enter-room")).toBeVisible({ timeout: 60_000 });
    playerId = await page.evaluate(() => localStorage.getItem("loot-drop:player-id") ?? "");
    await page.getByTestId("enter-room").click();
    await waitForRoom(page, 1);

    // The connection drops just as the answer is sent.
    await page.route("**/api/answer", (route) => route.abort("internetdisconnected"));
    const input = page.getByTestId("answer-input");
    await input.fill(name);
    const option = page.locator(`[data-testid="answer-option"][data-game-id="${top.id}"]`);
    await expect(option).toBeVisible({ timeout: 15_000 });
    await option.click();

    const banner = page.getByTestId("connection-banner");
    await expect(banner).toBeVisible({ timeout: 5_000 });
    await expect(banner).toHaveAttribute("data-issue", "offline");
    await expect(banner).toContainText("Sin conexión");
    await expect(page.getByTestId("announcer")).toContainText("Sin conexión");
    await expect(page.getByTestId("timer")).toHaveAttribute("data-running", "true");
    await expect(page.getByTestId("run")).toHaveAttribute("data-stage", "answering");

    // Back online: the retry goes through and the room resolves as usual.
    await page.unroute("**/api/answer");
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "correct", { timeout: 15_000 });
    await expect(banner).toBeHidden();
  });
});
