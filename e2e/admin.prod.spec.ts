import { randomInt } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";
import { config } from "dotenv";

/**
 * The admin page works in a production build (PLAN.md step 23): login, a tampered cookie, logout, and approving a
 * day's top candidate and sending it back. Needs ADMIN_PASSWORD and ADMIN_SESSION_SECRET in `.env` (or the shell)
 * for the server and this test; without them it only checks that the page is disabled, not missing.
 */

config({ path: [".env.local", ".env"], quiet: true });
const PASSWORD = process.env.ADMIN_PASSWORD ?? "";
const configured = PASSWORD.length >= 12 && (process.env.ADMIN_SESSION_SECRET ?? "").length >= 32;

// A fresh address per run, so the per-IP login limit doesn't trip on reruns (the global one still counts).
test.use({ extraHTTPHeaders: { "x-forwarded-for": `198.51.100.${randomInt(1, 255)}` } });

async function logIn(page: Page, password = PASSWORD) {
  await page.goto("/admin/login");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

test("/admin asks for a login (and is not a 404)", async ({ page }) => {
  const response = await page.goto("/admin");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole("heading", { name: "Loot Drop admin" })).toBeVisible();
  if (!configured) await expect(page.getByText("The admin page is disabled")).toBeVisible();
});

test.describe("signed in", () => {
  test.skip(!configured, "ADMIN_PASSWORD / ADMIN_SESSION_SECRET not set");

  test("a wrong password is refused, the right one opens the page, and logging out closes it", async ({ page, context }) => {
    await logIn(page, "not the password at all");
    await expect(page.getByText("Wrong password.")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login$/);

    await logIn(page);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("navigation", { name: "Admin" })).toBeVisible();
    const cookie = (await context.cookies()).find((c) => c.name === "loot_drop_admin");
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.path).toBe("/admin");
    expect(cookie?.sameSite).toBe("Strict");

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await page.goto("/admin/reports");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test("a tampered session cookie is refused", async ({ page, context }) => {
    await logIn(page);
    await expect(page).toHaveURL(/\/admin$/);
    const cookie = (await context.cookies()).find((c) => c.name === "loot_drop_admin")!;
    const [expiry, sig] = cookie.value.split(".");
    await context.addCookies([{ ...cookie, value: `${Number(expiry) + 1000}.${sig}` }]);
    await page.goto("/admin/tuning");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test("approves a day's top candidate and sends it back", async ({ page }) => {
    await logIn(page);
    await expect(page).toHaveURL(/\/admin$/);
    // The first upcoming day, in either mode, with candidates and no chosen puzzle (nothing is regenerated for the top one).
    let found = false;
    for (const mode of ["normal", "hardcore"]) {
      await page.goto(`/admin?mode=${mode}`);
      const chip = page.locator('[data-testid^="day-"]').filter({ hasText: "cand." }).first();
      if (await chip.count()) {
        const day = (await chip.getAttribute("data-testid"))!.replace("day-", "");
        await chip.click();
        await page.waitForURL(new RegExp(`date=${day}`));
        await expect(page.getByRole("heading", { level: 1 })).toContainText(day);
        found = true;
        break;
      }
    }
    test.skip(!found, "every upcoming day already has a chosen puzzle");

    const approve = page.getByRole("button", { name: "Approve", exact: true });
    await expect(approve).toHaveCount(1);
    const id = (await approve.getAttribute("data-testid"))!.replace("approve-", "");
    await approve.click();
    await expect(page.getByTestId("flash")).toContainText(`Approved puzzle ${id}`, { timeout: 30_000 });
    await expect(page.getByTestId(`puzzle-${id}`).getByText("approved", { exact: true })).toBeVisible();

    await page.getByTestId(`unapprove-${id}`).click();
    await expect(page.getByTestId("flash")).toContainText(`Puzzle ${id} is a candidate again`, { timeout: 30_000 });
    await expect(page.getByTestId(`approve-${id}`)).toBeVisible();
  });
});
